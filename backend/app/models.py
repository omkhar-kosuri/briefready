"""The shapes of data shared by the whole app. frontend/src/lib/types.ts mirrors this file."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

MIN_REQUEST = 10
MAX_REQUEST = 6_000
MAX_NOTES = 2_000

ProjectType = Literal["website", "video", "general"]
Category = Literal["deliverable", "feature", "constraint", "date", "responsibility", "style", "other"]
Status = Literal["confirmed", "unclear", "missing"]
ShortText = Annotated[str, Field(max_length=300)]
LongText = Annotated[str, Field(max_length=MAX_REQUEST)]


class Model(BaseModel):
    # Unknown fields are refused, so a spelling mistake cannot pass unnoticed.
    # Error messages leave out the input, because it is client text.
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class Evidence(Model):
    """The client's own words behind a point."""

    source: Literal["request", "client_reply"]
    quote: LongText
    # Where the quote is in the request. Empty for client replies.
    start: int | None = None
    end: int | None = None
    # For example "S1: 1B". Empty for quotes from the request.
    reply_code: ShortText | None = None


class Point(Model):
    id: ShortText = ""  # the server fills this in
    key: ShortText  # a checklist key such as "ordering", or "custom"
    category: Category
    title: Annotated[str, Field(min_length=1, max_length=120)]
    value: LongText = ""
    status: Status
    excluded: bool = False  # True: the client said they do NOT want this
    evidence: Evidence | None = None
    reasons: Annotated[list[ShortText], Field(max_length=20)] = []
    awaiting_confirmation: bool = False
    edited_by_user: bool = False
    # The user has read the client's own words in a reply and found them clear.
    reviewed_by_user: bool = False


class Option(Model):
    letter: Annotated[str, Field(pattern="^[A-DNX]$")]
    text: ShortText
    excludes: bool = False  # choosing this means the client does not want the item
    adds_work: bool = False
    consequence: ShortText = ""
    scope: ShortText = ""


class Question(Model):
    number: int
    point_key: ShortText
    text: ShortText
    why_it_matters: ShortText
    options: Annotated[list[Option], Field(max_length=6)]
    point_id: ShortText = ""  # only for points outside the checklist
    confirms: LongText = ""  # the extra work that a "Yes" agrees to
    answer: Annotated[str, Field(max_length=1)] = ""  # the letter the client chose


class QuestionSet(Model):
    number: int
    questions: Annotated[list[Question], Field(max_length=5)]
    state: Literal["open", "answered", "replaced"] = "open"


class BriefEdit(Model):
    """The user's own wording for one line of the brief. The point behind it never changes."""

    line_id: ShortText
    before: LongText  # the line as it was. When it changes, this edit no longer fits
    text: Annotated[str, Field(min_length=1, max_length=MAX_REQUEST)]


class DoneCheck(Model):
    """How to test one confirmed item. Written or accepted by the user, never by the client."""

    point_id: ShortText
    item: Annotated[str, Field(max_length=MAX_REQUEST + 200)]  # the words of the point when the check was made
    text: Annotated[str, Field(min_length=1, max_length=300)]
    accepted: bool = False


MistakeKind = Literal["missed", "meaning", "conflict", "guess"]


class MistakeWarning(Model):
    """Something a second AI look found strange. It can be wrong and changes nothing."""

    kind: MistakeKind
    point_id: ShortText  # empty for a missed point
    item: Annotated[str, Field(max_length=MAX_REQUEST + 250)]  # the point as it was then
    quote: Annotated[str, Field(min_length=1, max_length=MAX_REQUEST)]
    message: ShortText


class MistakeCheck(Model):
    version: Annotated[str, Field(max_length=16)] = ""  # which brief was checked. Empty: none yet
    current: bool = False  # the server works this out
    warnings: Annotated[list[MistakeWarning], Field(max_length=10)] = []
    ignored: Annotated[list[MistakeWarning], Field(max_length=50)] = []


class RuleWarning(Model):
    """A warning from our own rules. The server works it out again on every call."""

    id: ShortText
    kind: Literal["conflict", "date", "vague", "undecided", "order", "unused"]
    point_id: ShortText  # empty for a sentence that no point uses
    title: ShortText
    what: ShortText
    why: ShortText
    quote: LongText
    others: Annotated[list[LongText], Field(max_length=100)] = []  # the other phrases of a conflict


class Approval(Model):
    """The user's note that somebody approved one version of the brief. It is not a signature."""

    who: Literal["freelancer", "client"]
    version: Annotated[str, Field(min_length=1, max_length=16)]
    when: Annotated[str, Field(min_length=1, max_length=40)]
    how: Annotated[str, Field(max_length=200)] = ""


class PastChange(Model):
    """One line of the "What changed" list. It is only shown: no rule reads it."""

    title: ShortText
    before: ShortText
    after: ShortText
    cause: ShortText


class Project(Model):
    original_request: Annotated[str, Field(max_length=MAX_REQUEST)]
    project_type: ProjectType
    points: Annotated[list[Point], Field(max_length=100)] = []
    question_sets: Annotated[list[QuestionSet], Field(max_length=100)] = []
    brief_edits: Annotated[list[BriefEdit], Field(max_length=200)] = []
    user_notes: Annotated[str, Field(max_length=MAX_NOTES)] = ""
    # Keys of required checklist items that the user, not the client, has ruled out.
    not_needed: Annotated[list[ShortText], Field(max_length=50)] = []
    done_checks: Annotated[list[DoneCheck], Field(max_length=100)] = []
    mistake_check: MistakeCheck = MistakeCheck()
    rule_warnings: Annotated[list[RuleWarning], Field(max_length=300)] = []
    dismissed: Annotated[list[ShortText], Field(max_length=300)] = []  # ids of rule warnings
    history: Annotated[list[PastChange], Field(max_length=100)] = []
    finished: Annotated[list[ShortText], Field(max_length=100)] = []  # ids of points ticked in the checklist
    approvals: Annotated[list[Approval], Field(max_length=10)] = []

    @field_validator("original_request")
    @classmethod
    def long_enough(cls, text: str) -> str:
        # Only measured without outer spaces. The client's text itself is never changed.
        if len(text.strip()) < MIN_REQUEST:
            raise ValueError("too short")
        return text
