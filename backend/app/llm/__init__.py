"""Chooses the AI provider from the settings."""

import logging

from ..config import Settings
from .base import Extractor
from .claude import ClaudeExtractor
from .cloudflare import CloudflareExtractor
from .gemini import GeminiExtractor
from .groq import GroqExtractor

log = logging.getLogger("uvicorn.error")

PROVIDERS = {"anthropic": ClaudeExtractor, "gemini": GeminiExtractor, "groq": GroqExtractor}


def make_extractor(settings: Settings) -> Extractor | None:
    """Return None when AI is not set up. The app then offers manual mode only."""
    if not settings.ai_configured:
        return None
    if settings.llm_provider.lower() == "cloudflare":
        if not settings.llm_account_id:
            log.warning("LLM_ACCOUNT_ID is missing, so AI is off")
            return None
        return CloudflareExtractor(settings.llm_api_key, settings.llm_model, settings.llm_account_id)
    provider = PROVIDERS.get(settings.llm_provider.lower())
    if provider is None:
        log.warning("LLM_PROVIDER is not known, so AI is off. Use: %s", " or ".join(["cloudflare", *PROVIDERS]))
        return None
    return provider(settings.llm_api_key, settings.llm_model)
