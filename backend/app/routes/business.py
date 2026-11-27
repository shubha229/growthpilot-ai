from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.billing.entitlements import ensure_business_capacity, get_plan, require_feature
from app.businesses import resolve_business
from app.database import get_db
from app.models import Business, User
from app.schemas.business import BusinessCreate, BusinessResponse, BusinessUpdate

router = APIRouter(prefix="/business", tags=["Business"])
profiles_router = APIRouter(prefix="/businesses", tags=["Business"])


@router.get("", response_model=BusinessResponse | None)
def get_business(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    return resolve_business(db, current_user, business_id)


@router.post("", response_model=BusinessResponse, status_code=201)
def create_business(payload: BusinessCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(Business).filter(Business.owner_id == current_user.id).first():
        raise HTTPException(status_code=409, detail="Business profile already exists")
    business = Business(owner_id=current_user.id, **payload.model_dump())
    db.add(business)
    db.commit()
    db.refresh(business)
    return business


@router.patch("", response_model=BusinessResponse)
def update_business(
    payload: BusinessUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    business_id: str | None = Header(default=None, alias="X-Business-ID"),
):
    business = resolve_business(db, current_user, business_id, required=True)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(business, key, value)
    db.commit()
    db.refresh(business)
    return business


@profiles_router.get("", response_model=list[BusinessResponse])
def list_businesses(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return (
        db.query(Business)
        .filter(Business.owner_id == current_user.id)
        .order_by(Business.created_at.asc())
        .all()
    )


@profiles_router.post("", response_model=BusinessResponse, status_code=status.HTTP_201_CREATED)
def create_additional_business(
    payload: BusinessCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    plan, _ = get_plan(db, current_user)
    require_feature(db, current_user, "multiple_business_profiles")
    ensure_business_capacity(db, current_user, plan)
    business = Business(owner_id=current_user.id, **payload.model_dump())
    db.add(business)
    db.commit()
    db.refresh(business)
    return business
