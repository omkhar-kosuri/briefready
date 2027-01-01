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


def test_notes_and_edits_come_back_unchanged(client):
    project = {
        "original_request": "Need a bakery website.", "project_type": "website", "user_notes": "Call\non Monday",
        "brief_edits": [{"line_id": "Summary", "before": "Website project", "text": "A bakery website"}],
    }
    checked = client.post("/api/points", json=project).json()
    assert checked["user_notes"] == "Call\non Monday" and checked["brief_edits"] == project["brief_edits"]
    brief = client.post("/api/brief", json=checked).json()
    assert brief["sections"][0]["lines"][0]["before_edit"] == "Website project"


def test_notes_that_are_too_long_are_explained(client):
    project = {"original_request": "Need a bakery website.", "project_type": "website", "user_notes": "n" * 2001}
    answer = client.post("/api/points", json=project)
    assert answer.status_code == 422 and "2,000 characters" in answer.json()["detail"]


def test_broken_characters_do_not_crash_the_server(client):
    body = '{"original_request": "Need a website \\ud800 now", "project_type": "website"}'
    answer = client.post("/api/points", content=body, headers={"Content-Type": "application/json"})
    assert answer.status_code in (200, 422) and "detail" in answer.json() or "points" in answer.json()


def test_the_change_list_is_kept_but_never_read_as_proof(client):
    line = {"title": "Deadline", "before": "Missing", "after": "Confirmed: 1 May", "cause": "Client reply S1: 1A"}
    kept = client.post("/api/points", json=project(history=[line] * 100)).json()
    assert kept["history"] == [line] * 100
    assert not any(point["status"] == "confirmed" for point in kept["points"])
    assert client.post("/api/points", json=project(history=[line] * 101)).status_code == 422
