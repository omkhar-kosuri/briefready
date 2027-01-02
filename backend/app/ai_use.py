"""Everything around an AI call: today's count, kept answers, and the second service.

Only numbers are written to the log, never a client's text.
"""

import hashlib
import logging
import re
import time
from collections import OrderedDict
from datetime import UTC, date, datetime
from threading import Lock

from pydantic import BaseModel

from .llm.base import AIError, Extractor, LimitReached, Shape

KEEP_SECONDS = 24 * 60 * 60
MAX_KEPT = 200
REST_SECONDS = 15 * 60  # how long a service with a reached limit is left alone
RANDOM_TAG = re.compile(r"<[a-z]+_(?P<tag>[0-9a-f]{12})>\n")

log = logging.getLogger("uvicorn.error")


def today() -> date:
    return datetime.now(UTC).date()


def fingerprint(system: str, message: str, shape: type[BaseModel]) -> str:
    """The same for identical questions. Each prompt has a new random tag in its first line, so that is left out."""
    text = "\0".join([shape.__name__, system, message])
    if tag := RANDOM_TAG.match(message):
        text = text.replace(tag["tag"], "")
    return hashlib.sha256(text.encode()).hexdigest()


class DailyCount:
    """Counts the real calls of one day. The day starts at midnight UTC, which is 5:30 AM in India.

    The count lives in memory, so it also starts again when the server restarts.
    """

    def __init__(self, limit: int):
        self.limit = limit
        self.day, self.calls, self.kept = today(), 0, 0
        self.lock = Lock()

    def start_new_day(self) -> None:
        if self.day != today():
            self.day, self.calls, self.kept = today(), 0, 0

    def used(self) -> int:
        with self.lock:
            self.start_new_day()
            return self.calls

    def take(self) -> bool:
        """Count one call, or return False when today's calls are used up."""
        with self.lock:
            self.start_new_day()
            if self.calls >= self.limit:
                return False
            self.calls += 1
            self.report()
            return True

    def note_kept(self) -> None:
        with self.lock:
            self.start_new_day()
            self.kept += 1
            self.report()

    def report(self) -> None:
        log.info("AI calls today: %d of %d. Answers used again: %d.", self.calls, self.limit, self.kept)


class KeptAnswers:
    """Answers to identical questions, in memory for a day. The question itself is kept as a fingerprint only."""

    def __init__(self):
        self.answers: OrderedDict[str, tuple[float, str, BaseModel]] = OrderedDict()
        self.lock = Lock()

    def get(self, key: str) -> tuple[str, BaseModel] | None:
        with self.lock:
            self.forget_old()
            found = self.answers.get(key)
            return (found[1], found[2].model_copy(deep=True)) if found else None

    def put(self, key: str, reader: str, answer: BaseModel) -> None:
        with self.lock:
            self.answers[key] = (time.monotonic(), reader, answer.model_copy(deep=True))
            self.answers.move_to_end(key)
            self.forget_old()

    def forget_old(self) -> None:
        """The oldest answer always stands first."""
        oldest = time.monotonic() - KEEP_SECONDS
        while self.answers and (len(self.answers) > MAX_KEPT or next(iter(self.answers.values()))[0] <= oldest):
            self.answers.popitem(last=False)


class AIUse:
    """The services of this server, in the order in which they are tried."""

    def __init__(self, services: list[Extractor], limit: int):
        self.services = services
        self.count = DailyCount(limit)
        self.kept = KeptAnswers()
        self.resting: dict[int, float] = {}  # service number -> when it may be tried again

    @property
    def name(self) -> str:
        """Everybody who may read the text, because the user must know this before pressing the button."""
        return " or ".join(dict.fromkeys(service.name for service in self.services))

    @property
    def warning(self) -> str:
        return " ".join(dict.fromkeys(service.warning for service in self.services if service.warning))

    def in_order(self) -> list[tuple[int, Extractor]]:
        """Services that rest come last. They are still tried when nothing else is left."""
        now = time.monotonic()
        return sorted(enumerate(self.services), key=lambda each: self.resting.get(each[0], 0) > now)

    def for_one_request(self) -> "OneRequest":
        return OneRequest(self)


class OneRequest(Extractor):
    """Used for one button press. It knows who has read the text."""

    def __init__(self, use: AIUse):
        self.use = use
        self.name = use.name
        self.read_by = ""

    def ask_twice(self, system: str, message: str, shape: type[Shape]) -> Shape:
        key = fingerprint(system, message, shape)
        if kept := self.use.kept.get(key):
            self.read_by, answer = kept
            self.use.count.note_kept()
            return answer
        answer = super().ask_twice(system, message, shape)
        self.use.kept.put(key, self.read_by, answer)
        return answer

    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        problems: list[str] = []
        for number, service in self.use.in_order():
            if not self.use.count.take():
                raise AIError("AI has reached its limit for today.")
            try:
                answer = service.ask(system, message, shape)
            except LimitReached as reached:
                self.use.resting[number] = time.monotonic() + REST_SECONDS
                problems.append(str(reached))
                continue
            self.read_by = service.name
            return answer
        raise LimitReached(" ".join(problems))  # one reason for each service
