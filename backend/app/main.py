from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.models import (
    AIUsageCounter,
    AudienceSuggestion,
    Business,
    BusinessAnalysis,
    Invoice,
    MarketingActivity,
    MarketingCampaign,
    MarketingContent,
    PaymentTransaction,
    SavedResource,
    SubscriptionPlan,
    User,
    UserSubscription,
    WebhookEvent,
)
from app.routes import auth, billing, business, ai, tools
from app.billing.catalog import seed_plan_catalog
from app.database import SessionLocal

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GrowthPilot AI API",
    description="Backend API for AI-powered small-business growth management.",
    version="0.1.0",
)

cors_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]
if not cors_origins and settings.environment.lower() == "development":
    cors_origins = ["http://localhost:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(business.router, prefix="/api")
app.include_router(business.profiles_router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(tools.router, prefix="/api")
app.include_router(billing.router, prefix="/api")


@app.on_event("startup")
def initialize_subscription_plans():
    with SessionLocal() as db:
        seed_plan_catalog(db)


@app.get("/api/health")
def health():
    return {"status": "healthy", "app": settings.app_name}
