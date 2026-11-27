import base64
import hashlib
import hmac
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.config import settings


class GatewayError(Exception):
    pass


class GatewayNotConfigured(GatewayError):
    pass


def verify_subscription_signature(payment_id: str, subscription_id: str, signature: str, secret: str) -> bool:
    message = f"{payment_id}|{subscription_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


class RazorpayGateway:
    base_url = "https://api.razorpay.com/v1"

    def __init__(self):
        self.key_id = settings.razorpay_key_id.strip()
        self.key_secret = settings.razorpay_key_secret.strip()
        if not self.key_id or not self.key_secret:
            raise GatewayNotConfigured("Razorpay API credentials are not configured.")
        if settings.environment.lower() != "production":
            if settings.razorpay_mode.lower() != "test" or not self.key_id.startswith("rzp_test_"):
                raise GatewayNotConfigured("Development checkout requires Razorpay test-mode credentials.")

    def create_subscription(self, plan_id: str, local_subscription_id: str) -> dict:
        return self._request(
            "POST",
            "/subscriptions",
            {
                "plan_id": plan_id,
                "total_count": 100,
                "quantity": 1,
                "customer_notify": True,
                "notes": {"growthpilot_subscription_id": local_subscription_id},
            },
        )

    def fetch_plan(self, plan_id: str) -> dict:
        return self._request("GET", f"/plans/{plan_id}")

    def fetch_subscription(self, subscription_id: str) -> dict:
        return self._request("GET", f"/subscriptions/{subscription_id}")

    def fetch_payment(self, payment_id: str) -> dict:
        return self._request("GET", f"/payments/{payment_id}")

    def cancel_subscription(self, subscription_id: str, cancel_at_cycle_end: bool) -> dict:
        return self._request(
            "POST",
            f"/subscriptions/{subscription_id}/cancel",
            {"cancel_at_cycle_end": cancel_at_cycle_end},
        )

    def update_subscription(self, subscription_id: str, plan_id: str, schedule_change_at: str) -> dict:
        return self._request(
            "PATCH",
            f"/subscriptions/{subscription_id}",
            {
                "plan_id": plan_id,
                "schedule_change_at": schedule_change_at,
                "customer_notify": True,
            },
        )

    def _request(self, method: str, path: str, payload: dict | None = None) -> dict:
        token = base64.b64encode(f"{self.key_id}:{self.key_secret}".encode("utf-8")).decode("ascii")
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(
            f"{self.base_url}{path}",
            data=body,
            method=method,
            headers={
                "Authorization": f"Basic {token}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )
        try:
            with urlopen(request, timeout=15) as response:
                result = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            error.read()
            raise GatewayError("Razorpay rejected the billing request.") from error
        except (URLError, TimeoutError, json.JSONDecodeError) as error:
            raise GatewayError("Razorpay is temporarily unavailable.") from error
        if not isinstance(result, dict):
            raise GatewayError("Razorpay returned an invalid response.")
        return result
