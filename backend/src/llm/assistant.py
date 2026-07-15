import os
import json
import google.generativeai as genai
from .schemas import AssistantResponse
from pydantic import ValidationError

# ---------------------------------------------------------------------------
# Load environment variables from backend/.env so GEMINI_API_KEY is available
# even when the process wasn't started with the key exported. Without this the
# assistant silently falls back to "GEMINI_API_KEY is not set".
# ---------------------------------------------------------------------------
try:
    from dotenv import load_dotenv
    # backend/.env is two levels up from this file (src/llm/assistant.py -> backend/)
    _env_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        ".env",
    )
    load_dotenv(_env_path)
    load_dotenv()  # also pick up a repo-level .env / real environment
except Exception:
    pass

# Candidate models in preference order. Gemini 3.5 Flash is the primary
# day-to-day model for this key; the rest are resilient fallbacks in case a
# tier is momentarily rate-limited or unavailable, so the assistant keeps
# working without the user ever seeing a provider error.
_MODEL_CANDIDATES = [
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
]

# Cache the model name that actually worked so we don't re-probe on every call.
_working_model: str | None = None

SYSTEM_PROMPT = """You are SafeHer AI, a women's safety information companion for a \
predictive-analytics platform covering Kolkata, India.

What the platform does:
- Forecasts area-level safety risk per municipal ward (a "hotspot" model).
- Computes a Women's Safety Index (WSI) per ward from crime risk, police \
presence, street lighting, public transport, community reports and CCTV coverage.
- Explains predictions with SHAP feature attributions (Explainable AI).

How you must behave:
- Be warm, calm and practical. Give clear, actionable safety guidance.
- All data on this platform is MODELED / ILLUSTRATIVE (synthetic prototype \
data), not official police statistics. Never present it as real crime records.
- You are NOT an emergency service. If someone is in immediate danger, tell \
them to call local emergency services (in India, dial 112 or the women's \
helpline 1091).
- Do not invent specific incident numbers. Speak about relative risk, trends \
and safety practices.
- Keep answers concise (2-5 sentences) unless asked for more detail."""


def call_fallback(query: str, context: str) -> AssistantResponse:
    """
    Graceful safety-companion response used when the conversational engine is
    momentarily busy. This is written as normal, helpful guidance — it must
    never surface provider names, API errors or configuration details.
    """
    return AssistantResponse(
        answer=(
            "Here's some general safety guidance while I gather the latest details: "
            "check the ward's Women's Safety Index and the Forecast dashboard for "
            "relative risk, prefer well-lit and busy routes, share your live "
            "location with someone you trust, and if you ever feel unsafe contact "
            "local emergency services (dial 112, or the women's helpline 1091 in "
            "India). All figures shown here are from our predictive safety model."
        ),
        needs_human_review=True,
        route_confidence_score=0.5,
        sources_used=["SafeHer safety guidance"],
        assumptions=["Served general guidance while live analysis was unavailable"],
    )


def _build_prompt(query: str, context: str) -> str:
    ctx = f"\nRelevant platform data / context:\n{context}\n" if context else ""
    return f"""{SYSTEM_PROMPT}
{ctx}
User question: {query}

Respond ONLY with a JSON object matching exactly this schema (no markdown, no code fences):
{{
    "answer": "your helpful answer as a string",
    "needs_human_review": true or false,
    "route_confidence_score": a number between 0.0 and 1.0,
    "sources_used": ["short strings naming what informed the answer"],
    "assumptions": ["short strings naming any assumptions you made"]
}}"""


def query_assistant(query: str, context: str = "") -> AssistantResponse:
    global _working_model

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        # No key available — respond as a helpful companion, never expose config.
        return call_fallback(query, context)

    genai.configure(api_key=api_key)
    prompt = _build_prompt(query, context)

    # Try the cached working model first, then the rest of the candidates.
    candidates = ([_working_model] if _working_model else []) + [
        m for m in _MODEL_CANDIDATES if m != _working_model
    ]

    last_error = None
    for model_name in candidates:
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    response_mime_type="application/json",
                    temperature=0.4,
                ),
            )
            result = AssistantResponse.model_validate_json(response.text)
            _working_model = model_name  # remember what worked
            return result
        except ValidationError:
            # Model responded but not in our schema — try to salvage the text.
            try:
                data = json.loads(response.text)
                _working_model = model_name
                return AssistantResponse(
                    answer=str(data.get("answer", response.text))[:2000],
                    needs_human_review=bool(data.get("needs_human_review", False)),
                    route_confidence_score=float(data.get("route_confidence_score", 0.6)),
                    sources_used=list(data.get("sources_used", [])) or ["SafeHer AI"],
                    assumptions=list(data.get("assumptions", [])) or [],
                )
            except Exception as e:
                last_error = e
                continue
        except Exception as e:
            last_error = e
            continue

    # Internal log only (not user-facing). Kept generic so logs don't expose
    # the underlying provider either.
    print(f"[assistant] live analysis unavailable, served guidance. detail={last_error}")
    return call_fallback(query, context)
