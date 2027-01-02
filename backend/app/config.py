"""Settings come from environment variables so that secrets never enter the code."""

import os
from dataclasses import dataclass, field

# So that a second service needs only its name and its key.
USUAL_MODEL = {"groq": "openai/gpt-oss-120b", "gemini": "gemini-helium", "cloudflare": "@cf/openai/gpt-oss-120b"}


@dataclass(frozen=True)
class Settings:
    llm_provider: str = ""
    llm_model: str = ""
    # repr=False keeps the key out of logs and error messages that print Settings.
    llm_api_key: str = field(default="", repr=False)
    llm_account_id: str = ""  # only Cloudflare needs it
    # A second service, used only while the first one answers that its limit is reached.
    llm2_provider: str = ""
    llm2_model: str = ""
    llm2_api_key: str = field(default="", repr=False)
    llm2_account_id: str = ""

    @property
    def ai_configured(self) -> bool:
        return bool(self.llm_provider and self.llm_model and self.llm_api_key)

    def second(self) -> "Settings":
        """The second service, in the form that one service needs."""
        model = self.llm2_model or USUAL_MODEL.get(self.llm2_provider.lower(), "")
        return Settings(self.llm2_provider, model, self.llm2_api_key, self.llm2_account_id)

    def second_problem(self) -> str:
        """Which setting keeps the second service off. Names only, never a value."""
        if not self.llm2_provider and not self.llm2_api_key:
            return "off: LLM2_PROVIDER and LLM2_API_KEY are not set"
        if not self.llm2_provider:
            return "off: LLM2_PROVIDER is not set"
        if not self.llm2_api_key:
            return "off: LLM2_API_KEY is not set"
        return "off: LLM2_PROVIDER, LLM2_MODEL or LLM2_ACCOUNT_ID is not right"


def load_settings() -> Settings:
    return Settings(
        llm_provider=os.environ.get("LLM_PROVIDER", "").strip(),
        llm_model=os.environ.get("LLM_MODEL", "").strip(),
        llm_api_key=os.environ.get("LLM_API_KEY", "").strip(),
        llm_account_id=os.environ.get("LLM_ACCOUNT_ID", "").strip(),
        llm2_provider=os.environ.get("LLM2_PROVIDER", "").strip(),
        llm2_model=os.environ.get("LLM2_MODEL", "").strip(),
        llm2_api_key=os.environ.get("LLM2_API_KEY", "").strip(),
        llm2_account_id=os.environ.get("LLM2_ACCOUNT_ID", "").strip(),
    )
