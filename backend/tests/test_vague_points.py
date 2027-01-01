import pytest

from app.models import Evidence, Point, Project
from app.verify import check_points


@pytest.mark.parametrize(
    ("key", "category", "quote", "status"),
    [
        # The first three are what real AI called Confirmed on the live site on 2027-01-01.
        ("custom", "other", "Please start ASAP", "unclear"),
        ("music", "constraint", "Use trending music", "unclear"),
        ("custom", "constraint", "fast loading very important", "unclear"),
        ("custom", "constraint", "must work on phones", "confirmed"),
        ("custom", "deliverable", "a modern poster", "confirmed"),
        ("photos", "responsibility", "Priya will send good photos", "confirmed"),
    ],
)
def test_a_vague_wish_is_never_confirmed(key, category, quote, status):
    point = Point(key=key, category=category, title="A wish", status="confirmed", evidence=Evidence(source="request", quote=quote))
    project = check_points(Project(original_request=f"Hello there. {quote}.", project_type="video", points=[point]))
    assert next(each for each in project.points if each.evidence).status == status
