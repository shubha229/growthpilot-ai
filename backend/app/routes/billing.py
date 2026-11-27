import hashlib
import json
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import get_current_admin, get_current_user
from app.billing.entitlements import current_subscription, get_plan
from app.billing.provider import (
    GatewayError,
    GatewayNotConfigured,
    RazorpayGateway,
    verify_subscription_signature,
    verify_webhook_signature,
)
from app.config import settings
from app.database import get_db
from app.models import (
    AIUsageCounter,
    Invoice,
    PaymentTransaction,
    SubscriptionPlan,
    User,
    UserSubscription,
    WebhookEvent,
)
from app.schemas.billing import (
    CancelSubscriptionRequest,
    ChangeSubscriptionRequest,
    CreateSubscriptionRequest,
    VerifyPaymentRequest,
)

router = APIRouter(tags=["Subscriptions and Billing"])

ACTIVE_ENTITLEMENT_STATUSES = ("active", "past_due", "cancelled")
KNOWN_WEBHOOK_EVENTS = {
    "subscription.activated",
    "subscription.charged",
    "subscription.pending",
    "subscription.halted",
    "subscription.cancelled",
    "subscription.completed",
    "subscription.expired",
    "subscription.updated",
    "subscription.resumed",
    "subscription.paused",
    "payment.failed",
    "invoice.paid",
}


@router.get("/plans")
def list_plans(db: Session = Depends(get_db)):
    plans = (
        db.query(SubscriptionPlan)
        .filter(SubscriptionPlan.is_active.is_(True))
        .order_by(SubscriptionPlan.monthly_price_paise.asc())
        .all()
    )
    return [_serialize_plan(plan) for plan in plans]


@router.get("/subscriptions/current")
def get_current_subscription(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    plan, subscription = get_plan(db, user)
    period_start = datetime.now(timezone.utc).date().replace(day=1)
    counter = (
        db.query(AIUsageCounter)
        .filter(AIUsageCounter.user_id == user.id, AIUsageCounter.period_start == period_start)
        .first()
    )
    pending = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.user_id == user.id,
            UserSubscription.status.in_(("created", "authenticated")),
        )
        .order_by(UserSubscription.created_at.desc())
        .first()
    )
    return {
        "plan": _serialize_plan(plan),
        "subscription": _serialize_subscription(subscription) if subscription else None,
        "pending_subscription": _serialize_subscription(pending) if pending else None,
        "usage": {
            "ai_operations_used": counter.used if counter else 0,
            "ai_operations_limit": plan.limits.get("ai_operations_per_month"),
            "period_start": period_start.isoformat(),
        },
    }


@router.post("/subscriptions/create", status_code=status.HTTP_201_CREATED)
def create_subscription(
    payload: CreateSubscriptionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    plan = db.get(SubscriptionPlan, payload.plan_code)
    if plan is None or not plan.is_active:
        raise HTTPException(status_code=404, detail="Subscription plan not found.")

    active = current_subscription(db, user)
    if active is not None:
        raise HTTPException(
            status_code=409,
            detail="You already have a paid subscription. Use the plan-change action instead.",
        )
    provider_plan_id = _provider_plan_id(plan, payload.billing_cycle)
    if not provider_plan_id:
        raise HTTPException(
            status_code=503,
            detail=f"Razorpay {payload.billing_cycle} plan is not configured for {plan.name}.",
        )
    pending = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.user_id == user.id,
            UserSubscription.status.in_(("created", "authenticated")),
        )
        .order_by(UserSubscription.created_at.desc())
        .first()
    )
    if pending is not None:
        if (
            pending.plan_code == plan.code
            and pending.billing_cycle == payload.billing_cycle
            and pending.gateway_subscription_id
        ):
            return _checkout_response(pending, plan)
        raise HTTPException(
            status_code=409,
            detail="A subscription checkout is already pending. Complete or dismiss it before retrying.",
        )

    amount = _plan_amount(plan, payload.billing_cycle)
    subscription = UserSubscription(
        user_id=user.id,
        plan_code=plan.code,
        billing_cycle=payload.billing_cycle,
        amount_paise=amount,
        currency=plan.currency,
        status="created",
    )
    db.add(subscription)
    db.commit()
    db.refresh(subscription)

    try:
        gateway = RazorpayGateway()
        gateway_plan = gateway.fetch_plan(provider_plan_id)
        expected_period = "yearly" if payload.billing_cycle == "annual" else "monthly"
        if not _provider_plan_matches(gateway_plan, amount, plan.currency, expected_period):
            subscription.status = "failed"
            db.commit()
            raise HTTPException(
                status_code=503,
                detail="The configured Razorpay plan does not match the GrowthPilot plan price and billing cycle.",
            )
        gateway_data = gateway.create_subscription(provider_plan_id, str(subscription.id))
    except GatewayNotConfigured as error:
        subscription.status = "failed"
        db.commit()
        raise HTTPException(status_code=503, detail=str(error)) from error
    except GatewayError as error:
        subscription.status = "failed"
        db.commit()
        raise HTTPException(status_code=502, detail=str(error)) from error

    gateway_id = gateway_data.get("id")
    if not gateway_id or gateway_data.get("plan_id") != provider_plan_id:
        subscription.status = "failed"
        db.commit()
        raise HTTPException(status_code=502, detail="Razorpay returned an invalid subscription response.")
    subscription.gateway_subscription_id = gateway_id
    db.commit()
    return _checkout_response(subscription, plan)


@router.post("/subscriptions/change")
def change_subscription(
    payload: ChangeSubscriptionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    current = current_subscription(db, user)
    if current is None or not current.gateway_subscription_id:
        raise HTTPException(status_code=409, detail="Choose a paid plan to start a subscription first.")
    if current.pending_plan_code:
        raise HTTPException(status_code=409, detail="A plan change is already scheduled.")

    next_plan = db.get(SubscriptionPlan, payload.plan_code)
    if next_plan is None or not next_plan.is_active:
        raise HTTPException(status_code=404, detail="Subscription plan not found.")
    next_gateway_plan_id = _provider_plan_id(next_plan, payload.billing_cycle)
    if not next_gateway_plan_id:
        raise HTTPException(
            status_code=503,
            detail=f"Razorpay {payload.billing_cycle} plan is not configured for {next_plan.name}.",
        )
    current_plan = db.get(SubscriptionPlan, current.plan_code)
    current_rank = {"free": 0, "pro": 1, "business": 2}.get(current.plan_code, 0)
    next_rank = {"free": 0, "pro": 1, "business": 2}.get(next_plan.code, 0)
    schedule_at = "now" if next_rank > current_rank else "cycle_end"
    try:
        gateway = RazorpayGateway()
        result = gateway.update_subscription(
            current.gateway_subscription_id,
            next_gateway_plan_id,
            schedule_at,
        )
    except GatewayNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except GatewayError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error

    if result.get("id") != current.gateway_subscription_id:
        raise HTTPException(status_code=502, detail="Razorpay returned an invalid subscription response.")
    current.pending_plan_code = next_plan.code
    current.pending_billing_cycle = payload.billing_cycle
    db.commit()
    return {
        "status": "scheduled",
        "schedule_change_at": schedule_at,
        "current_plan": current_plan.code if current_plan else None,
        "pending_plan": next_plan.code,
        "pending_billing_cycle": payload.billing_cycle,
    }


@router.post("/subscriptions/cancel")
def cancel_subscription(
    payload: CancelSubscriptionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    current = current_subscription(db, user)
    if current is None or not current.gateway_subscription_id:
        raise HTTPException(status_code=404, detail="No active paid subscription was found.")
    try:
        gateway = RazorpayGateway()
        result = gateway.cancel_subscription(
            current.gateway_subscription_id,
            payload.cancel_at_cycle_end,
        )
    except GatewayNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except GatewayError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    if result.get("id") != current.gateway_subscription_id:
        raise HTTPException(status_code=502, detail="Razorpay returned an invalid subscription response.")

    if payload.cancel_at_cycle_end:
        current.cancel_at_cycle_end = True
        current.expiry_date = _from_epoch(result.get("current_end")) or current.renewal_date
    else:
        current.status = "cancelled"
        current.cancel_at_cycle_end = False
        current.expiry_date = datetime.now(timezone.utc)
    db.commit()
    return {"status": current.status, "cancel_at_cycle_end": current.cancel_at_cycle_end}


@router.post("/payments/verify")
def verify_payment(
    payload: VerifyPaymentRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    subscription = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.id == payload.subscription_id,
            UserSubscription.user_id == user.id,
            UserSubscription.gateway_subscription_id == payload.razorpay_subscription_id,
        )
        .first()
    )
    if subscription is None:
        raise HTTPException(status_code=404, detail="Subscription checkout was not found.")
    if not settings.razorpay_key_secret:
        raise HTTPException(status_code=503, detail="Razorpay payment verification is not configured.")
    if not verify_subscription_signature(
        payload.razorpay_payment_id,
        payload.razorpay_subscription_id,
        payload.razorpay_signature,
        settings.razorpay_key_secret,
    ):
        raise HTTPException(status_code=400, detail="Razorpay payment signature is invalid.")

    try:
        gateway = RazorpayGateway()
        payment = gateway.fetch_payment(payload.razorpay_payment_id)
        gateway_subscription = gateway.fetch_subscription(payload.razorpay_subscription_id)
    except GatewayNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except GatewayError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error

    associated_subscription_id = payment.get("subscription_id")
    if associated_subscription_id and associated_subscription_id != payload.razorpay_subscription_id:
        raise HTTPException(status_code=400, detail="Payment does not belong to this subscription.")
    _upsert_transaction(db, subscription, payment)
    if payment.get("status") == "captured" and gateway_subscription.get("status") == "active":
        _apply_subscription_entity(db, subscription, gateway_subscription, "subscription.activated")
    db.commit()
    return {
        "status": "active" if subscription.status == "active" else "pending",
        "payment_status": payment.get("status", "unknown"),
        "subscription_status": gateway_subscription.get("status", "unknown"),
    }


@router.post("/payments/webhook")
async def receive_webhook(
    request: Request,
    db: Session = Depends(get_db),
    razorpay_signature: str | None = Header(default=None, alias="X-Razorpay-Signature"),
    razorpay_event_id: str | None = Header(default=None, alias="X-Razorpay-Event-Id"),
):
    if not settings.razorpay_webhook_secret:
        raise HTTPException(status_code=503, detail="Razorpay webhook verification is not configured.")
    body = await request.body()
    if not razorpay_signature or not verify_webhook_signature(
        body,
        razorpay_signature,
        settings.razorpay_webhook_secret,
    ):
        raise HTTPException(status_code=400, detail="Razorpay webhook signature is invalid.")
    try:
        event_data = json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=400, detail="Webhook payload is not valid JSON.") from error
    if not isinstance(event_data, dict) or not isinstance(event_data.get("event"), str):
        raise HTTPException(status_code=400, detail="Webhook payload is missing its event type.")

    payload_hash = hashlib.sha256(body).hexdigest()
    event_id = (razorpay_event_id or "").strip() or payload_hash
    event_type = event_data["event"]
    safe_payload = _sanitize_webhook_payload(event_data)
    gateway_subscription_id = _webhook_subscription_id(event_data)
    event_created_at = _from_epoch(event_data.get("created_at"))
    duplicate = (
        db.query(WebhookEvent)
        .filter(
            or_(
                (WebhookEvent.gateway == "razorpay") & (WebhookEvent.gateway_event_id == event_id),
                (WebhookEvent.gateway == "razorpay") & (WebhookEvent.payload_hash == payload_hash),
            )
        )
        .first()
    )
    if duplicate is not None:
        return {"status": "duplicate"}

    event = WebhookEvent(
        gateway="razorpay",
        gateway_event_id=event_id,
        payload_hash=payload_hash,
        gateway_subscription_id=gateway_subscription_id,
        event_created_at=event_created_at,
        event_type=event_type,
        payload=safe_payload,
        status="processing",
    )
    db.add(event)
    try:
        db.flush()
        stale = _is_stale_webhook(db, gateway_subscription_id, event_id, event_created_at)
        if stale:
            event.status = "ignored_stale"
        else:
            _process_webhook(db, event_type, event_data)
            event.status = "processed"
        event.processed_at = datetime.now(timezone.utc)
        db.commit()
    except IntegrityError:
        db.rollback()
        duplicate = (
            db.query(WebhookEvent)
            .filter(
                or_(
                    (WebhookEvent.gateway == "razorpay") & (WebhookEvent.gateway_event_id == event_id),
                    (WebhookEvent.gateway == "razorpay") & (WebhookEvent.payload_hash == payload_hash),
                )
            )
            .first()
        )
        if duplicate is not None:
            return {"status": "duplicate"}
        raise
    return {
        "status": "stale" if stale else "processed",
        "recognized": event_type in KNOWN_WEBHOOK_EVENTS,
    }


@router.get("/payments/history")
def payment_history(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items = (
        db.query(PaymentTransaction)
        .filter(PaymentTransaction.user_id == user.id)
        .order_by(PaymentTransaction.created_at.desc())
        .limit(100)
        .all()
    )
    return [_serialize_transaction(item) for item in items]


@router.get("/invoices")
def invoice_history(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items = (
        db.query(Invoice)
        .filter(Invoice.user_id == user.id)
        .order_by(Invoice.issued_at.desc(), Invoice.created_at.desc())
        .limit(100)
        .all()
    )
    return [_serialize_invoice(item) for item in items]


@router.get("/admin/billing")
def admin_billing(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    users = db.query(User).all()
    subscriptions = (
        db.query(UserSubscription)
        .filter(UserSubscription.status.in_(ACTIVE_ENTITLEMENT_STATUSES))
        .order_by(UserSubscription.created_at.desc())
        .all()
    )
    active_by_user: dict[uuid.UUID, UserSubscription] = {}
    now = datetime.now(timezone.utc)
    for subscription in subscriptions:
        if subscription.expiry_date and _as_utc(subscription.expiry_date) <= now:
            continue
        active_by_user.setdefault(subscription.user_id, subscription)
    plan_counts = {"free": 0, "pro": 0, "business": 0}
    mrr_paise = 0
    for user in users:
        subscription = active_by_user.get(user.id)
        code = subscription.plan_code if subscription else "free"
        plan_counts[code] = plan_counts.get(code, 0) + 1
        if subscription:
            mrr_paise += subscription.amount_paise // 12 if subscription.billing_cycle == "annual" else subscription.amount_paise
    cancelled_count = db.query(UserSubscription).filter(UserSubscription.status == "cancelled").count()
    recent_transactions = (
        db.query(PaymentTransaction)
        .order_by(PaymentTransaction.created_at.desc())
        .limit(25)
        .all()
    )
    return {
        "total_subscribers": len(active_by_user),
        "total_users": len(users),
        "free_users": plan_counts["free"],
        "pro_users": plan_counts["pro"],
        "business_users": plan_counts["business"],
        "active_subscriptions": len(active_by_user),
        "cancelled_subscriptions": cancelled_count,
        "mrr_paise": mrr_paise,
        "currency": "INR",
        "recent_transactions": [_serialize_transaction(item, include_user=True, db=db) for item in recent_transactions],
        "authorized_admin": admin.email,
    }


def _process_webhook(db: Session, event_type: str, event_data: dict[str, Any]) -> None:
    payload = event_data.get("payload") or {}
    subscription_entity = _entity(payload, "subscription")
    payment_entity = _entity(payload, "payment")
    invoice_entity = _entity(payload, "invoice")
    gateway_subscription_id = (
        (subscription_entity or {}).get("id")
        or (payment_entity or {}).get("subscription_id")
        or (invoice_entity or {}).get("subscription_id")
    )
    subscription = None
    if gateway_subscription_id:
        subscription = (
            db.query(UserSubscription)
            .filter(UserSubscription.gateway_subscription_id == gateway_subscription_id)
            .first()
        )

    if subscription is not None and event_type == "invoice.paid":
        canonical_subscription = subscription_entity
        if canonical_subscription is None:
            try:
                canonical_subscription = RazorpayGateway().fetch_subscription(gateway_subscription_id)
            except GatewayNotConfigured as error:
                raise HTTPException(status_code=503, detail=str(error)) from error
            except GatewayError as error:
                raise HTTPException(status_code=502, detail=str(error)) from error
            if canonical_subscription.get("id") != gateway_subscription_id:
                raise HTTPException(status_code=502, detail="Razorpay returned an invalid subscription response.")
        _apply_subscription_entity(db, subscription, canonical_subscription, "subscription.charged")
        if invoice_entity:
            _upsert_invoice(db, subscription, invoice_entity)
    elif subscription is not None and subscription_entity:
        _apply_subscription_entity(db, subscription, subscription_entity, event_type)
    if subscription is not None and payment_entity:
        _upsert_transaction(db, subscription, payment_entity)
    if subscription is not None and event_type == "payment.failed":
        subscription.status = "past_due" if subscription.start_date is not None else "failed"


def _apply_subscription_entity(
    db: Session,
    local_subscription: UserSubscription,
    entity: dict,
    event_type: str,
) -> None:
    provider_status = entity.get("status")
    if event_type in {"subscription.activated", "subscription.charged", "subscription.resumed"}:
        local_subscription.status = "active"
        local_subscription.cancel_at_cycle_end = False
    elif event_type in {"subscription.pending", "subscription.halted"} or provider_status in {"pending", "halted"}:
        local_subscription.status = "past_due"
    elif event_type == "subscription.cancelled" or provider_status == "cancelled":
        local_subscription.status = "cancelled"
    elif event_type in {"subscription.completed", "subscription.expired"} or provider_status in {"completed", "expired"}:
        local_subscription.status = "expired"
    elif event_type == "subscription.paused":
        local_subscription.status = "paused"

    provider_plan_id = entity.get("plan_id")
    if event_type in {"subscription.activated", "subscription.charged"} and provider_plan_id:
        plan = (
            db.query(SubscriptionPlan)
            .filter(
                or_(
                    SubscriptionPlan.razorpay_monthly_plan_id == provider_plan_id,
                    SubscriptionPlan.razorpay_annual_plan_id == provider_plan_id,
                )
            )
            .first()
        )
        if plan:
            local_subscription.plan_code = plan.code
            local_subscription.billing_cycle = (
                "annual" if plan.razorpay_annual_plan_id == provider_plan_id else "monthly"
            )
            local_subscription.amount_paise = _plan_amount(plan, local_subscription.billing_cycle)
            local_subscription.currency = plan.currency
            local_subscription.pending_plan_code = None
            local_subscription.pending_billing_cycle = None
    _update_dates(
        local_subscription,
        entity,
        set_start=event_type in {"subscription.activated", "subscription.charged", "subscription.resumed"},
    )
    if local_subscription.status == "active" and local_subscription.start_date is None:
        local_subscription.start_date = datetime.now(timezone.utc)


def _update_dates(subscription: UserSubscription, entity: dict, set_start: bool = False) -> None:
    start = _from_epoch(entity.get("current_start") or entity.get("start_at")) if set_start else None
    renewal = _from_epoch(entity.get("current_end") or entity.get("charge_at"))
    expiry = _from_epoch(entity.get("end_at") or entity.get("ended_at"))
    if start:
        subscription.start_date = start
    if renewal:
        subscription.renewal_date = renewal
    if expiry:
        subscription.expiry_date = expiry
    elif subscription.status in {"cancelled", "expired"}:
        subscription.expiry_date = _from_epoch(entity.get("current_end")) or datetime.now(timezone.utc)


def _upsert_transaction(db: Session, subscription: UserSubscription, payment: dict) -> None:
    payment_id = payment.get("id")
    if not payment_id:
        return
    transaction = (
        db.query(PaymentTransaction)
        .filter(PaymentTransaction.gateway_payment_id == payment_id)
        .first()
    )
    amount = payment.get("amount") or payment.get("amount_paid") or 0
    if transaction is None:
        transaction = PaymentTransaction(
            user_id=subscription.user_id,
            subscription_id=subscription.id,
            gateway="razorpay",
            gateway_payment_id=payment_id,
            gateway_subscription_id=subscription.gateway_subscription_id,
            amount_paise=int(amount),
            currency=payment.get("currency") or subscription.currency,
            status=payment.get("status") or "unknown",
        )
        db.add(transaction)
    else:
        transaction.status = payment.get("status") or transaction.status
        transaction.amount_paise = int(amount) if amount else transaction.amount_paise
        transaction.currency = payment.get("currency") or transaction.currency
        transaction.subscription_id = subscription.id
        transaction.gateway_subscription_id = subscription.gateway_subscription_id


def _upsert_invoice(db: Session, subscription: UserSubscription, entity: dict) -> None:
    invoice_id = entity.get("id")
    if not invoice_id:
        return
    invoice = db.query(Invoice).filter(Invoice.gateway_invoice_id == invoice_id).first()
    if invoice is None:
        invoice = Invoice(
            user_id=subscription.user_id,
            subscription_id=subscription.id,
            gateway="razorpay",
            gateway_invoice_id=invoice_id,
            invoice_number=entity.get("invoice_number"),
            invoice_url=entity.get("short_url") or entity.get("pdf_url"),
            amount_paise=int(entity.get("amount_paid") or entity.get("amount") or 0),
            currency=entity.get("currency") or subscription.currency,
            status=entity.get("status") or "paid",
            issued_at=_from_epoch(entity.get("issued_at") or entity.get("created_at")),
        )
        db.add(invoice)
    else:
        invoice.status = entity.get("status") or invoice.status
        invoice.invoice_url = entity.get("short_url") or entity.get("pdf_url") or invoice.invoice_url
        invoice.amount_paise = int(entity.get("amount_paid") or entity.get("amount") or invoice.amount_paise)


def _entity(payload: dict, key: str) -> dict | None:
    section = payload.get(key)
    if not isinstance(section, dict):
        return None
    entity = section.get("entity")
    return entity if isinstance(entity, dict) else None


def _webhook_subscription_id(event_data: dict) -> str | None:
    payload = event_data.get("payload")
    if not isinstance(payload, dict):
        return None
    for key in ("subscription", "payment", "invoice"):
        entity = _entity(payload, key)
        if not entity:
            continue
        subscription_id = entity.get("id") if key == "subscription" else entity.get("subscription_id")
        if subscription_id:
            return subscription_id
    return None


def _is_stale_webhook(
    db: Session,
    subscription_id: str | None,
    event_id: str,
    event_created_at: datetime | None,
) -> bool:
    if not subscription_id or event_created_at is None:
        return False
    db.query(UserSubscription).filter(
        UserSubscription.gateway_subscription_id == subscription_id
    ).with_for_update().first()
    return (
        db.query(WebhookEvent.id)
        .filter(
            WebhookEvent.gateway == "razorpay",
            WebhookEvent.gateway_subscription_id == subscription_id,
            WebhookEvent.gateway_event_id != event_id,
            WebhookEvent.event_created_at > event_created_at,
            WebhookEvent.status.in_(("processed", "ignored_stale")),
        )
        .first()
        is not None
    )


def _sanitize_webhook_payload(event_data: dict) -> dict:
    safe = {"event": event_data.get("event")}
    payload = event_data.get("payload")
    if not isinstance(payload, dict):
        return safe
    for key in ("subscription", "payment", "invoice"):
        entity = _entity(payload, key)
        if entity is None:
            continue
        allowed = (
            "id", "subscription_id", "plan_id", "status", "amount", "amount_paid",
            "currency", "current_start", "current_end", "start_at", "end_at",
            "charge_at", "ended_at", "invoice_number", "short_url", "pdf_url",
            "issued_at", "created_at",
        )
        safe[key] = {field: entity[field] for field in allowed if field in entity}
    return safe


def _provider_plan_id(plan: SubscriptionPlan, billing_cycle: str) -> str | None:
    return (
        plan.razorpay_annual_plan_id if billing_cycle == "annual"
        else plan.razorpay_monthly_plan_id
    )


def _checkout_response(subscription: UserSubscription, plan: SubscriptionPlan) -> dict:
    return {
        "subscription_id": str(subscription.id),
        "razorpay_subscription_id": subscription.gateway_subscription_id,
        "key_id": settings.razorpay_key_id,
        "plan": _serialize_plan(plan),
        "billing_cycle": subscription.billing_cycle,
        "amount_paise": subscription.amount_paise,
        "status": subscription.status,
    }


def _plan_amount(plan: SubscriptionPlan, billing_cycle: str) -> int:
    return plan.annual_price_paise if billing_cycle == "annual" else plan.monthly_price_paise


def _provider_plan_matches(plan_data: dict, amount: int, currency: str, period: str) -> bool:
    item = plan_data.get("item") or {}
    try:
        provider_amount = int(item.get("amount", -1))
        provider_interval = int(plan_data.get("interval", 0))
    except (TypeError, ValueError):
        return False
    return (
        provider_amount == amount
        and item.get("currency") == currency
        and plan_data.get("period") == period
        and provider_interval == 1
    )


def _from_epoch(value: Any) -> datetime | None:
    if isinstance(value, (int, float)) and value > 0:
        return datetime.fromtimestamp(value, tz=timezone.utc)
    return None


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _serialize_plan(plan: SubscriptionPlan) -> dict:
    return {
        "code": plan.code,
        "name": plan.name,
        "description": plan.description,
        "monthly_price_paise": plan.monthly_price_paise,
        "annual_price_paise": plan.annual_price_paise,
        "currency": plan.currency,
        "limits": plan.limits,
        "features": plan.features,
    }


def _serialize_subscription(subscription: UserSubscription) -> dict:
    return {
        "id": str(subscription.id),
        "plan_code": subscription.plan_code,
        "status": subscription.status,
        "billing_cycle": subscription.billing_cycle,
        "amount_paise": subscription.amount_paise,
        "currency": subscription.currency,
        "start_date": subscription.start_date.isoformat() if subscription.start_date else None,
        "renewal_date": subscription.renewal_date.isoformat() if subscription.renewal_date else None,
        "expiry_date": subscription.expiry_date.isoformat() if subscription.expiry_date else None,
        "cancel_at_cycle_end": subscription.cancel_at_cycle_end,
        "pending_plan_code": subscription.pending_plan_code,
        "pending_billing_cycle": subscription.pending_billing_cycle,
        "created_at": subscription.created_at.isoformat() if subscription.created_at else None,
    }


def _serialize_transaction(
    transaction: PaymentTransaction,
    include_user: bool = False,
    db: Session | None = None,
) -> dict:
    item = {
        "id": str(transaction.id),
        "subscription_id": str(transaction.subscription_id) if transaction.subscription_id else None,
        "gateway_payment_id": transaction.gateway_payment_id,
        "gateway_subscription_id": transaction.gateway_subscription_id,
        "amount_paise": transaction.amount_paise,
        "currency": transaction.currency,
        "status": transaction.status,
        "created_at": transaction.created_at.isoformat() if transaction.created_at else None,
    }
    if include_user and db is not None:
        user = db.get(User, transaction.user_id)
        item["user_email"] = user.email if user else None
    return item


def _serialize_invoice(invoice: Invoice) -> dict:
    return {
        "id": str(invoice.id),
        "gateway_invoice_id": invoice.gateway_invoice_id,
        "invoice_number": invoice.invoice_number,
        "invoice_url": invoice.invoice_url,
        "amount_paise": invoice.amount_paise,
        "currency": invoice.currency,
        "status": invoice.status,
        "issued_at": invoice.issued_at.isoformat() if invoice.issued_at else None,
    }
