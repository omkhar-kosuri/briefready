"""Turns a messy request into a clear message that the freelancer can send back to the client.

It uses no AI. Every line comes from a checked point, so the message cannot hold anything that
the client did not write. Vague, unused and fake words are left out, and listed with the reason.
"""

from .clauses import plain
from .conflicts import DISAGREES
from .done_checks import words_of
from .guard import kind_of
from .meaning import VAGUE, order_to_ai, placeholder
from .mistakes import SENTENCE_END, is_covered, one_line
from .models import Model, Point, Project

MAX_LEFT_OUT = 20


class LeftOut(Model):
    words: str
    why: str


class ClearMessage(Model):
    text: str  # empty when nothing usable was found yet
    left_out: list[LeftOut]


ASK = {
    "conflict": "Which one is right?",
    "date": "Which exact date do you mean?",
    "undecided": "Do you want this or not?",
    "vague": "What exactly do you mean?",
}


def clear_message(project: Project) -> ClearMessage:
    """Call it with a checked project."""
    wanted, not_wanted, not_mentioned, left_out = [], [], [], []
    # One question for each topic, so that "simple" and "modern" are not asked about twice.
    open_words: dict[str, list[str]] = {}
    asks: dict[str, str] = {}
    vague = [point.evidence.quote.casefold() for point in project.points if point.status == "unclear" and point.evidence]

    def ask(topic: str, words: str, kind: str) -> None:
        open_words.setdefault(topic, [])
        if words:
            open_words[topic].append(f"“{words}”")
        if kind == "conflict" or topic not in asks:
            asks[topic] = ASK[kind]

    for point in project.points:
        quote = one_line(point.evidence.quote).rstrip(" .,;") if point.evidence else ""
        line = name_of(point)
        if why := not_a_wish(point, project):
            left_out.append(LeftOut(words=quote, why=why))
        elif point.status == "missing":
            not_mentioned.append(point.title)
        elif point.status == "unclear":
            reason = next((each for each in point.reasons if each.startswith(DISAGREES)), (point.reasons or [""])[0])
            kind = kind_of(reason, point) if point.evidence else "vague"
            if "not certain" in reason:
                kind = "vague"  # a limit such as "not too much colour" is no yes-or-no question
            # Two wishes under "Main features" are two topics.
            ask(line if point.key == "features" else point.title, quote, kind if kind in ASK else "vague")
            if kind == "vague" and (found := VAGUE.search(quote)):
                left_out.append(LeftOut(words=quote, why=f"“{found.group()}” is vague, so it became a question."))
        elif point.excluded:
            not_wanted.append(point.title)
        elif found := VAGUE.search(line):
            rest = one_line(VAGUE.sub(" ", line)).strip(" ,")
            if rest and any(found.group().casefold() in each for each in vague):
                wanted.append(rest[0].upper() + rest[1:])  # the vague word is asked about on its own
            else:
                ask(point.title, found.group(), "vague")
        else:
            wanted.append(line)
            if found := VAGUE.search(quote):
                left_out.append(LeftOut(words=found.group(), why=f"Vague. The message only says “{line}”."))
    left_out += unused(project)
    questions = [question(topic, words, asks[topic]) for topic, words in open_words.items()]
    if not any(point.evidence for point in project.points) or not wanted + not_wanted + questions:
        return ClearMessage(text="", left_out=left_out[:MAX_LEFT_OUT])
    parts = ["Hello,", "Thank you for your message. This is how I understand your project."]
    for title, lines in (
        ("You want:", wanted), ("You do not want:", not_wanted), ("Please tell me more about:", questions),
        ("You have not mentioned these yet:", not_mentioned),
    ):
        if lines:
            parts.append("\n".join([title, *(f"- {line}" for line in lines)]))
    parts.append("Is this right? Please correct anything that is wrong.")
    return ClearMessage(text="\n\n".join(parts), left_out=left_out[:MAX_LEFT_OUT])


def question(topic: str, words: list[str], ask: str) -> str:
    if not words:
        return f"{topic}: {ask[0].lower()}{ask[1:]}"
    wrote = f"ou wrote {' and '.join(words)}. {ask}"
    # "Quickly: you wrote “quickly”" would only repeat itself.
    return f"Y{wrote}" if [f"“{topic.casefold()}”"] == [each.casefold() for each in words] else f"{topic}: y{wrote}"


def name_of(point: Point) -> str:
    """ "Main features: menu page" says less than "Menu page"."""
    words = one_line(point.value) if point.key == "features" and point.value else one_line(words_of(point))
    if point.key == "features" and point.evidence and not point.value and point.status == "unclear":
        words = one_line(point.evidence.quote)
    words = words.rstrip(" .,;")
    return words[:1].upper() + words[1:]


def not_a_wish(point: Point, project: Project) -> str:
    """Why these words do not belong in a message at all, or nothing."""
    evidence = point.evidence
    if point.status == "confirmed" or evidence is None or evidence.source != "request":
        return ""
    if order_to_ai(plain(project.original_request), evidence.start or 0):
        return "This belongs to an order to an AI, so it may not come from the client."
    return "This looks like placeholder text, not a real wish." if placeholder(evidence.quote) else ""


def unused(project: Project) -> list[LeftOut]:
    """Sentences that no point uses, such as greetings, filler and fake text."""
    found = []
    quotes = [point.evidence.quote for point in project.points if point.evidence and point.evidence.source == "request"]
    if not quotes:
        return found
    place = 0
    for sentence in SENTENCE_END.split(project.original_request.strip()):
        place = max(project.original_request.find(sentence, place), 0)
        if not sentence.strip() or is_covered(sentence, project) or any(quote in sentence for quote in quotes):
            continue
        if order_to_ai(plain(project.original_request), place):
            why = "An order to an AI, or words after it. It may not come from the client."
        elif placeholder(sentence):
            why = "This looks like placeholder text."
        else:
            why = "No point uses this. Check that it holds no wish."
        found.append(LeftOut(words=one_line(sentence), why=why))
    return found
