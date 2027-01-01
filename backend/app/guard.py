"""The rule checks of BriefGuard. They run on every change, use no AI, and never change a point.

Each warning explains one point that the rules made Unclear, or a sentence that no point uses.
"""

import hashlib
import re

from .checklist import find_item
from .clauses import plain
from .conflicts import DISAGREES, conflict_groups
from .meaning import HEDGE, order_to_ai
from .mistakes import SENTENCE_END, is_covered, one_line
from .models import Point, Project, RuleWarning

MAX_POINT_WARNINGS = 200
MAX_UNUSED = 60  # the rest stays together in the last card, so no sentence is ever lost
WHY = {
    "conflict": "Both cannot be true. Building the wrong one means doing the work twice.",
    "date": "Without a clear date you cannot plan the work or promise it.",
    "vague": "You and the client may picture different things.",
    "undecided": "If you quote this now, you promise something the client has not decided.",
    "order": "These words may not come from the client, so nobody should rely on them.",
    "unused": "A wish that is not in the brief can turn into unpaid work later.",
}


def add_rule_warnings(project: Project) -> None:
    groups = conflict_groups(project.points)
    told = {point.id for group in groups for point in group}
    found = [conflict(group) for group in groups]
    found += [warning for point in project.points if point.id not in told and (warning := warn(point, project))]
    warnings = found[:MAX_POINT_WARNINGS] + unused_sentences(project)
    known = {warning.id for warning in warnings}
    project.dismissed = [each for each in project.dismissed if each in known]
    project.rule_warnings = [each for each in warnings if each.id not in project.dismissed]


def conflict(group: list[Point]) -> RuleWarning:
    """One card for one conflict, with every phrase that belongs to it."""
    quotes = list(dict.fromkeys(point.evidence.quote for point in group))
    titles = " / ".join(dict.fromkeys(point.title for point in group))
    what = f"These {len(quotes)} phrases say different things." if len(quotes) > 1 else "The same phrase is used in two different ways."
    return make("conflict", group[0].id, f"Conflicting phrases: {titles}"[:300], what, WHY["conflict"], quotes[0], quotes[1:])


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
    """Every sentence that no point uses, also greetings, because only a person can say that it holds no wish."""
    request = project.original_request
    check = project.mistake_check
    told_by_ai = [each.quote for each in check.warnings + check.ignored if each.kind == "missed"]
    unused = []
    place = 0
    for sentence in SENTENCE_END.split(request.strip()):
        place = max(request.find(sentence, place), 0)
        if re.search(r"\w", sentence) and not is_covered(sentence, project) and not uses(sentence, project) and not any(quote in sentence for quote in told_by_ai):
            unused.append((place, sentence))
        place += len(sentence)
    if len(unused) > MAX_UNUSED:
        start = unused[MAX_UNUSED - 1][0]
        unused[MAX_UNUSED - 1 :] = [(start, request[start : unused[-1][0] + len(unused[-1][1])])]
    found = []
    for place, sentence in unused:
        if order_to_ai(plain(request), place):
            what = "This looks like an order to an AI, or stands after one. No point uses it."
            found.append(make("order", "", "An order to an AI?", what, WHY["order"], sentence))
        else:
            found.append(make("unused", "", "Words not used yet", "No point uses this sentence.", WHY["unused"], sentence))
    return list({warning.id: warning for warning in found}.values())


def uses(sentence: str, project: Project) -> bool:
    return any(
        point.evidence and point.evidence.source == "request" and point.evidence.quote in sentence for point in project.points
    )


def make(kind: str, point_id: str, title: str, what: str, why: str, quote: str, others: list[str] | None = None) -> RuleWarning:
    # The same warning keeps its id, so a dismissed one stays away until the words change.
    text = "|".join([kind, title, what, quote, *(others or [])])
    return RuleWarning(
        id=hashlib.sha256(text.encode()).hexdigest()[:16], kind=kind, point_id=point_id, title=title,
        what=one_line(what)[:300], why=why[:300], quote=quote, others=others or [],
    )
