"""The connected demo: one developer, several clients, and answers that go straight into the brief.

Every visitor gets a demo of their own. It lives in memory only and is gone after a day or when the
server restarts. A sign-in code opens one login: the developer's, or that of a single client.
"""

import hashlib
import secrets
import time
from dataclasses import dataclass, field
from threading import RLock
from typing import Annotated, Literal

from pydantic import Field

from .brief import open_line, words_of
from .consequences import Consequence, list_consequences
from .demo_samples import DEVELOPER, sample_clients
from .models import MAX_REQUEST, Model, Option, PastChange, Point, Project, ProjectType, Question, QuestionSet, Status
from .replies import preview_reply
from .reply_codes import ReplyError, read_codes
from .verify import check_points

MAX_DEMOS = 100
MAX_CLIENTS = 10
MAX_PROJECT = 200_000  # characters, so that all demos together fit in memory
MAX_HISTORY = 100
LIFETIME = 24 * 60 * 60  # seconds since the demo was last used
# Without letters and digits that look alike.
CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 12

Name = Annotated[str, Field(min_length=1, max_length=80, pattern=r"\S")]
STATUS_WORDS = {"confirmed": "Confirmed", "unclear": "Unclear", "missing": "Missing"}


class DemoError(Exception):
    """A problem with a message for the user."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


@dataclass
class Client:
    id: str
    code: str
    name: str
    contact: str
    project_name: str
    # Kept as text: it is small, and nobody can change it by accident.
    project: str = ""
    version: int = 1
    changed_by: Literal["developer", "client"] = "developer"

    def read(self) -> Project | None:
        return Project.model_validate_json(self.project) if self.project else None


@dataclass
class Demo:
    developer_code: str
    clients: list[Client]
    last_used: float
    lock: RLock = field(default_factory=RLock)


# What is sent to the browser


class Me(Model):
    role: Literal["developer", "client"]
    name: str


class ClientSummary(Model):
    id: str
    code: str
    name: str
    contact: str
    project_name: str
    project_type: ProjectType | None
    started: bool  # the freelancer has begun with the request
    counts: dict[Status, int]
    unanswered: int  # questions that wait for the client
    waiting: int  # extra work that the client has not agreed to yet
    version: int
    changed_by: Literal["developer", "client"]


class ClientRecord(ClientSummary):
    """One client's dashboard. Only the developer gets this."""

    project: Project | None
    consequences: list[Consequence]


class AskedQuestion(Model):
    number: int
    text: str
    why_it_matters: str
    options: list[Option]
    answer: str
    extra_work: Consequence | None  # what a "Yes" agrees to


class ClientView(Model):
    """What a client may see. Notes, warnings, checks and other clients are left out on purpose."""

    name: str
    contact: str
    developer: str
    project_name: str
    request: str
    project_type: ProjectType | None
    can_write: bool  # until the freelancer has started with the request
    set_number: int
    questions: list[AskedQuestion]
    seen: str  # changes when the questions change, so nobody agrees to words they have not read
    consequences: list[Consequence]
    agreed: list[str]
    open: list[str]


class NewClient(Model):
    name: Name
    contact: Name
    project_name: Name


class NewRequest(Model):
    name: Name
    project_name: Name
    project_type: ProjectType
    # At least 10 characters without the outer spaces, like Project.
    original_request: Annotated[str, Field(max_length=MAX_REQUEST, pattern=r"(?s)\S.{8,}\S")]


class SaveProject(Model):
    version: int
    project: Project


class GivenAnswer(Model):
    number: Annotated[int, Field(ge=1, le=99)]
    letter: Annotated[str, Field(pattern="^[A-DNX]$")]
    words: Annotated[str, Field(max_length=500)] = ""


class GivenAnswers(Model):
    seen: Annotated[str, Field(max_length=64)]
    answers: Annotated[list[GivenAnswer], Field(min_length=1, max_length=5)]


# The demos


class Demos:
    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.lock = RLock()  # several requests can arrive at the same moment
        self.demos: list[Demo] = []

    def create(self) -> str:
        """Start a new demo and return the developer's sign-in code."""
        clients = [
            Client(new_id(), new_code(), name, contact, project_name, project.model_dump_json())
            for name, contact, project_name, project in sample_clients()
        ]
        demo = Demo(new_code(), clients, self.clock())
        with self.lock:
            self.forget_old()
            if len(self.demos) >= MAX_DEMOS:
                self.demos.remove(min(self.demos, key=lambda each: each.last_used))
            self.demos.append(demo)
        return demo.developer_code

    def forget_old(self) -> None:
        self.demos = [each for each in self.demos if self.clock() - each.last_used < LIFETIME]

    def open(self, code: str) -> tuple[Demo, Client | None]:
        """Find the login behind a code. The client is empty for the developer."""
        code = "".join(code.upper().replace("-", "").split())
        with self.lock:
            self.forget_old()
            for demo in self.demos:
                for client in [None, *demo.clients]:
                    known = client.code if client else demo.developer_code
                    if secrets.compare_digest(known.encode(), code.encode()):
                        demo.last_used = self.clock()
                        return demo, client
        raise DemoError(401, "This sign-in code does not work. The demo may have ended, so please sign in again.")

    def developer(self, code: str) -> Demo:
        demo, client = self.open(code)
        if client:
            raise DemoError(403, "Only the developer can do this.")
        return demo

    def client(self, code: str) -> tuple[Demo, Client]:
        demo, client = self.open(code)
        if client is None:
            raise DemoError(403, "Only a client can do this.")
        return demo, client

    def delete(self, code: str) -> None:
        demo = self.developer(code)
        with self.lock:
            self.demos = [each for each in self.demos if each is not demo]


def new_code() -> str:
    return "".join(secrets.choice(CODE_LETTERS) for _ in range(CODE_LENGTH))


def new_id() -> str:
    return secrets.token_hex(4)


# The developer's side


def find_client(demo: Demo, client_id: str) -> Client:
    client = next((each for each in demo.clients if each.id == client_id), None)
    if client is None:
        raise DemoError(404, "This client is not in your list.")
    return client


def add_client(demo: Demo, new: NewClient) -> ClientRecord:
    with demo.lock:
        if len(demo.clients) >= MAX_CLIENTS:
            raise DemoError(409, f"This demo can hold up to {MAX_CLIENTS} clients.")
        client = Client(new_id(), new_code(), new.name.strip(), new.contact.strip(), new.project_name.strip())
        demo.clients.append(client)
    return show_record(client)


def save_project(demo: Demo, client_id: str, data: SaveProject) -> ClientRecord:
    client = find_client(demo, client_id)
    text = check_points(data.project).model_dump_json()
    if len(text) > MAX_PROJECT:
        raise DemoError(413, "This project is too large for the demo.")
    with demo.lock:
        if data.version != client.version:
            raise DemoError(409, "This project has changed in the meantime.")
        client.project, client.version, client.changed_by = text, client.version + 1, "developer"
        return show_record(client)


def show_summary(client: Client) -> ClientSummary:
    project = client.read()
    points = project.points if project else []
    open_set = find_open_set(project)
    return ClientSummary(
        id=client.id, code=client.code, name=client.name, contact=client.contact, project_name=client.project_name,
        project_type=project.project_type if project else None,
        started=is_started(project),
        counts={status: sum(point.status == status for point in points) for status in STATUS_WORDS},
        unanswered=sum(not question.answer for question in open_set.questions) if open_set else 0,
        waiting=sum(point.awaiting_confirmation for point in points),
        version=client.version, changed_by=client.changed_by,
    )


def show_record(client: Client) -> ClientRecord:
    project = client.read()
    return ClientRecord(
        **show_summary(client).model_dump(),
        project=project,
        consequences=list_consequences(project) if project else [],
    )


# The client's side


def find_open_set(project: Project | None) -> QuestionSet | None:
    sets = project.question_sets if project else []
    return next((each for each in sets if each.state == "open"), None)


def is_started(project: Project | None) -> bool:
    """A request from a client has no points at all before the freelancer opens it."""
    return bool(project and project.points)


def write_request(demo: Demo, client: Client, new: NewRequest) -> ClientView:
    """Keep the client's own words. Reading them, with or without AI, is the freelancer's step."""
    project = Project(original_request=new.original_request, project_type=new.project_type)
    with demo.lock:
        if is_started(client.read()):
            raise DemoError(409, f"{DEVELOPER} has already started with your request, so it cannot be changed here.")
        if client.contact == client.name:  # nobody has named a separate contact person
            client.contact = new.name.strip()
        client.name, client.project_name = new.name.strip(), new.project_name.strip()
        client.project, client.version, client.changed_by = project.model_dump_json(), client.version + 1, "client"
        return show_client(client)


def fingerprint(question_set: QuestionSet | None) -> str:
    return hashlib.sha256(question_set.model_dump_json().encode()).hexdigest()[:32] if question_set else ""


def show_client(client: Client) -> ClientView:
    project = client.read()
    open_set = find_open_set(project)
    consequences = list_consequences(project) if project else []

    def asked(question: Question) -> AskedQuestion:
        about = [
            each for each in consequences
            if question.confirms and each.point_key == question.point_key and each.state == "waiting"
        ]
        return AskedQuestion(
            number=question.number, text=question.text, why_it_matters=question.why_it_matters,
            options=question.options, answer=question.answer, extra_work=about[-1] if about else None,
        )

    points = project.points if project else []
    return ClientView(
        name=client.name, contact=client.contact, developer=DEVELOPER, project_name=client.project_name,
        request=project.original_request if project else "",
        project_type=project.project_type if project else None,
        can_write=not is_started(project),
        set_number=open_set.number if open_set else 0,
        questions=[asked(question) for question in open_set.questions] if open_set else [],
        seen=fingerprint(open_set),
        consequences=consequences,
        agreed=[
            words_of(point) + (" (not wanted)" if point.excluded else "")
            for point in points if point.status == "confirmed"
        ],
        open=[open_line(point).text for point in points if point.status != "confirmed"],
    )


def save_answers(demo: Demo, client: Client, given: GivenAnswers) -> ClientView:
    """Use the client's answers at once. The rules are the same as for a pasted reply."""
    with demo.lock:
        before = client.read()
        open_set = find_open_set(before)
        if open_set is None or given.seen != fingerprint(open_set):
            raise DemoError(409, "The questions have changed. Nothing was sent. Please read the new ones and answer again.")
        project = before
        answered: list[tuple[str, str, str]] = []  # point, title and Reply Code
        for answer in given.answers:
            preview = preview_reply(project, as_reply(open_set.number, answer))
            project = preview.project
            answered += [
                (change.point_id, change.title, f"S{open_set.number}: {answer.number}{answer.letter}")
                for change in preview.changes if change.point_id
            ]
        project = check_points(project)
        project.history = (project.history + list_changes(before, project, answered))[-MAX_HISTORY:]
        client.project, client.version, client.changed_by = project.model_dump_json(), client.version + 1, "client"
        return show_client(client)


def as_reply(set_number: int, answer: GivenAnswer) -> str:
    """Write the answer as a Reply Code, so the same proof and rules are used as for a message."""
    words = answer.words.strip()
    if words and answer.letter != "X":
        raise ReplyError("Please choose Other to answer in your own words.")
    reply = f"S{set_number}: {answer.number}{answer.letter} {words}".strip()
    # Words such as "2B" could be read as an answer to another question.
    codes = read_codes(reply, lambda _: list(range(1, 100)))
    if codes is None or len(codes.answers) != 1:
        raise ReplyError(f"Please write your answer to question {answer.number} without codes such as 2B.")
    if answer.letter == "X" and not codes.answers[0].words:
        raise ReplyError(f"Please write your own answer to question {answer.number}.")
    return reply


def list_changes(before: Project, after: Project, answered: list[tuple[str, str, str]]) -> list[PastChange]:
    """Lines for "What changed". frontend/src/lib/history.ts does this for the developer's changes."""
    old = {point.id: point for point in before.points}
    new = {point.id: point for point in after.points}
    changes = [
        PastChange(
            title=title, before=describe(old.get(point_id)), after=describe(new.get(point_id)),
            cause=f"Client answered on their own login, {code}",
        )
        for point_id, title, code in answered
    ]
    return [change for change in changes if change.before != change.after]


def describe(point: Point | None) -> str:
    if point is None:
        return "Not in the brief"
    label = STATUS_WORDS[point.status]
    if point.excluded:
        label += ", not wanted"
    if point.awaiting_confirmation:
        label += ", awaiting client confirmation"
    words = point.value or (f"“{point.evidence.quote}”" if point.evidence else "")
    text = f"{label}: {words}" if words else label
    return text if len(text) <= 300 else text[:299] + "…"
