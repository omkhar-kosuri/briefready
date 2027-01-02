from fastapi.testclient import TestClient

from app.config import Settings, load_settings
from app.main import create_app

WITH_KEY = Settings(llm_provider="anthropic", llm_model="test-model", llm_api_key="do-not-leak")


def make_client(tmp_path, settings=Settings()):
    (tmp_path / "index.html").write_text("<h1>BriefReady page</h1>", encoding="utf-8")
    return TestClient(create_app(settings, dist=tmp_path))


def test_health_without_ai(tmp_path):
    response = make_client(tmp_path).get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "ai_configured": False, "ai_name": "", "ai_warning": "", "ai_calls_today": 0, "ai_calls_limit": 200,
        "second_ai": "off: LLM2_PROVIDER and LLM2_API_KEY are not set"}


def test_health_with_ai_never_reveals_the_key(tmp_path):
    response = make_client(tmp_path, WITH_KEY).get("/api/health")
    assert response.json()["ai_configured"] is True
    assert "do-not-leak" not in response.text
    assert "do-not-leak" not in repr(WITH_KEY)


def test_ai_needs_provider_model_and_key():
    assert not Settings(llm_provider="anthropic", llm_api_key="x").ai_configured
    assert not Settings(llm_provider="anthropic", llm_model="m").ai_configured


def test_settings_come_from_the_environment(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", " test ")
    monkeypatch.setenv("LLM_MODEL", "m")
    monkeypatch.setenv("LLM_API_KEY", "k")
    assert load_settings() == Settings("test", "m", "k")


def test_fastapi_serves_the_react_page(tmp_path):
    response = make_client(tmp_path).get("/")
    assert response.status_code == 200
    assert "BriefReady page" in response.text


def test_unknown_api_address_is_a_json_404(tmp_path):
    client = make_client(tmp_path)
    for response in (client.get("/api/nope"), client.post("/api/nope")):
        assert response.status_code == 404
        assert "does not exist" in response.json()["detail"]


def test_api_works_before_the_frontend_is_built(tmp_path):
    client = TestClient(create_app(Settings(), dist=tmp_path / "missing"))
    assert client.get("/api/health").status_code == 200


def test_security_headers(tmp_path):
    client = make_client(tmp_path)
    api, page = client.get("/api/health"), client.get("/")
    assert api.headers["cache-control"] == "no-store"
    for response in (api, page):
        assert "default-src 'self'" in response.headers["content-security-policy"]
        assert response.headers["x-content-type-options"] == "nosniff"


def test_the_browser_checks_for_a_new_page(tmp_path):
    (tmp_path / "index.html").write_text("<p>page</p>", encoding="utf-8")
    client = TestClient(create_app(Settings(), dist=tmp_path))
    first = client.get("/")
    assert first.headers["cache-control"] == "no-cache"
    assert client.get("/", headers={"If-None-Match": first.headers["etag"]}).status_code == 304


def test_a_reload_works_on_every_page(tmp_path):
    client = make_client(tmp_path)
    for path in ("/brief", "/login", "/client", "/developer", "/developer/abc123"):
        assert "BriefReady page" in client.get(path).text
    assert client.get("/nope").status_code == 404
