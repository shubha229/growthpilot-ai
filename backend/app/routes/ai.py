from fastapi import APIRouter, Depends, Header, HTTPException
import uuid
from sqlalchemy.orm import Session

from app.ai.service import analyze_business, generate_campaign
from app.auth import get_current_user
from app.billing.entitlements import ensure_campaign_capacity, get_plan, require_feature, reserve_ai_operation
from app.businesses import resolve_business
from app.database import get_db
from app.models import Business, BusinessAnalysis, MarketingCampaign, User
from app.schemas.ai import AnalysisRequest, CampaignCreate, CampaignUpdate

router = APIRouter(tags=["AI Tools"])


def _business(db: Session, user: User, business_id: str | None = None):
    return resolve_business(db, user, business_id, required=True)


@router.post("/analysis")
def create_analysis(
    payload: AnalysisRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    plan = require_feature(db, user, "advanced_analytics")
    if payload.focus and "competitor" in payload.focus.casefold():
        require_feature(db, user, "competitor_analysis")
    business = _business(db, user, business_id)
    reserve_ai_operation(db, user, plan)
    report = analyze_business(business, payload.focus)
    item = BusinessAnalysis(business_id=business.id, owner_id=user.id, title=f"Business Analysis - {business.name}", report=report)
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": str(item.id), "title": item.title, "report": item.report, "created_at": item.created_at.isoformat()}


@router.get("/analysis")
def list_analysis(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    require_feature(db, user, "advanced_analytics")
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = (
        db.query(BusinessAnalysis)
        .filter(BusinessAnalysis.owner_id == user.id, BusinessAnalysis.business_id == business.id)
        .order_by(BusinessAnalysis.created_at.desc())
        .all()
    )
    return [{"id": str(item.id), "title": item.title, "report": item.report, "created_at": item.created_at.isoformat()} for item in items]


@router.delete("/analysis/{analysis_id}")
def delete_analysis(
    analysis_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    try:
        analysis_uuid = uuid.UUID(analysis_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Analysis not found")
    business = _business(db, user, business_id)
    item = db.query(BusinessAnalysis).filter(
        BusinessAnalysis.id == analysis_uuid,
        BusinessAnalysis.owner_id == user.id,
        BusinessAnalysis.business_id == business.id,
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Analysis not found")
    db.delete(item)
    db.commit()
    return {"message": "Analysis deleted"}


@router.post("/campaigns")
def create_campaign(
    payload: CampaignCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = _business(db, user, business_id)
    plan, _ = get_plan(db, user)
    ensure_campaign_capacity(db, user, plan, payload.status)
    if payload.content is None:
        reserve_ai_operation(db, user, plan)
    content = payload.content or generate_campaign(payload, business)
    item = MarketingCampaign(
        business_id=business.id, owner_id=user.id, name=payload.name, objective=payload.objective,
        product_or_service=payload.product_or_service, target_segment=payload.target_segment,
        location=payload.location, duration=payload.duration, budget_range=payload.budget_range,
        preferred_language=payload.preferred_language, campaign_type=payload.campaign_type,
        status=payload.status, content=content,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize_campaign(item)


@router.get("/campaigns")
def list_campaigns(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = (
        db.query(MarketingCampaign)
        .filter(MarketingCampaign.owner_id == user.id, MarketingCampaign.business_id == business.id)
        .order_by(MarketingCampaign.created_at.desc())
        .all()
    )
    return [serialize_campaign(item) for item in items]


@router.patch("/campaigns/{campaign_id}")
def update_campaign(
    campaign_id: str,
    payload: CampaignUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    try:
        campaign_uuid = uuid.UUID(campaign_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Campaign not found")
    business = _business(db, user, business_id)
    item = db.query(MarketingCampaign).filter(
        MarketingCampaign.id == campaign_uuid,
        MarketingCampaign.owner_id == user.id,
        MarketingCampaign.business_id == business.id,
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    update_values = payload.model_dump(exclude_unset=True)
    if "status" in update_values and item.status.casefold() in {"archived", "completed"} and update_values["status"].casefold() not in {"archived", "completed"}:
        plan, _ = get_plan(db, user)
        ensure_campaign_capacity(db, user, plan, update_values["status"])
    for key, value in update_values.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return serialize_campaign(item)


@router.post("/campaigns/{campaign_id}/duplicate")
def duplicate_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    try:
        campaign_uuid = uuid.UUID(campaign_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Campaign not found")
    business = _business(db, user, business_id)
    item = db.query(MarketingCampaign).filter(
        MarketingCampaign.id == campaign_uuid,
        MarketingCampaign.owner_id == user.id,
        MarketingCampaign.business_id == business.id,
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    plan, _ = get_plan(db, user)
    ensure_campaign_capacity(db, user, plan, "Draft")
    duplicate = MarketingCampaign(
        business_id=item.business_id, owner_id=item.owner_id, name=f"{item.name} (Copy)",
        objective=item.objective, product_or_service=item.product_or_service, target_segment=item.target_segment,
        location=item.location, duration=item.duration, budget_range=item.budget_range,
        preferred_language=item.preferred_language, campaign_type=item.campaign_type,
        status="Draft", content=dict(item.content),
    )
    db.add(duplicate)
    db.commit()
    db.refresh(duplicate)
    return serialize_campaign(duplicate)


@router.delete("/campaigns/{campaign_id}")
def delete_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    try:
        campaign_uuid = uuid.UUID(campaign_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Campaign not found")
    business = _business(db, user, business_id)
    item = db.query(MarketingCampaign).filter(
        MarketingCampaign.id == campaign_uuid,
        MarketingCampaign.owner_id == user.id,
        MarketingCampaign.business_id == business.id,
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    db.delete(item)
    db.commit()
    return {"message": "Campaign deleted"}


def serialize_campaign(item):
    return {
        "id": str(item.id), "name": item.name, "objective": item.objective,
        "product_or_service": item.product_or_service, "target_segment": item.target_segment,
        "location": item.location, "duration": item.duration, "budget_range": item.budget_range,
        "preferred_language": item.preferred_language, "campaign_type": item.campaign_type,
        "status": item.status, "content": item.content,
        "created_at": item.created_at.isoformat(),
    }
