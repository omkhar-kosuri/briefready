import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.vague_words import vague_words


def found(text: str) -> list[str]:
    return [each.words for each in vague_words(text)]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Need a simple, modern bakery website in one month. Must have a menu page. Maybe online orders. No online payment.",
         ["simple", "modern", "in one month", "Maybe"]),
        ("Make a cinematic reel quickly. Use trending music.", ["cinematic", "quickly", "trending"]),
        ("Booking if possible, a few photos, about 5 pages, cheap, etc.", ["if possible", "a few", "about 5", "cheap", "etc"]),
        ("It must be ready by Friday or as soon as possible.", ["by Friday", "as soon as possible"]),
        ("lorem ipsum goes here", ["lorem ipsum"]),
    ],
)
def test_vague_words_are_found(text, expected):
    assert found(text) == expected


@pytest.mark.parametrize(
    "text",
    [
        "Good morning. Five pages, ready no later than 5 March 2099.",
        "Not only a menu page but also a map.",
        "The shop sells fast food. Customers can follow us on Instagram.",
        "Ready by Friday 5 March 2099, in red or blue.",
    ],
)
def test_clear_words_are_left_alone(text):
    assert found(text) == []


def test_positions_count_an_emoji_as_one_character():
    text = "🍞🍞 a MODERN site"
    [word] = vague_words(text)
    assert text[word.start : word.end] == word.words == "MODERN"


def test_the_route_answers_and_refuses_too_much():
    client = TestClient(create_app())
    answer = client.post("/api/vague-words", json={"text": "A modern site"})
    assert answer.json() == [{"start": 2, "end": 8, "words": "modern", "ask": "What exactly do you mean? Can you show an example?"}]
    assert client.post("/api/vague-words", json={"text": ""}).json() == []
    assert client.post("/api/vague-words", json={"text": "a" * 6001}).status_code == 422
