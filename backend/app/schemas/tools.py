from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


class ContentRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    content_type: str
    tone: str = "Professional"
    language: str = "English"
    product_or_service: str = Field(min_length=2, max_length=500)
    audience: str = ""
    platform: Optional[Literal["Instagram", "Facebook", "LinkedIn", "Website"]] = None
    content_format: Optional[Literal[
        "Social caption",
        "Promotional post",
        "Product description",
        "Announcement",
        "Email draft",
        "Educational post",
    ]] = None
    previous_draft: Optional[str] = Field(default=None, max_length=6000)

    @field_validator("title", "product_or_service")
    @classmethod
    def reject_blank_content_inputs(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Enter at least two non-whitespace characters.")
        return value


class ContentUpdate(BaseModel):
    title: Optional[str] = None
    body: Optional[str] = None
    content_type: Optional[str] = None
    tone: Optional[str] = None
    language: Optional[str] = None


class ActivityCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    category: str = "Social media"
    date: str
    status: str = "Planned"
    notes: Optional[str] = None


class ActivityUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    date: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None
