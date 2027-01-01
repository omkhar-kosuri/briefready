"""The real app with fixed AI answers, used by the browser tests only."""

import json

from app.main import create_app

from .fake_claude import TOO_SURE, answer, extractor_with, message, problem


# The second suggestion invents a number, so our rules must refuse it.
CHECKS = {"checks": [
    {"item": 1, "statement": "A visitor can open the website in a browser."},
    {"item": 2, "statement": "The menu page lists 12 cakes."},
]}

# The last sentence has words the client never wrote, so our rules must refuse it.
MISTAKES = {"sentences": [
    {"number": 1, "not_covered": ""},
    {"number": 2, "not_covered": "We close on Mondays"},
    {"number": 3, "not_covered": "We want an app"},
], "mistakes": [
    {"kind": "guess", "point": 1, "quote": "a menu page", "message": "The client may have meant something else."},
]}


# An invented price, when the question asks for one. Our rules must not show it.
ANSWER = {"answer": "Ask the client which day they mean.", "go_to": "Ask"}
PRICE = {"answer": "Charge 900 euros.", "go_to": "none"}


def reply(request):
    if b"assistant inside BriefReady" in request.content:
        return message(json.dumps(PRICE if b"How much should I charge" in request.content else ANSWER))
    if b"second look" in request.content:
        return message(json.dumps(MISTAKES))
    if b"done when" in request.content:
        return message(json.dumps(CHECKS))
    return problem(500) if b"AI must fail" in request.content else message(answer(TOO_SURE))


app = create_app(extractor=extractor_with(reply))
