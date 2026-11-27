from typing import Literal
import uuid

from pydantic import BaseModel, Field


class CreateSubscriptionRequest(BaseModel):
    plan_code: Literal["pro", "business"]
    billing_cycle: Literal["monthly", "annual"]


class ChangeSubscriptionRequest(BaseModel):
    plan_code: Literal["pro", "business"]
    billing_cycle: Literal["monthly", "annual"]


class CancelSubscriptionRequest(BaseModel):
    cancel_at_cycle_end: bool = True


class VerifyPaymentRequest(BaseModel):
    subscription_id: uuid.UUID
    razorpay_payment_id: str = Field(min_length=8, max_length=100)
    razorpay_subscription_id: str = Field(min_length=8, max_length=100)
    razorpay_signature: str = Field(min_length=64, max_length=128)
