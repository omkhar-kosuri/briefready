"""The rule checks of BriefGuard. They run on every change, use no AI, and never change a point.

Each warning explains one point that the rules made Unclear, or a sentence that no point uses.
"""

import hashlib
import re

from .checklist import find_item
from .clauses import plain
from .conflicts import DISAGREES
from .meaning import HEDGE, order_to_ai
from .mistakes import SENTENCE_END, is_covered, one_line
from .models import Point, Project, RuleWarning

MAX_WARNINGS = 20
MAX_UNUSED = 3  # a long friendly letter would otherwise fill the panel
# Only a sentence that seems to ask for something is worth a warning.
ASKS = re.compile(
    r"\b(?:need|want|must|should|please|add|include|use|make|build|budget|deadline|no|not|don't|only|by|before|"
    r"maybe|remove|customers?|visitors?|users?)\b", re.IGNORECASE
)
WHY = {
    "conflict": "Both cannot be true. Building the wrong one means doing the work twice.",
    "date": "Without a clear date you cannot plan the work or promise it.",
    "vague": "You and the client may picture different things.",
    "undecided": "If you quote this now, you promise something the client has not decided.",
    "order": "These words may not come from the client, so nobody should rely on them.",
    "unused": "A wish that is not in the brief can turn into unpaid work later.",
}


def add_rule_warnings(project: Project) -> None:
    found = [warn(point, project) for point in project.points]
    warnings = [warning for warning in found if warning]
    warnings.sort(key=lambda warning: warning.kind != "conflict")  # the most serious first
    # After the AI check, its own list of missed words is better than this simple one.
    if not project.mistake_check.current:
        warnings += unused_sentences(project)
    known = {warning.id for warning in warnings}
    project.dismissed = [each for each in project.dismissed if each in known]
    project.rule_warnings = [each for each in warnings if each.id not in project.dismissed][:MAX_WARNINGS]


def warn(point: Point, project: Project) -> RuleWarning | None:
    if point.status != "unclear" or not point.evidence or point.evidence.source != "request" or not point.reasons:
        return None
    what = next((reason for reason in point.reasons if reason.startswith(DISAGREES)), point.reasons[0])
    item = find_item(project.project_type, point.key)
    kind = kind_of(what, point)
    why = item.why_it_matters if item and kind == "vague" else WHY[kind]
    return make(kind, point.id, point.title, what, why, point.evidence.quote)


def kind_of(reason: str, point: Point) -> str:
    if reason.startswith(DISAGREES):
        return "conflict"
    if "order to an AI" in reason:
        return "order"
    if point.category == "date" and not HEDGE.search(plain(point.evidence.quote)):
        return "date"
    return "undecided" if "not decided" in reason or "not certain" in reason else "vague"


def unused_sentences(project: Project) -> list[RuleWarning]:
    if not any(point.evidence for point in project.points):
        return []  # nothing was added yet, so every sentence would be listed
    found = []
    place = 0
    for sentence in SENTENCE_END.split(project.original_request.strip()):
        place = project.original_request.find(sentence, place)
        words = plain(sentence)
        if len(words) < 8 or not ASKS.search(words) or is_covered(sentence, project) or uses(sentence, project):
            continue
        if order_to_ai(plain(project.original_request), max(place, 0)):
            continue
        found.append(make("unused", "", "Words not used yet", "No point uses this sentence.", WHY["unused"], sentence))
    return found[:MAX_UNUSED]


def uses(sentence: str, project: Project) -> bool:
    return any(
        point.evidence and point.evidence.source == "request" and point.evidence.quote in sentence for point in project.points
    )


def make(kind: str, point_id: str, title: str, what: str, why: str, quote: str) -> RuleWarning:
    # The same warning keeps its id, so a dismissed one stays away until the words change.
    text = "|".join([kind, title, what, quote])
    return RuleWarning(
        id=hashlib.sha256(text.encode()).hexdigest()[:16], kind=kind, point_id=point_id, title=title,
        what=one_line(what)[:300], why=why[:300], quote=quote,
    )
