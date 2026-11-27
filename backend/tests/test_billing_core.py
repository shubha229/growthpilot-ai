import hashlib
import hmac
import unittest
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.billing.catalog import seed_plan_catalog
from app.billing.entitlements import (
    ensure_business_capacity,
    ensure_campaign_capacity,
    get_plan,
    require_feature,
    reserve_ai_operation,
)
from app.billing.provider import verify_subscription_signature, verify_webhook_signature
from app.database import Base
from app.models import (
    Business,
    MarketingCampaign,
    PaymentTransaction,
    SubscriptionPlan,
    User,
    UserSubscription,
    WebhookEvent,
)
from app.routes.billing import _is_stale_webhook, _process_webhook


class BillingCoreTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        seed_plan_catalog(self.db)
        self.user = User(
            id=uuid.uuid4(),
            name="Billing Test",
            email=f"{uuid.uuid4()}@example.test",
            hashed_password="not-a-real-password",
        )
        self.db.add(self.user)
        self.db.commit()
        self.business = Business(
            owner_id=self.user.id,
            name="Test Business",
            category="Retail",
        )
        self.db.add(self.business)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_catalog_has_confirmed_monthly_and_annual_prices(self):
        pro = self.db.get(SubscriptionPlan, "pro")
        business = self.db.get(SubscriptionPlan, "business")
        self.assertEqual((pro.monthly_price_paise, pro.annual_price_paise), (49_900, 499_000))
        self.assertEqual((business.monthly_price_paise, business.annual_price_paise), (149_900, 1_499_000))

    def test_pending_subscription_does_not_grant_paid_access(self):
        subscription = UserSubscription(
            user_id=self.user.id,
            plan_code="pro",
            billing_cycle="monthly",
            amount_paise=49_900,
            status="active",
        )
        self.db.add(subscription)
        self.db.commit()

        plan, current = get_plan(self.db, self.user)
        self.assertEqual(plan.code, "free")
        self.assertIsNone(current)

        subscription.start_date = datetime.now(timezone.utc)
        self.db.commit()
        plan, current = get_plan(self.db, self.user)
        self.assertEqual(plan.code, "pro")
        self.assertIsNotNone(current)

    def test_free_ai_quota_and_feature_gate_are_enforced(self):
        plan, _ = get_plan(self.db, self.user)
        for _ in range(10):
            reserve_ai_operation(self.db, self.user, plan)
        with self.assertRaises(HTTPException) as error:
            reserve_ai_operation(self.db, self.user, plan)
        self.assertEqual(error.exception.status_code, 402)

        with self.assertRaises(HTTPException) as error:
            require_feature(self.db, self.user, "advanced_analytics")
        self.assertEqual(error.exception.status_code, 402)
        self.assertEqual(error.exception.detail["required_plan"], "pro")

    def test_free_campaign_and_business_profile_limits_are_enforced(self):
        plan, _ = get_plan(self.db, self.user)
        for index in range(3):
            self.db.add(MarketingCampaign(
                business_id=self.business.id,
                owner_id=self.user.id,
                name=f"Campaign {index}",
                objective="Awareness",
                product_or_service="Service",
                target_segment="Local customers",
                content={},
                status="Draft",
            ))
        self.db.commit()
        with self.assertRaises(HTTPException) as error:
            ensure_campaign_capacity(self.db, self.user, plan, "Draft")
        self.assertEqual(error.exception.detail["code"], "campaign_limit")

        with self.assertRaises(HTTPException) as error:
            ensure_business_capacity(self.db, self.user, plan)
        self.assertEqual(error.exception.detail["code"], "business_profile_limit")

    def test_failed_renewal_marks_subscription_past_due(self):
        subscription = UserSubscription(
            user_id=self.user.id,
            plan_code="pro",
            gateway_subscription_id="sub_failed",
            billing_cycle="monthly",
            amount_paise=49_900,
            status="active",
            start_date=datetime.now(timezone.utc) - timedelta(days=30),
            renewal_date=datetime.now(timezone.utc) + timedelta(days=1),
        )
        self.db.add(subscription)
        self.db.commit()

        _process_webhook(self.db, "payment.failed", {
            "payload": {
                "payment": {
                    "entity": {
                        "id": "pay_failed",
                        "subscription_id": "sub_failed",
                        "amount": 49_900,
                        "currency": "INR",
                        "status": "failed",
                    }
                }
            }
        })
        self.db.commit()
        self.assertEqual(subscription.status, "past_due")
        transaction = self.db.query(PaymentTransaction).filter_by(gateway_payment_id="pay_failed").one()
        self.assertEqual(transaction.status, "failed")

    def test_older_webhook_is_ignored_after_newer_event(self):
        subscription = UserSubscription(
            user_id=self.user.id,
            plan_code="pro",
            gateway_subscription_id="sub_ordered",
            billing_cycle="monthly",
            amount_paise=49_900,
            status="active",
            start_date=datetime.now(timezone.utc),
        )
        self.db.add(subscription)
        self.db.flush()
        self.db.add(WebhookEvent(
            gateway="razorpay",
            gateway_event_id="evt_newer",
            payload_hash="a" * 64,
            gateway_subscription_id="sub_ordered",
            event_created_at=datetime.now(timezone.utc),
            event_type="subscription.cancelled",
            payload={},
            status="processed",
        ))
        self.db.commit()

        stale = _is_stale_webhook(
            self.db,
            "sub_ordered",
            "evt_older",
            datetime.now(timezone.utc) - timedelta(minutes=1),
        )
        self.assertTrue(stale)

    def test_payment_and_webhook_signatures_are_verified(self):
        secret = "local-test-secret"
        payment_message = b"pay_123|sub_123"
        payment_signature = hmac.new(secret.encode(), payment_message, hashlib.sha256).hexdigest()
        self.assertTrue(verify_subscription_signature("pay_123", "sub_123", payment_signature, secret))
        self.assertFalse(verify_subscription_signature("pay_other", "sub_123", payment_signature, secret))

        body = b'{"event":"subscription.activated"}'
        webhook_signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        self.assertTrue(verify_webhook_signature(body, webhook_signature, secret))
        self.assertFalse(verify_webhook_signature(body + b" ", webhook_signature, secret))


if __name__ == "__main__":
    unittest.main()
