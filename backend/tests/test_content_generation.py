import json
import unittest
import uuid
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.ai import service
from app.billing.catalog import seed_plan_catalog
from app.database import Base
from app.models import Business, User
from app.routes.tools import create_content
from app.schemas.tools import ContentRequest


class ContentGenerationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        seed_plan_catalog(self.db)
        self.user = User(
            id=uuid.uuid4(),
            name="Content Test",
            email=f"{uuid.uuid4()}@example.test",
            hashed_password="not-a-real-password",
        )
        self.db.add(self.user)
        self.db.commit()
        self.business = Business(
            owner_id=self.user.id,
            name="Blue Bird Cafe",
            category="Cafe",
            description="A neighbourhood cafe serving coffee and snacks.",
            brand_voice="Warm and welcoming",
        )
        self.db.add(self.business)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_content_endpoint_saves_structured_ai_title_and_body(self):
        payload = ContentRequest(
            title="Promote Blue Bird Cafe's coffee and snacks",
            content_type="Instagram · Promotional post",
            tone="Friendly",
            language="English",
            product_or_service="Coffee and snacks",
            audience="People looking for a relaxed afternoon break",
            platform="Instagram",
            content_format="Promotional post",
            previous_draft="A previous version to avoid repeating.",
        )
        ai_result = {
            "title": "Make room for a better break",
            "body": "A comforting cup and a little something to enjoy. Drop by and tell us what you're sipping.",
        }

        with patch.object(service.settings, "openai_api_key", "test-key"):
            with patch.object(service, "_openai_json", return_value=ai_result) as openai_json:
                saved = create_content(payload, self.db, self.user, None)

        self.assertEqual(saved["title"], ai_result["title"])
        self.assertEqual(saved["body"], ai_result["body"])
        self.assertEqual(saved["content_type"], "Instagram · Promotional post")
        prompt = json.loads(openai_json.call_args.args[1])
        self.assertEqual(prompt["business_profile"]["name"], "Blue Bird Cafe")
        self.assertEqual(prompt["content_brief"]["selected_channel"], "Instagram")
        self.assertEqual(prompt["content_brief"]["selected_format"], "Promotional post")
        self.assertEqual(prompt["content_brief"]["topic_or_product_context"], "Coffee and snacks")
        self.assertEqual(prompt["content_brief"]["target_audience_context"], payload.audience)
        self.assertEqual(prompt["content_brief"]["selected_tone"], "Friendly")
        self.assertEqual(prompt["content_brief"]["selected_language"], "English")
        self.assertEqual(
            prompt["content_brief"]["previous_draft_to_avoid_repeating"],
            payload.previous_draft,
        )
        self.assertEqual(openai_json.call_args.kwargs["temperature"], 0.9)
        self.assertEqual(self.db.query(Business).count(), 1)

    def test_all_supported_channels_and_formats_are_prompted(self):
        platforms = ("Instagram", "Facebook", "LinkedIn", "Website")
        formats = (
            "Social caption",
            "Promotional post",
            "Product description",
            "Announcement",
            "Email draft",
            "Educational post",
        )
        response = {"title": "A fresh idea", "body": "Original copy with a clear next step."}

        with patch.object(service.settings, "openai_api_key", "test-key"):
            for platform in platforms:
                for content_format in formats:
                    payload = ContentRequest(
                        title="A new way to enjoy coffee",
                        content_type=f"{platform} · {content_format}",
                        product_or_service="Coffee",
                        platform=platform,
                        content_format=content_format,
                    )
                    with patch.object(service, "_openai_json", return_value=response) as openai_json:
                        service.generate_content(payload, self.business)

                    prompt = json.loads(openai_json.call_args.args[1])
                    self.assertEqual(prompt["content_brief"]["selected_channel"], platform)
                    self.assertTrue(prompt["content_brief"]["channel_writing_guidance"])
                    self.assertEqual(prompt["content_brief"]["selected_format"], content_format)
                    self.assertTrue(prompt["content_brief"]["format_structure"])

    def test_missing_ai_configuration_fails_instead_of_returning_template_copy(self):
        payload = ContentRequest(
            title="Coffee launch",
            content_type="Instagram · Social caption",
            product_or_service="Coffee",
            platform="Instagram",
            content_format="Social caption",
        )
        with patch.object(service.settings, "openai_api_key", ""):
            with self.assertRaises(service.ContentGenerationError):
                service.generate_content(payload, self.business)

    def test_endpoint_returns_friendly_error_when_ai_is_unavailable(self):
        payload = ContentRequest(
            title="Coffee launch",
            content_type="Instagram · Social caption",
            product_or_service="Coffee",
            platform="Instagram",
            content_format="Social caption",
        )
        with patch.object(service.settings, "openai_api_key", ""):
            with self.assertRaises(HTTPException) as error:
                create_content(payload, self.db, self.user, None)

        self.assertEqual(error.exception.status_code, 503)
        self.assertEqual(
            error.exception.detail["message"],
            "We couldn't create your draft right now. Please try again.",
        )
        self.assertNotIn("not configured", str(error.exception.detail))

    def test_required_text_inputs_reject_whitespace(self):
        with self.assertRaises(ValidationError):
            ContentRequest(
                title="  ",
                content_type="Instagram · Social caption",
                product_or_service="Coffee",
            )
        with self.assertRaises(ValidationError):
            ContentRequest(
                title="Coffee",
                content_type="Instagram · Social caption",
                product_or_service="  ",
            )


if __name__ == "__main__":
    unittest.main()
