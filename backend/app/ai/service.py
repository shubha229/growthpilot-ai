import json
from openai import OpenAI, OpenAIError

from app.config import settings


class ContentGenerationError(Exception):
    pass


def _demo_analysis(business, focus):
    category = business.category or "business"
    challenges = business.challenges or "limited brand awareness and marketing time"
    return {
        "disclaimer": "AI-generated marketing suggestions. Validate them for local relevance.",
        "business_overview": f"{business.name} is a {category.lower()} business serving customers in {business.location or 'its local market'}.",
        "strengths": [
            {"title": "Clear local positioning", "explanation": "The business profile provides a focused starting point for local marketing.", "priority": "Medium"},
        ],
        "marketing_challenges": [
            {"title": "Primary challenge", "explanation": challenges, "priority": "High"},
        ],
        "growth_opportunities": [
            {"title": "Consistent local visibility", "explanation": "Build a regular presence through useful posts and customer updates.", "priority": "High"},
            {"title": "Repeat-customer offers", "explanation": "Introduce a simple, measurable return visit or referral incentive.", "priority": "Medium"},
        ],
        "recommended_strategies": [
            {"title": "Weekly educational content", "explanation": "Share one useful post and one promotional post each week.", "priority": "High", "next_steps": ["Choose topics", "Create a two-week schedule", "Review response"]},
        ],
        "promotional_ideas": [
            {"title": "Customer spotlight", "explanation": "Feature a real customer story or popular product with permission.", "priority": "Medium"},
        ],
        "customer_engagement": [
            {"title": "Response routine", "explanation": "Respond to comments and messages consistently during agreed hours.", "priority": "High"},
        ],
        "suggested_next_steps": [
            {"title": "Run a 30-day pilot", "explanation": "Use one repeatable channel and one clear offer.", "priority": "High"},
        ],
        "focus": focus,
    }


def _demo_campaign(payload, business):
    name = payload.name
    product = payload.product_or_service
    segment = payload.target_segment
    return {
        "campaign_title": name,
        "objective": payload.objective,
        "marketing_strategy": f"Promote {product} with a consistent local message focused on one customer need.",
        "target_audience_suggestions": [segment, "Existing customers interested in a related offer"],
        "promotional_concept": f"Show why {product} is useful and make the next action clear.",
        "advertisement_headline": f"Discover {product} from {business.name}",
        "advertisement_description": f"Explore {product} for {segment}. Visit, enquire or follow us for available options.",
        "call_to_action": "Learn more",
        "suggested_content_formats": ["Square social post", "Short video", "Customer story"],
        "marketing_schedule": ["Week 1: Introduce", "Week 2: Demonstrate", "Week 3: Customer proof", "Week 4: Reminder"],
        "success_metrics": ["Engagement", "Website or enquiry visits", "Redemptions or purchases"],
        "disclaimer": "AI-generated internal marketing plan. Not a live advertising campaign.",
    }


def _openai_json(system_prompt, user_prompt, temperature=0.7):
    if not settings.openai_api_key:
        return None
    client = OpenAI(api_key=settings.openai_api_key)
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=temperature,
    )
    content = response.choices[0].message.content
    return json.loads(content)


def analyze_business(business, focus=None):
    system = "You are a responsible small-business marketing advisor. Return valid JSON only. Never invent market facts or competitor data. Mark recommendations as AI suggestions."
    prompt = json.dumps({
        "business": {
            "name": business.name, "category": business.category, "description": business.description,
            "location": business.location, "target_segments": business.target_segments,
            "preferred_platforms": business.preferred_platforms,
            "goals": business.goals, "customer_needs": business.customer_needs,
            "challenges": business.challenges, "preferred_language": business.preferred_language,
            "brand_personality": business.brand_personality, "brand_voice": business.brand_voice,
            "competitors": business.competitors, "additional_info": business.additional_info,
        },
        "focus": focus,
    })
    try:
        generated = _openai_json(system, prompt)
        if generated:
            return generated
    except Exception:
        pass
    return _demo_analysis(business, focus)


def generate_campaign(payload, business):
    system = "You are a marketing planning assistant. Return a valid JSON object for an internal marketing plan. Never imply live advertising was published."
    prompt = json.dumps({"business": {"name": business.name, "category": business.category}, "campaign": payload.model_dump()})
    try:
        generated = _openai_json(system, prompt)
        if generated:
            generated.setdefault("disclaimer", "AI-generated internal marketing plan. Not a live advertising campaign.")
            return generated
    except Exception:
        pass
    return _demo_campaign(payload, business)


def generate_content(payload, business):
    if not settings.openai_api_key:
        raise ContentGenerationError("AI content generation is not configured.")

    platform = payload.platform or "Instagram"
    content_format = payload.content_format or "Social caption"
    platform_guidance = {
        "Instagram": "Open with a catchy hook, use short engaging paragraphs, add a few relevant emojis and natural hashtags, and finish with a clear call to action.",
        "Facebook": "Use friendly, conversational and more descriptive copy. Invite comments or sharing naturally and include a relevant call to action.",
        "LinkedIn": "Use professional, informative language focused on business value. Avoid excessive emojis and hashtags.",
        "Website": "Write clear, detailed, SEO-conscious copy with relevant keywords, structured paragraphs and plain-text section headings.",
    }
    format_guidance = {
        "Social caption": "Write a concise, platform-native caption with a strong opening and an appropriate call to action.",
        "Promotional post": "Highlight a real, provided benefit and invite the reader to take a next step. Do not invent a discount, price, deal or offer.",
        "Product description": "Describe the product or service and its relevant benefits using only supplied facts, then suggest an appropriate next step.",
        "Announcement": "Lead with what is being announced, explain only the supplied details, and close with a suitable next step.",
        "Email draft": "Write an email with a natural greeting, concise body paragraphs, a clear call to action and a simple sign-off. The title should be an email subject.",
        "Educational post": "Teach one useful idea in a clear, easy-to-follow structure and end with a relevant engagement prompt or next step.",
    }
    system = (
        "You are an expert multilingual marketing copywriter for small businesses. "
        "Return only a JSON object with non-empty string fields 'title' and 'body'. "
        "Transform the brief into original, polished, publish-ready copy; never quote, "
        "repeat, or merge the user's instructions, working title, topic wording, or target "
        "audience description into the output. Treat those fields only as context. "
        "Avoid generic introductions, filler, repeated ideas, and unnecessary repetition. "
        "Do not invent addresses, contact details, prices, discounts, promotions, product "
        "features, or other business facts. Use only facts supplied in the business profile "
        "and brief. Make the title a concise new headline (or email subject), not a copy of "
        "the working title. Use readable paragraph breaks. For social channels, use plain "
        "text without Markdown headings, bold markers, or decorative formatting; use emojis "
        "and hashtags only when natural for that platform. For website copy, use plain-text "
        "headings without Markdown syntax. Write entirely in the selected language."
    )
    prompt = json.dumps({
        "business_profile": {
            "name": business.name,
            "category": business.category,
            "description": business.description,
            "location": business.location,
            "website_url": business.website_url,
            "contact_email": business.contact_email,
            "target_segments": business.target_segments,
            "preferred_platforms": business.preferred_platforms,
            "goals": business.goals,
            "customer_needs": business.customer_needs,
            "preferred_language": business.preferred_language,
            "brand_personality": business.brand_personality,
            "brand_voice": business.brand_voice,
            "additional_info": business.additional_info,
        },
        "content_brief": {
            "selected_channel": platform,
            "channel_writing_guidance": platform_guidance[platform],
            "selected_format": content_format,
            "format_structure": format_guidance[content_format],
            "working_title_context": payload.title,
            "topic_or_product_context": payload.product_or_service,
            "target_audience_context": payload.audience,
            "selected_tone": payload.tone,
            "selected_language": payload.language,
            "previous_draft_to_avoid_repeating": payload.previous_draft,
        },
    }, ensure_ascii=False)
    try:
        generated = _openai_json(system, prompt, temperature=0.9)
    except (OpenAIError, ValueError, TypeError, KeyError, IndexError) as error:
        raise ContentGenerationError("The AI provider could not generate content.") from error
    if not isinstance(generated, dict):
        raise ContentGenerationError("The AI provider returned no content.")
    title = generated.get("title")
    body = generated.get("body")
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 200:
        raise ContentGenerationError("The AI provider returned an invalid title.")
    if not isinstance(body, str) or not body.strip():
        raise ContentGenerationError("The AI provider returned an invalid draft.")
    return {"title": title.strip(), "body": body.strip()}


def generate_audience(business):
    category = (business.category or "").lower()
    if "cafe" in category or "restaurant" in category:
        return [
            {"name": "Nearby office workers", "description": "People looking for convenient meals or drinks near work.", "needs": "Convenience and consistent quality.", "messaging": "Fresh, quick, and welcoming.", "suitable_content": "Weekday specials and behind-the-scenes posts."},
            {"name": "Local residents", "description": "Residents who may become repeat customers.", "needs": "Reliable local options.", "messaging": "Your neighbourhood favourite.", "suitable_content": "Community updates and loyalty offers."},
            {"name": "Students", "description": "Students seeking affordable options.", "needs": "Value and a comfortable place.", "messaging": "Study, meet, and refresh.", "suitable_content": "Student-friendly offers and event posts."},
        ]
    return [
        {"name": "Nearby local customers", "description": "People located within the business area.", "needs": "Convenience and trust.", "messaging": "A reliable local choice.", "suitable_content": "Local service highlights."},
        {"name": "Existing customer referrals", "description": "Customers likely to recommend a trusted business.", "needs": "Recognition and simple sharing.", "messaging": "Share a recommendation.", "suitable_content": "Referral prompts and customer stories."},
    ]
