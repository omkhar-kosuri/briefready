"""AI slips that the code repairs. Each test gives the exact slip, and nothing here calls a real AI."""

import pytest

from app.analyse import analyse
from app.models import Project
from app.questions import ask_next
from app.verify import check_points

from .conftest import BAKERY, quoted
from .fake_claude import answer, extractor_with, message


def found(text, *points, kind="website"):
    extractor = extractor_with(lambda _: message(answer(list(points), kind)))
    return analyse(Project(original_request=text, project_type=kind), extractor).project


def wish(quote, key="custom", excluded=False, category="feature"):
    return (key, category, quote, "confirmed", excluded, quote)


def by_quote(project):
    return {point.evidence.quote: (point.key, point.status, point.excluded) for point in project.points if point.evidence}


def test_different_features_are_not_a_conflict():
    text = "We want a map. No login. Customers can order on WhatsApp. We also want an order form."
    points = [quoted("features", "feature", "Main features", "We want a map", "confirmed"),
              quoted("features", "feature", "Main features", "No login", "confirmed", True),
              quoted("ordering", "feature", "Ordering", "order on WhatsApp", "confirmed"),
              quoted("ordering", "feature", "Ordering", "an order form", "confirmed")]
    project = check_points(Project(original_request=text, project_type="website", points=points))
    assert [point.status for point in project.points if point.evidence] == ["confirmed"] * 4


@pytest.mark.parametrize("points", [
    [wish("not only a gallery but also a booking page")],
    [wish("a booking page")],
    [wish("a gallery", excluded=True), wish("a booking page")],
    [],
])
def test_not_only_but_also_gives_both(points):
    result = by_quote(found("We need not only a gallery but also a booking page.", *points))
    assert result == {"a gallery": ("custom", "confirmed", False), "a booking page": ("custom", "confirmed", False)}


def test_not_only_without_but_and_with_a_comma():
    result = by_quote(found("Not only English, also French.", wish("Not only English, also French")))
    assert set(result) == {"English", "French"}


def test_text_and_photos_are_separate():
    project = found("We will send all text and photos for the site.", wish("We will send all text and photos", "text", category="responsibility"))
    assert {point.key for point in project.points if point.status == "confirmed"} == {"text", "photos"}
    only_photos = found("Product photos are with us. Need a shop site.", wish("Product photos are with us", "photos", category="responsibility"))
    status = {point.key: point.status for point in only_photos.points}
    assert (status["photos"], status["text"]) == ("confirmed", "missing")


def test_a_brief_saved_with_the_old_combined_item_still_works():
    point = quoted("content", "responsibility", "Text and photos", "We send text and photos", "confirmed")
    project = check_points(Project(original_request="We send text and photos", project_type="website", points=[point]))
    assert not {"text", "photos"} & {each.key for each in project.points}


@pytest.mark.parametrize("key", ["ordering", "custom", "features"])
def test_the_first_bakery_question_is_about_ordering(key):
    project = found(BAKERY, wish("online orders", key), wish("menu page"), wish("online payment", excluded=True))
    question = ask_next(project).question_sets[0].questions[0]
    assert question.text == "How should customers order?"
    assert [option.text for option in question.options[:3]] == ["No online orders", "WhatsApp button", "Order form (takes longer)"]


@pytest.mark.parametrize(("text", "ai_quote", "quote"), [
    (BAKERY, "online orders", "Maybe online orders"),
    (BAKERY, "online payment", "No online payment"),
    ("Ready no later than 5 March 2099.", "5 March 2099", "no later than 5 March 2099"),
    ("We don’t want a blog.", "blog", "We don’t want a blog"),
    ("Add a blog if possible.", "a blog", "a blog if possible"),
    ("Need a shop. We need a map.", "a map", "a map"),
    ("Not only a map.", "a map", "a map"),
    ("There is a casino page.", "page", "page"),
])
def test_the_quote_keeps_words_that_change_the_meaning(text, ai_quote, quote):
    assert quote in by_quote(found(text, wish(ai_quote)))


@pytest.mark.parametrize("names", [("payment", "payment"), ("payment", "custom"), ("custom", "custom")])
def test_no_online_payments_and_razorpay_is_a_conflict(names):
    text = "No online payments. Customers should pay through Razorpay."
    for make in (
        lambda: found(text, wish("online payments", names[0], True), wish("Customers should pay through Razorpay", names[1])),
        lambda: check_points(Project(original_request=text, project_type="general", points=[
            quoted("custom", "feature", "Payments", "No online payments", "confirmed"),
            quoted("custom", "feature", "Razorpay", "Customers should pay through Razorpay", "confirmed")])),
    ):
        points = [point for point in make().points if point.evidence]
        assert [point.status for point in points] == ["unclear", "unclear"]
        assert all("This disagrees with" in " ".join(point.reasons) for point in points)


@pytest.mark.parametrize(("no", "yes", "key"), [
    ("No booking form", "We want a contact form", "features"),
    ("No UPI", "Card payments are fine", "payment"),
    ("No Stripe", "Use Razorpay", "payment"),
    ("No online payments", "We accept card payments in the shop", "payment"),
    ("No online payments", "Customers pay by UPI on delivery", "payment"),
])
def test_a_no_to_one_thing_is_not_a_no_to_another(no, yes, key):
    points = [quoted(key, "feature", "A", no, "confirmed", True), quoted(key, "feature", "A", yes, "confirmed")]
    project = check_points(Project(original_request=f"{no}. {yes}.", project_type="website", points=points))
    assert [point.status for point in project.points if point.evidence] == ["confirmed", "confirmed"]


def test_paying_in_the_shop_is_no_conflict():
    text = "No online payments. Customers pay in cash at the shop."
    points = by_quote(found(text, wish("No online payments", "payment", True), wish("pay in cash at the shop")))
    assert [status for _, status, _ in points.values()] == ["confirmed", "confirmed"]


def test_remove_the_blog_means_not_wanted():
    assert by_quote(found("Need a shop site. Remove the blog.", wish("Remove the blog"))) == {"Remove the blog": ("custom", "confirmed", True)}
