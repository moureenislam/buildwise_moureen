"""Asks Claude to explain a project's expected material cost (feature 3.3).

Every number comes from BuildWise's own calculation and is sent to Claude as data. Claude
only explains it and picks what matters, so the page never shows a price Claude made up.
Set ANTHROPIC_API_KEY in backend/.env, or sign in with `ant auth login`.
"""
import json

import anthropic
from pydantic import BaseModel, Field

from . import ApiError

MODEL = "claude-opus-5-5"

SYSTEM = """You help project managers in Bangladesh plan what to spend on construction materials.
You receive facts that BuildWise calculated from marketplace prices for one project's estimation.

Write for a busy project manager who is not a cost expert. Plain, short sentences. No jargon.
- Use only the numbers, items, products and sellers in the facts. Never invent a price, product or seller.
- Write amounts as BDT with South Asian digit grouping, for example BDT 85,00,000.
- The planned budget covers the whole project (labour, design and so on), not only materials.
  Say what share of it the materials take at the lowest and highest prices.
- costDrivers: explain why the items that cost the most matter, at most 5.
- savings: only suggest a cheaper seller or product listed in the facts, with what it saves. At most 5.
  If there are none, return an empty list.
- cautions: mention items that have no price yet, that prices change, and anything the user should check
  with sellers before buying. At most 4.
- summary: at most 3 sentences. budget: 1 or 2 sentences on how the cost compares with the budget."""


class Driver(BaseModel):
    item: str = Field(description="Item name exactly as in the facts")
    why: str = Field(description="One or two sentences")


class Saving(BaseModel):
    item: str = Field(description="Item name exactly as in the facts")
    suggestion: str = Field(description="Which seller or product to consider and what it saves")


class Advice(BaseModel):
    summary: str
    budget: str
    costDrivers: list[Driver]
    savings: list[Saving]
    cautions: list[str]


class AiUnavailable(ApiError):
    def __init__(self, message):
        super().__init__(message, 503)


def write_advice(facts):
    """Returns (advice as a dict, model that wrote it). Raises AiUnavailable when Claude cannot answer."""
    not_set_up = AiUnavailable("AI suggestions are not set up. Add ANTHROPIC_API_KEY to backend/.env and restart the app.")
    try:
        client = anthropic.Anthropic(timeout=180, max_retries=1)
    except anthropic.CredentialsError as error:
        # A sign-in profile is named but its files are missing or unreadable.
        raise not_set_up from error
    try:
        response = client.beta.messages.parse(
            model=MODEL,
            max_tokens=16000,
            # If the model declines, the API retries on its default fallback model.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={"effort": "medium"},
            system=SYSTEM,
            messages=[{"role": "user", "content": json.dumps(facts, ensure_ascii=False)}],
            output_format=Advice,
        )
    except TypeError as error:
        # The SDK raises this when no API key or sign-in is set.
        if "authentication" not in str(error).lower():
            raise
        raise not_set_up from error
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError) as error:
        raise AiUnavailable("The AI service refused the API key. Check ANTHROPIC_API_KEY in backend/.env.") from error
    except anthropic.RateLimitError as error:
        raise AiUnavailable("The AI service is busy. Try again in a minute.") from error
    except anthropic.APIConnectionError as error:
        raise AiUnavailable("Cannot reach the AI service. Check the internet connection and try again.") from error
    except anthropic.APIStatusError as error:
        raise AiUnavailable(f"The AI service returned an error ({error.status_code}). Try again later.") from error
    except ValueError as error:
        # The answer was cut off or was not in the requested shape.
        raise AiUnavailable("The AI's answer could not be read. Try again.") from error

    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise AiUnavailable("The AI could not write a suggestion for this estimation. Try again later.")
    return response.parsed_output.model_dump(), response.model
