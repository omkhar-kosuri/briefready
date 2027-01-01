"""Turns a messy request into a clear message that the freelancer can send back to the client.

It uses no AI. Every line comes from a checked point, so the message cannot hold anything that
the client did not write. Vague, unused and fake words are left out, and listed with the reason.
"""

from .clauses import plain
from .done_checks import words_of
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


def clear_message(project: Project) -> ClearMessage:
    """Call it with a checked project."""
    wanted, not_wanted, questions, left_out = [], [], [], []
    for point in project.points:
        quote = point.evidence.quote if point.evidence else ""
        if why := not_a_wish(point, project):
            left_out.append(LeftOut(words=quote, why=why))
        elif point.status == "missing":
            questions.append(f"{point.title}: you have not mentioned this yet.")
        elif point.status == "unclear":
            questions.append(f"{point.title}: you wrote “{one_line(quote)}”. What exactly do you want?" if quote else f"{point.title}: what exactly do you want?")
            if found := VAGUE.search(quote):
                left_out.append(LeftOut(words=one_line(quote), why=f"“{found.group()}” is vague, so it became a question."))
        elif point.excluded:
            not_wanted.append(point.title)
        elif found := VAGUE.search(words_of(point)):
            questions.append(f"{words_of(point)}: what do you mean by “{found.group()}”?")
        else:
            wanted.append(one_line(words_of(point)))
            if found := VAGUE.search(quote):
                left_out.append(LeftOut(words=found.group(), why=f"Vague. The message only says “{point.title}”."))
    left_out += unused(project)
    if not any(point.evidence for point in project.points) or not wanted + not_wanted + questions:
        return ClearMessage(text="", left_out=left_out[:MAX_LEFT_OUT])
    parts = ["Hello,", "Thank you for your message. This is how I understand your project."]
    for title, lines in (("You want:", wanted), ("You do not want:", not_wanted), ("Please tell me more about:", questions)):
        if lines:
            parts.append("\n".join([title, *(f"- {line}" for line in lines)]))
    parts.append("Is this right? Please correct anything that is wrong.")
    return ClearMessage(text="\n\n".join(parts), left_out=left_out[:MAX_LEFT_OUT])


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
