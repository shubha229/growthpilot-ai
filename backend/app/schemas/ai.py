from pydantic import BaseModel, Field
from typing import Any, Optional
import uuid


class AnalysisRequest(BaseModel):
    focus: Optional[str] = Field(default=None, max_length=500)


class AnalysisResponse(BaseModel):
    id: uuid.UUID
    title: str
    report: dict[str, Any]
    created_at: Any


class CampaignCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    objective: str = Field(min_length=2, max_length=255)
    product_or_service: str = Field(min_length=2, max_length=255)
    target_segment: str = Field(min_length=2, max_length=255)
    location: Optional[str] = Field(default=None, max_length=255)
    duration: Optional[str] = Field(default=None, max_length=100)
    budget_range: Optional[str] = Field(default=None, max_length=100)
    preferred_language: str = "English"
    campaign_type: str = "General"
    status: str = "Draft"
    content: Optional[dict[str, Any]] = None


class CampaignUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    objective: Optional[str] = Field(default=None, min_length=2, max_length=255)
    product_or_service: Optional[str] = Field(default=None, min_length=2, max_length=255)
    target_segment: Optional[str] = Field(default=None, min_length=2, max_length=255)
    location: Optional[str] = None
    duration: Optional[str] = None
    budget_range: Optional[str] = None
    preferred_language: Optional[str] = None
    campaign_type: Optional[str] = None
    status: Optional[str] = None
    content: Optional[dict[str, Any]] = None
