"""The real app with fixed AI answers, used by the browser tests only."""

from app.main import create_app

from .fake_claude import TOO_SURE, answer, extractor_with, message, problem


def reply(request):
    return problem(500) if b"AI must fail" in request.content else message(answer(TOO_SURE))


app = create_app(extractor=extractor_with(reply))
