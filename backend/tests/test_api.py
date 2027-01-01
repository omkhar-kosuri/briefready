from app.models import MAX_REQUEST

from .conftest import BAKERY


def project(request=BAKERY, **extra):
    return {"original_request": request, "project_type": "website", **extra}


def test_full_path(client):
    data = project(points=[{
        "key": "ordering", "category": "feature", "title": "Ordering", "status": "unclear",
        "evidence": {"source": "request", "quote": "Maybe online orders"},
    }])
    checked = client.post("/api/points", json=data).json()
    asked = client.post("/api/questions", json=checked).json()
    preview = client.post("/api/replies/preview", json={"project": asked, "reply": "S1: 1B"}).json()
    assert preview["changes"][0]["after"] == "confirmed"
    brief = client.post("/api/brief", json=preview["project"]).json()
    assert "WhatsApp button" in str(brief)


def test_checklists(client):
    assert set(client.get("/api/checklists").json()) == {"website", "video", "general"}


def test_request_length(client):
    assert client.post("/api/points", json=project("x" * MAX_REQUEST)).status_code == 200
    for text in ("", "   short   ", "x" * (MAX_REQUEST + 1)):
        response = client.post("/api/points", json=project(text))
        assert response.status_code == 422
        assert "between 10 and 6,000" in response.json()["detail"]


def test_errors_never_repeat_what_was_sent(client):
    response = client.post("/api/points", json=project(points=[{"title": "SECRET-TEXT"}], secret="SECRET-TEXT"))
    assert response.status_code == 422
    assert "SECRET-TEXT" not in response.text


def test_bad_reply_gives_a_friendly_message(client):
    response = client.post("/api/replies/preview", json={"project": project(), "reply": "S1: 1B"})
    assert response.status_code == 422
    assert response.json()["detail"] == "There is no question set S1."


def test_huge_body_is_refused(client):
    assert client.post("/api/points", content=b"x" * 600_000).status_code == 413


def test_body_without_a_size_is_refused(client):
    assert client.post("/api/points", content=iter([b"{}"])).status_code == 411
