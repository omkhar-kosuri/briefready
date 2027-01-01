"""Chooses the AI provider from the settings."""

import logging

from ..config import Settings
from .base import Extractor
from .claude import ClaudeExtractor
from .gemini import GeminiExtractor
from .groq import GroqExtractor

log = logging.getLogger("uvicorn.error")

PROVIDERS = {"anthropic": ClaudeExtractor, "gemini": GeminiExtractor, "groq": GroqExtractor}


def make_extractor(settings: Settings) -> Extractor | None:
    """Return None when AI is not set up. The app then offers manual mode only."""
    if not settings.ai_configured:
        return None
    provider = PROVIDERS.get(settings.llm_provider.lower())
    if provider is None:
        log.warning("LLM_PROVIDER is not known, so AI is off. Use: %s", " or ".join(PROVIDERS))
        return None
    return provider(settings.llm_api_key, settings.llm_model)
