"""Settings come from environment variables so that secrets never enter the code."""

import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    llm_provider: str = ""
    llm_model: str = ""
    # repr=False keeps the key out of logs and error messages that print Settings.
    llm_api_key: str = field(default="", repr=False)
    llm_account_id: str = ""  # only Cloudflare needs it

    @property
    def ai_configured(self) -> bool:
        return bool(self.llm_provider and self.llm_model and self.llm_api_key)


def load_settings() -> Settings:
    return Settings(
        llm_provider=os.environ.get("LLM_PROVIDER", "").strip(),
        llm_model=os.environ.get("LLM_MODEL", "").strip(),
        llm_api_key=os.environ.get("LLM_API_KEY", "").strip(),
        llm_account_id=os.environ.get("LLM_ACCOUNT_ID", "").strip(),
    )
