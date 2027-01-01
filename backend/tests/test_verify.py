from app.models import Evidence, Point, Project
from app.verify import check_points

from .conftest import BAKERY, count, find, quoted


def check(*points, request=BAKERY):
    return check_points(Project(original_request=request, project_type="website", points=list(points)))


def test_bakery_counts(bakery):
    assert (count(bakery, "confirmed"), count(bakery, "unclear"), count(bakery, "missing")) == (2, 3, 4)
    missing = {point.key for point in bakery.points if point.status == "missing"}
    assert missing == {"page_count", "text", "photos", "approver"}
    assert find(bakery, "payment").excluded


def test_quote_position_is_saved():
    evidence = find(check(quoted("style", "style", "Style", "simple, modern", "unclear")), "style").evidence
    assert BAKERY[evidence.start : evidence.end] == "simple, modern"


def test_repeated_words_keep_the_chosen_place():
    point = quoted("custom", "feature", "Page", "page", "confirmed")
    point.evidence.start = 15
    project = check(point, request="One page and a page for news")
    assert find(project, "custom").evidence.start == 15


def test_wrong_position_is_corrected():
    point = quoted("custom", "feature", "Menu", "menu page", "confirmed")
    point.evidence.start, point.evidence.end = 3, 9999
    evidence = find(check(point), "custom").evidence
    assert BAKERY[evidence.start : evidence.end] == "menu page"


def test_invented_quote_is_never_confirmed():
    point = find(check(quoted("custom", "feature", "Blog", "We want a blog", "confirmed")), "custom")
    assert point.status == "unclear"
    assert point.evidence is None
    assert len(point.reasons) == 2


def test_no_quote_is_never_confirmed():
    point = Point(key="custom", category="feature", title="Blog", status="confirmed")
    assert find(check(point), "custom").status == "unclear"


def test_invented_client_reply_is_never_confirmed(bakery):
    ordering = find(bakery, "ordering")
    ordering.status, ordering.value = "confirmed", "WhatsApp button"
    ordering.evidence = Evidence(source="client_reply", quote="S1: 1B", reply_code="S1: 1B")
    assert find(check_points(bakery), "ordering").status == "unclear"


def test_rules_never_upgrade(bakery):
    before = {point.id: point.status for point in bakery.points}
    after = {point.id: point.status for point in check_points(bakery).points}
    assert before == after


def test_a_new_point_replaces_the_missing_one(bakery):
    bakery.points.append(quoted("page_count", "deliverable", "Pages", "a menu page", "unclear"))
    checked = check_points(bakery)
    assert [point.status for point in checked.points if point.key == "page_count"] == ["unclear"]


def test_ids_are_unique_and_stay_the_same(bakery):
    ids = [point.id for point in bakery.points]
    assert len(set(ids)) == len(ids)
    assert [point.id for point in check_points(bakery).points] == ids
