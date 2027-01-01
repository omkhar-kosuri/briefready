"""Chooses the AI provider from the settings."""

import logging

from ..config import Settings
from .base import Extractor
from .claude import ClaudeExtractor

log = logging.getLogger("uvicorn.error")


def make_extractor(settings: Settings) -> Extractor | None:
    """Return None when AI is not set up. The app then offers manual mode only."""
    if not settings.ai_configured:
        return None
    if settings.llm_provider.lower() == "anthropic":
        return ClaudeExtractor(settings.llm_api_key, settings.llm_model)
    log.warning("LLM_PROVIDER is not known, so AI is off. Use: anthropic")
    return None
