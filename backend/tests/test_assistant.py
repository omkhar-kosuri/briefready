import json

import pytest

from app.assistant import ADDED_NUMBER, ChatMessage, answer
from app.config import Settings
from app.main import create_app
from app.models import Project
from app.verify import check_points
from fastapi.testclient import TestClient

from .fake_claude import extractor_with, message, problem
from .test_analyse import ai_client

PROJECT = check_points(Project(original_request="Need a site with 5 pages. Mail asha@example.com.", project_type="website"))


def says(text, go_to="none"):
    return lambda _: message(json.dumps({"answer": text, "go_to": go_to}))


def ask(text, reply, project=PROJECT):
    return answer([ChatMessage(role="user", text=text)], project, extractor_with(reply))


def test_it_answers_and_offers_a_step():
    found = ask("What now?", says("Ask the client about the deadline.", "Ask"))
    assert (found.text, found.go_to, found.refused) == ("Ask the client about the deadline.", "Ask", False)


@pytest.mark.parametrize("text", ["Charge 900 euros.", "It takes 12 days.", "The deadline is 3 March."])
def test_an_invented_number_is_not_shown(text):
    found = ask("What should I tell the client?", says(text))
    assert (found.text, found.refused, found.go_to) == (ADDED_NUMBER, True, "")


@pytest.mark.parametrize("text", [
    "The client wants 5 pages.", "1. Open 3 Ask.\n2. Paste S1: 1B 2A.", "You said 700 euros.", "There are 0 confirmed points.",
])
def test_known_numbers_and_steps_are_fine(text):
    assert ask("Is 700 euros in the brief?", says(text)).text == text


def test_an_earlier_answer_of_the_ai_is_no_proof():
    chat = [ChatMessage(role="assistant", text="It costs 900 euros."), ChatMessage(role="user", text="How much?")]
    assert answer(chat, None, extractor_with(says("900 euros."))).refused


def test_contacts_are_hidden_from_ai_and_put_back():
    def handler(request):
        sent = request.content.decode()
        assert "asha@example.com" not in sent and "0123456789" not in sent
        return says("Write to [EMAIL_1].")(request)

    assert ask("My number is 0123456789. Who do I write to?", handler).text == "Write to asha@example.com."


def test_the_route(tmp_path):
    body = {"project": None, "messages": [{"role": "user", "text": "Hi"}]}
    assert ai_client(tmp_path, says("Hello!")).post("/api/assistant", json=body).json() == {"text": "Hello!", "go_to": "", "refused": False}
    assert ai_client(tmp_path, lambda _: problem(500)).post("/api/assistant", json=body).status_code == 503
    off = TestClient(create_app(Settings(), tmp_path / "missing"))
    assert off.post("/api/assistant", json=body).json()["detail"] == "AI is not set up."
    assert "2,000 characters" in off.post("/api/assistant", json={"messages": []}).json()["detail"]
