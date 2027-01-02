"""The AI limits, kept answers and the second service, with fixed answers only."""

import logging
from datetime import date

import httpx
import httpx2
import pytest
from fastapi.testclient import TestClient

from app.ai_use import AIUse, fingerprint
from app.config import Settings, load_settings
from app.llm import make_extractor
from app.llm.base import AIError, Extraction, LimitReached
from app.llm.cloudflare import CloudflareExtractor
from app.llm.gemini import GeminiExtractor
from app.llm.groq import GroqExtractor
from app.llm.prompt import build_assistant_prompt, build_checks_prompt, build_mistakes_prompt, build_prompt
from app.main import create_app

from .fake_claude import answer, extractor_with, message, problem

REQUEST = {"original_request": "Secret bakery needs a menu page", "project_type": "website"}
OTHER = {**REQUEST, "original_request": "Another bakery needs a menu page"}


class Service:
    """Gives these answers in order, and the last one again and again."""

    def __init__(self, *replies):
        self.left, self.calls = list(replies), 0

    def __call__(self, _):
        self.calls += 1
        return self.left.pop(0) if len(self.left) > 1 else self.left[0]


def openai_message(text):
    choice = {"index": 0, "message": {"role": "assistant", "content": text}, "finish_reason": "stop"}
    return httpx2.Response(200, json={"id": "test", "object": "chat.completion", "created": 1, "model": "m", "choices": [choice]})


def cloudflare(handler):
    return CloudflareExtractor("k", "m", "a", http_client=httpx2.Client(transport=httpx2.MockTransport(handler)))


def app_with(tmp_path, first, second=None):
    return TestClient(create_app(Settings(), tmp_path / "missing", first, second))


def health(client):
    return client.get("/api/health").json()


def test_an_identical_request_uses_no_second_call(tmp_path, caplog):
    service = Service(message(answer()))
    client = app_with(tmp_path, extractor_with(service))
    with caplog.at_level(logging.INFO):
        first, again = (client.post("/api/analyse", json=REQUEST) for _ in range(2))
        client.post("/api/analyse", json=OTHER)
    assert first.json() == again.json() and again.headers["X-AI-Read-By"] == "Claude by Anthropic"
    assert service.calls == 2 and health(client)["ai_calls_today"] == 2
    assert "AI calls today: 2 of 200. Answers used again: 1." in caplog.text
    assert "bakery" not in caplog.text.lower() and "menu" not in caplog.text.lower()


def test_a_changed_kind_of_project_is_not_identical(tmp_path):
    service = Service(message(answer()))
    client = app_with(tmp_path, extractor_with(service))
    for kind in ("website", "general"):
        client.post("/api/analyse", json={**REQUEST, "project_type": kind})
    assert service.calls == 2


def test_a_failure_is_not_kept(tmp_path):
    service = Service(problem(401), message(answer()))
    client = app_with(tmp_path, extractor_with(service))
    assert [client.post("/api/analyse", json=REQUEST).status_code for _ in range(2)] == [503, 200]


def test_only_a_button_uses_ai(tmp_path):
    service = Service(message(answer()))
    client = app_with(tmp_path, extractor_with(service))
    project = client.post("/api/analyse-by-rules", json=REQUEST).json()
    for path in ("points", "questions", "brief", "clear-message"):
        assert client.post(f"/api/{path}", json=project).status_code == 200
    assert client.post("/api/vague-words", json={"text": "a nice shop"}).status_code == 200
    assert service.calls == 0 and health(client)["ai_calls_today"] == 0


def test_a_retry_counts_as_a_call(tmp_path):
    client = app_with(tmp_path, extractor_with(Service(problem(500), message(answer()))))
    assert client.post("/api/analyse", json=REQUEST).status_code == 200
    assert health(client)["ai_calls_today"] == 2


def test_the_limit_of_the_day_and_a_new_day(monkeypatch):
    service = Service(message(answer()))
    use = AIUse([extractor_with(service)], limit=1)
    use.for_one_request().extract("one", "website")
    with pytest.raises(AIError, match="limit for today"):
        use.for_one_request().extract("two", "website")
    use.for_one_request().extract("one", "website")  # a kept answer still works
    assert service.calls == 1
    monkeypatch.setattr("app.ai_use.today", lambda: date(2099, 1, 1))
    assert use.count.used() == 0
    use.for_one_request().extract("two", "website")


def test_kept_answers_are_forgotten_after_a_day(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr("app.ai_use.time.monotonic", lambda: now[0])
    service = Service(message(answer()))
    use = AIUse([extractor_with(service)], limit=9)
    use.for_one_request().extract("one", "website")
    assert "one" not in str(list(use.kept.answers))  # only a fingerprint of the question
    now[0] += 24 * 60 * 60 + 1
    use.for_one_request().extract("one", "website")
    assert service.calls == 2


def test_the_second_service_takes_over_after_429(tmp_path, monkeypatch):
    now = [1000.0]
    monkeypatch.setattr("app.ai_use.time.monotonic", lambda: now[0])
    first, second = Service(problem(429), openai_message(answer())), Service(message(answer()))
    client = app_with(tmp_path, cloudflare(first), extractor_with(second))
    assert health(client)["ai_name"] == "Cloudflare Workers AI or Claude by Anthropic"  # said before anybody reads
    used = client.post("/api/analyse", json=REQUEST)
    assert used.status_code == 200 and used.headers["X-AI-Read-By"] == "Claude by Anthropic"
    # The first one rests for a while, so its limit is not asked again at once.
    client.post("/api/analyse", json=OTHER)
    assert (first.calls, second.calls) == (1, 2) and health(client)["ai_calls_today"] == 3
    now[0] += 15 * 60 + 1
    later = client.post("/api/analyse", json={**OTHER, "original_request": "A third bakery with a menu"})
    assert later.headers["X-AI-Read-By"] == "Cloudflare Workers AI"


@pytest.mark.parametrize("status", [401, 404])
def test_other_problems_do_not_send_the_text_to_the_second_service(tmp_path, status):
    second = Service(message(answer()))
    client = app_with(tmp_path, cloudflare(Service(problem(status))), extractor_with(second))
    assert client.post("/api/analyse", json=REQUEST).status_code == 503 and second.calls == 0


def test_without_a_second_service_the_limit_is_said(tmp_path):
    answer_ = app_with(tmp_path, cloudflare(Service(problem(429)))).post("/api/analyse", json=REQUEST)
    assert answer_.status_code == 503 and "HTTP 429" in answer_.json()["detail"]
    both = app_with(tmp_path, cloudflare(Service(problem(429))), extractor_with(Service(problem(429))))
    assert both.post("/api/analyse", json=REQUEST).status_code == 503


@pytest.mark.parametrize("adapter", [
    cloudflare, extractor_with,
    lambda _: GroqExtractor("k", "m", http_client=httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(429, json={})))),
    lambda handler: GeminiExtractor("k", "m", http_client=httpx2.Client(transport=httpx2.MockTransport(handler))),
])
def test_every_service_says_when_its_limit_is_reached(adapter):
    with pytest.raises(LimitReached):
        adapter(Service(problem(429))).ask("s", "m", Extraction)


def test_a_second_key_is_enough(monkeypatch):
    for name in ("LLM2_PROVIDER", "LLM2_MODEL", "LLM2_API_KEY", "LLM2_ACCOUNT_ID"):
        monkeypatch.delenv(name, raising=False)
    assert make_extractor(load_settings().second()) is None
    monkeypatch.setenv("LLM2_PROVIDER", "groq")
    monkeypatch.setenv("LLM2_API_KEY", "do-not-leak")
    settings = load_settings()
    assert make_extractor(settings.second()).name == "Groq" and "do-not-leak" not in repr(settings)


def test_every_kind_of_question_is_recognised_again():
    prompts = [
        lambda: build_prompt("text", "website"), lambda: build_checks_prompt("text"),
        lambda: build_mistakes_prompt("text", "points"), lambda: build_assistant_prompt("brief", "chat"),
    ]
    assert all(fingerprint(*build(), Extraction) == fingerprint(*build(), Extraction) for build in prompts)
    assert fingerprint(*build_prompt("text", "website"), Extraction) != fingerprint(*build_prompt("other", "website"), Extraction)


@pytest.mark.parametrize(
    ("provider", "key", "says"),
    [
        ("groq", "made-up-key", "ready"),
        ("groq", "", "off: LLM2_API_KEY is not set"),
        ("", "made-up-key", "off: LLM2_PROVIDER is not set"),
        ("made-up-name", "made-up-key", "off: LLM2_PROVIDER, LLM2_MODEL or LLM2_ACCOUNT_ID is not right"),
    ],
)
def test_health_says_what_the_second_service_needs(tmp_path, provider, key, says):
    settings = Settings(llm2_provider=provider, llm2_api_key=key)
    found = health(TestClient(create_app(settings, tmp_path / "missing")))
    assert found["second_ai"] == says and "made-up" not in str(found)
