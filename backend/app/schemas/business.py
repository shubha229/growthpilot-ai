from pydantic import BaseModel, EmailStr, Field
from typing import Optional
import uuid


class BusinessBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=120)
    description: Optional[str] = None
    location: Optional[str] = None
    website_url: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    target_segments: Optional[str] = None
    preferred_platforms: Optional[str] = None
    goals: Optional[str] = None
    customer_needs: Optional[str] = None
    preferred_language: str = "English"
    challenges: Optional[str] = None
    brand_personality: Optional[str] = None
    brand_voice: Optional[str] = None
    competitors: Optional[str] = None
    additional_info: Optional[str] = None
    logo_url: Optional[str] = None
    primary_colour: str = "#102D46"
    secondary_colour: str = "#0D9488"
    social_links: Optional[str] = None
    onboarding_complete: bool = False


class BusinessCreate(BusinessBase):
    pass


class BusinessUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = None
    location: Optional[str] = None
    website_url: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    target_segments: Optional[str] = None
    preferred_platforms: Optional[str] = None
    goals: Optional[str] = None
    customer_needs: Optional[str] = None
    preferred_language: Optional[str] = None
    challenges: Optional[str] = None
    brand_personality: Optional[str] = None
    brand_voice: Optional[str] = None
    competitors: Optional[str] = None
    additional_info: Optional[str] = None
    logo_url: Optional[str] = None
    primary_colour: Optional[str] = None
    secondary_colour: Optional[str] = None
    social_links: Optional[str] = None
    onboarding_complete: Optional[bool] = None


class BusinessResponse(BusinessBase):
    id: uuid.UUID
    owner_id: uuid.UUID

    model_config = {"from_attributes": True}
