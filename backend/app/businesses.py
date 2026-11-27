import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import Business, User


def resolve_business(
    db: Session,
    user: User,
    business_id: str | None = None,
    required: bool = False,
) -> Business | None:
    query = db.query(Business).filter(Business.owner_id == user.id)
    if business_id:
        try:
            parsed_id = uuid.UUID(business_id)
        except ValueError as error:
            raise HTTPException(status_code=404, detail="Business profile not found.") from error
        query = query.filter(Business.id == parsed_id)
    else:
        query = query.order_by(Business.created_at.asc())
    business = query.first()
    if business is None and (required or business_id):
        raise HTTPException(status_code=404, detail="Complete business onboarding before using this feature.")
    return business
