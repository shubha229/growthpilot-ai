from sqlalchemy.orm import Session

from app.config import settings
from app.models import SubscriptionPlan


PLAN_CATALOG = (
    {
        "code": "free",
        "name": "Free",
        "description": "A simple starting point for steady, intentional growth.",
        "monthly_price_paise": 0,
        "annual_price_paise": 0,
        "limits": {
            "ai_operations_per_month": 10,
            "campaigns_total": 3,
            "active_campaigns": 3,
            "business_profiles": 1,
        },
        "features": {
            "basic_analytics": True,
            "advanced_analytics": False,
            "ai_recommendations": False,
            "multiple_social_platforms": False,
            "advanced_audience_insights": False,
            "competitor_analysis": False,
            "team_collaboration": False,
            "detailed_reports": False,
            "multiple_business_profiles": False,
            "allowed_platforms": ["Instagram"],
        },
    },
    {
        "code": "pro",
        "name": "Pro",
        "description": "More room to plan, publish, and learn what works.",
        "monthly_price_paise": 49900,
        "annual_price_paise": 499000,
        "limits": {
            "ai_operations_per_month": 250,
            "campaigns_total": None,
            "active_campaigns": 15,
            "business_profiles": 1,
        },
        "features": {
            "basic_analytics": True,
            "advanced_analytics": True,
            "ai_recommendations": True,
            "multiple_social_platforms": True,
            "advanced_audience_insights": False,
            "competitor_analysis": False,
            "team_collaboration": False,
            "detailed_reports": False,
            "multiple_business_profiles": False,
            "allowed_platforms": ["Instagram", "Facebook", "LinkedIn", "Website"],
        },
    },
    {
        "code": "business",
        "name": "Business",
        "description": "Advanced growth tools for teams managing multiple brands.",
        "monthly_price_paise": 149900,
        "annual_price_paise": 1499000,
        "limits": {
            "ai_operations_per_month": 1000,
            "campaigns_total": None,
            "active_campaigns": None,
            "business_profiles": 5,
        },
        "features": {
            "basic_analytics": True,
            "advanced_analytics": True,
            "ai_recommendations": True,
            "multiple_social_platforms": True,
            "advanced_audience_insights": True,
            "competitor_analysis": True,
            "team_collaboration": True,
            "detailed_reports": True,
            "multiple_business_profiles": True,
            "allowed_platforms": ["Instagram", "Facebook", "LinkedIn", "Website"],
        },
    },
)


def _razorpay_plan_ids():
    return {
        ("pro", "monthly"): settings.razorpay_plan_pro_monthly_id.strip() or None,
        ("pro", "annual"): settings.razorpay_plan_pro_annual_id.strip() or None,
        ("business", "monthly"): settings.razorpay_plan_business_monthly_id.strip() or None,
        ("business", "annual"): settings.razorpay_plan_business_annual_id.strip() or None,
    }


def seed_plan_catalog(db: Session) -> None:
    provider_ids = _razorpay_plan_ids()
    for definition in PLAN_CATALOG:
        plan = db.get(SubscriptionPlan, definition["code"])
        if plan is None:
            plan = SubscriptionPlan(**definition)
            db.add(plan)
        else:
            for key, value in definition.items():
                if key != "code":
                    setattr(plan, key, value)
        if definition["code"] != "free":
            plan.razorpay_monthly_plan_id = provider_ids[(plan.code, "monthly")] or plan.razorpay_monthly_plan_id
            plan.razorpay_annual_plan_id = provider_ids[(plan.code, "annual")] or plan.razorpay_annual_plan_id
    db.commit()
