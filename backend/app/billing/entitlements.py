from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, update
from sqlalchemy.dialects.postgresql import insert as postgresql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.models import AIUsageCounter, Business, MarketingCampaign, SubscriptionPlan, User, UserSubscription


FEATURE_UPGRADES = {
    "advanced_analytics": ("pro", "Advanced analytics are available on Pro and Business."),
    "ai_recommendations": ("pro", "AI marketing recommendations are available on Pro and Business."),
    "multiple_social_platforms": ("pro", "Multiple social platforms are available on Pro and Business."),
    "advanced_audience_insights": ("business", "Advanced audience insights are available on Business."),
    "competitor_analysis": ("business", "Competitor analysis is available on Business."),
    "team_collaboration": ("business", "Team collaboration is available on Business."),
    "detailed_reports": ("business", "Detailed reports are available on Business."),
    "multiple_business_profiles": ("business", "Multiple business profiles are available on Business."),
}


def current_subscription(db: Session, user: User) -> UserSubscription | None:
    now = datetime.now(timezone.utc)
    candidates = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.user_id == user.id,
            UserSubscription.status.in_(("active", "past_due", "cancelled")),
        )
        .order_by(UserSubscription.created_at.desc())
        .all()
    )
    for subscription in candidates:
        if subscription.start_date is None:
            continue
        if subscription.expiry_date is None or _as_utc(subscription.expiry_date) > now:
            return subscription
    return None


def get_plan(db: Session, user: User) -> tuple[SubscriptionPlan, UserSubscription | None]:
    subscription = current_subscription(db, user)
    if subscription is not None:
        plan = db.get(SubscriptionPlan, subscription.plan_code)
        if plan is not None:
            return plan, subscription
    free = db.get(SubscriptionPlan, "free")
    if free is None:
        raise HTTPException(status_code=503, detail="Subscription plans are not initialized.")
    return free, None


def require_feature(db: Session, user: User, feature: str) -> SubscriptionPlan:
    plan, _ = get_plan(db, user)
    if plan.features.get(feature, False):
        return plan
    required_plan, message = FEATURE_UPGRADES.get(
        feature,
        ("business", "This feature is not included in your current plan."),
    )
    raise HTTPException(
        status_code=402,
        detail={"code": "upgrade_required", "required_plan": required_plan, "message": message},
    )


def reserve_ai_operation(db: Session, user: User, plan: SubscriptionPlan) -> int:
    limit = plan.limits.get("ai_operations_per_month")
    if limit is None:
        raise HTTPException(status_code=503, detail="AI usage limits are not configured.")
    period_start = datetime.now(timezone.utc).date().replace(day=1)
    values = {"user_id": user.id, "period_start": period_start, "used": 0}
    dialect = db.get_bind().dialect.name
    if dialect == "sqlite":
        insert_statement = sqlite_insert(AIUsageCounter).values(**values).on_conflict_do_nothing(
            index_elements=["user_id", "period_start"]
        )
    elif dialect == "postgresql":
        insert_statement = postgresql_insert(AIUsageCounter).values(**values).on_conflict_do_nothing(
            index_elements=["user_id", "period_start"]
        )
    else:
        raise HTTPException(status_code=503, detail="The configured database does not support usage accounting.")
    db.execute(insert_statement)
    result = db.execute(
        update(AIUsageCounter)
        .where(
            AIUsageCounter.user_id == user.id,
            AIUsageCounter.period_start == period_start,
            AIUsageCounter.used < limit,
        )
        .values(used=AIUsageCounter.used + 1)
    )
    db.commit()
    if result.rowcount != 1:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "ai_quota_exceeded",
                "required_plan": "pro" if plan.code == "free" else "business",
                "message": f"You have used this month's {limit} AI operations on the {plan.name} plan.",
            },
        )
    counter = (
        db.query(AIUsageCounter)
        .filter(AIUsageCounter.user_id == user.id, AIUsageCounter.period_start == period_start)
        .first()
    )
    return counter.used if counter else 0


def ensure_campaign_capacity(
    db: Session,
    user: User,
    plan: SubscriptionPlan,
    status: str | None = None,
) -> None:
    normalized_status = (status or "").casefold()
    is_active = normalized_status not in {"archived", "completed"}
    total_limit = plan.limits.get("campaigns_total")
    active_limit = plan.limits.get("active_campaigns")
    query = db.query(MarketingCampaign).filter(MarketingCampaign.owner_id == user.id)
    if plan.code == "free" and total_limit is not None:
        if query.count() >= total_limit:
            raise HTTPException(
                status_code=402,
                detail={
                    "code": "campaign_limit",
                    "required_plan": "pro",
                    "message": f"The Free plan includes up to {total_limit} campaigns.",
                },
            )
    elif is_active and active_limit is not None:
        active_statuses = ("draft", "planned", "in progress", "in-progress")
        active_count = query.filter(func.lower(MarketingCampaign.status).in_(active_statuses)).count()
        if active_count >= active_limit:
            raise _campaign_limit_error(plan.code, active_limit)


def ensure_business_capacity(db: Session, user: User, plan: SubscriptionPlan) -> None:
    limit = plan.limits.get("business_profiles")
    current_count = db.query(Business).filter(Business.owner_id == user.id).count()
    if limit is not None and current_count >= limit:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "business_profile_limit",
                "required_plan": "business",
                "message": f"Your {plan.name} plan allows up to {limit} business profile(s).",
            },
        )


def _campaign_limit_error(plan_code: str, limit: int) -> HTTPException:
    required_plan = "pro" if plan_code == "free" else "business"
    return HTTPException(
        status_code=402,
        detail={
            "code": "campaign_limit",
            "required_plan": required_plan,
            "message": f"You have reached this plan's limit of {limit} active campaign(s).",
        },
    )


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)
