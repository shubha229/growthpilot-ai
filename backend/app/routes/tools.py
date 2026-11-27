import uuid
import logging

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.ai.service import ContentGenerationError, generate_audience, generate_content
from app.auth import get_current_user
from app.billing.entitlements import get_plan, require_feature, reserve_ai_operation
from app.businesses import resolve_business
from app.database import get_db
from app.models import AudienceSuggestion, Business, MarketingActivity, MarketingContent, SavedResource, User
from app.schemas.tools import ActivityCreate, ActivityUpdate, ContentRequest, ContentUpdate

router = APIRouter(tags=["Growth Tools"])
logger = logging.getLogger(__name__)


def business_for(db, user, business_id: str | None = None):
    return resolve_business(db, user, business_id, required=True)


@router.post("/content")
def create_content(
    payload: ContentRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = business_for(db, user, business_id)
    plan, _ = get_plan(db, user)
    known_platforms = {"Instagram", "Facebook", "LinkedIn", "Website"}
    content_type_parts = payload.content_type.split("·", 1)
    platform = payload.platform or (
        content_type_parts[0].strip()
        if len(content_type_parts) == 2 and content_type_parts[0].strip() in known_platforms
        else "Instagram"
    )
    content_format = payload.content_format or (
        content_type_parts[1].strip() if len(content_type_parts) == 2 else payload.content_type.strip()
    )
    supported_formats = {
        "Social caption",
        "Promotional post",
        "Product description",
        "Announcement",
        "Email draft",
        "Educational post",
    }
    if content_format not in supported_formats:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "invalid_content_format",
                "message": "Choose one of the supported content formats.",
            },
        )
    if platform not in plan.features.get("allowed_platforms", []):
        raise HTTPException(
            status_code=402,
            detail={
                "code": "platform_not_included",
                "required_plan": "pro",
                "message": f"{platform} content generation is available on Pro and Business.",
            },
        )
    reserve_ai_operation(db, user, plan)
    generation_payload = payload.model_copy(update={
        "platform": platform,
        "content_format": content_format,
    })
    try:
        generated = generate_content(generation_payload, business)
    except ContentGenerationError as error:
        logger.exception("AI content generation failed for business %s", business.id)
        raise HTTPException(
            status_code=503,
            detail={
                "code": "content_generation_failed",
                "message": "We couldn't create your draft right now. Please try again.",
            },
        ) from error
    item = MarketingContent(
        business_id=business.id, owner_id=user.id, title=generated["title"],
        content_type=f"{platform} · {content_format}", tone=payload.tone, language=payload.language,
        body=generated["body"],
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize_content(item)


@router.get("/content")
def list_content(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = (
        db.query(MarketingContent)
        .filter(MarketingContent.owner_id == user.id, MarketingContent.business_id == business.id)
        .order_by(MarketingContent.created_at.desc())
        .all()
    )
    return [serialize_content(item) for item in items]


@router.patch("/content/{item_id}")
def update_content(
    item_id: str,
    payload: ContentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    item = owned(db, MarketingContent, item_id, user, business_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return serialize_content(item)


@router.delete("/content/{item_id}")
def delete_content(
    item_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    item = owned(db, MarketingContent, item_id, user, business_id)
    db.delete(item)
    db.commit()
    return {"message": "Content deleted"}


@router.post("/audience")
def create_audience(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    plan = require_feature(db, user, "advanced_audience_insights")
    business = business_for(db, user, business_id)
    reserve_ai_operation(db, user, plan)
    db.query(AudienceSuggestion).filter(
        AudienceSuggestion.owner_id == user.id,
        AudienceSuggestion.business_id == business.id,
    ).delete()
    items = []
    for data in generate_audience(business):
        item = AudienceSuggestion(business_id=business.id, owner_id=user.id, **data)
        db.add(item)
        items.append(item)
    db.commit()
    return [serialize_audience(item) for item in items]


@router.get("/audience")
def list_audience(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    require_feature(db, user, "advanced_audience_insights")
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = db.query(AudienceSuggestion).filter(
        AudienceSuggestion.owner_id == user.id,
        AudienceSuggestion.business_id == business.id,
    ).all()
    return [serialize_audience(item) for item in items]


@router.get("/activities")
def list_activities(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = (
        db.query(MarketingActivity)
        .filter(MarketingActivity.owner_id == user.id, MarketingActivity.business_id == business.id)
        .order_by(MarketingActivity.date)
        .all()
    )
    return [serialize_activity(item) for item in items]


@router.post("/activities")
def create_activity(
    payload: ActivityCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = business_for(db, user, business_id)
    item = MarketingActivity(business_id=business.id, owner_id=user.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize_activity(item)


@router.patch("/activities/{item_id}")
def update_activity(
    item_id: str,
    payload: ActivityUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    item = owned(db, MarketingActivity, item_id, user, business_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return serialize_activity(item)


@router.delete("/activities/{item_id}")
def delete_activity(
    item_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    item = owned(db, MarketingActivity, item_id, user, business_id)
    db.delete(item)
    db.commit()
    return {"message": "Activity deleted"}


@router.get("/resources")
def list_resources(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = resolve_business(db, user, business_id)
    if business is None:
        return []
    items = (
        db.query(SavedResource)
        .filter(SavedResource.owner_id == user.id, SavedResource.business_id == business.id)
        .order_by(SavedResource.created_at.desc())
        .all()
    )
    return [{"id": str(item.id), "title": item.title, "category": item.category, "data": item.data, "created_at": item.created_at.isoformat()} for item in items]


@router.post("/resources")
def save_resource(
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = business_for(db, user, business_id)
    item = SavedResource(business_id=business.id, owner_id=user.id, title=payload.get("title", "Saved item"), category=payload.get("category", "Other"), data=payload.get("data", {}))
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": str(item.id), "title": item.title, "category": item.category, "data": item.data}


@router.delete("/resources/{item_id}")
def delete_resource(
    item_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    item = owned(db, SavedResource, item_id, user, business_id)
    db.delete(item)
    db.commit()
    return {"message": "Resource deleted"}


def owned(db, model, item_id, user, business_id: str | None = None):
    try:
        item_uuid = uuid.UUID(item_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Item not found")
    business = resolve_business(db, user, business_id, required=True)
    item = db.query(model).filter(
        model.id == item_uuid,
        model.owner_id == user.id,
        model.business_id == business.id,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


def serialize_content(item):
    return {"id": str(item.id), "title": item.title, "content_type": item.content_type, "tone": item.tone, "language": item.language, "body": item.body, "created_at": item.created_at.isoformat()}


def serialize_audience(item):
    return {"id": str(item.id), "name": item.name, "description": item.description, "needs": item.needs, "messaging": item.messaging, "suitable_content": item.suitable_content}


def serialize_activity(item):
    return {"id": str(item.id), "title": item.title, "category": item.category, "date": item.date, "status": item.status, "notes": item.notes}
