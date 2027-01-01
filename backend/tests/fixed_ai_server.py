"""The real app with fixed AI answers, used by the browser tests only."""

import json

from app.main import create_app

from .fake_claude import TOO_SURE, answer, extractor_with, message, problem


# The second suggestion invents a number, so our rules must refuse it.
CHECKS = {"checks": [
    {"item": 1, "statement": "A visitor can open the website in a browser."},
    {"item": 2, "statement": "The menu page lists 12 cakes."},
]}

# The last warning has words the client never wrote, so our rules must refuse it.
MISTAKES = {"mistakes": [
    {"kind": "missed", "point": 0, "quote": "We close on Mondays", "message": "No point says when the shop is closed."},
    {"kind": "guess", "point": 1, "quote": "a menu page", "message": "The client may have meant something else."},
    {"kind": "missed", "point": 0, "quote": "We want an app", "message": "The app is missing."},
]}


def reply(request):
    if b"second look" in request.content:
        return message(json.dumps(MISTAKES))
    if b"done when" in request.content:
        return message(json.dumps(CHECKS))
    return problem(500) if b"AI must fail" in request.content else message(answer(TOO_SURE))


app = create_app(extractor=extractor_with(reply))
