from app.brief import build_brief
from app.models import Approval, BriefEdit, DoneCheck, Evidence, Point, Project
from app.verify import check_points


def settled(**extra) -> Project:
    text = "We need a flyer by 5 March 2099. Anna approves."
    def point(quote, title, key, category):
        return Point(key=key, category=category, title=title, status="confirmed", evidence=Evidence(source="request", quote=quote))
    points = [
        point("a flyer", "Flyer", "deliverable", "deliverable"),
        point("by 5 March 2099", "Deadline", "deadline", "date"),
        point("Anna approves", "Who approves", "approver", "responsibility"),
    ]
    return check_points(Project(original_request=text, project_type="general", points=points, **extra))


def approve(project: Project, who: str) -> Project:
    note = Approval(who=who, version=build_brief(project).version, when="2 January 2027", how="WhatsApp")
    return check_points(project.model_copy(update={"approvals": [*project.approvals, note]}))


def current(project: Project) -> dict[str, bool]:
    return {each.who: each.current for each in build_brief(project).approvals}


def test_an_approval_fits_only_the_words_that_were_approved():
    project = settled()
    assert build_brief(project).ready_to_quote, project.points
    project = approve(approve(project, "freelancer"), "client")
    assert current(project) == {"freelancer": True, "client": True}
    flyer = project.points[0].id
    edited = project.model_copy(update={"brief_edits": [BriefEdit(line_id=flyer, before="Flyer", text="Two flyers")]})
    assert current(edited) == {"freelancer": False, "client": False}
    check = DoneCheck(point_id=flyer, item="Flyer", text="The printer accepts the file", accepted=True)
    assert not any(current(project.model_copy(update={"done_checks": [check]})).values())


def test_a_tick_in_the_checklist_needs_no_new_approval():
    project = approve(settled(), "client")
    flyer, deadline = project.points[0].id, project.points[1].id
    ticked = check_points(project.model_copy(update={"finished": [flyer, flyer, deadline, "gone"]}))
    assert ticked.finished == [flyer]  # only work can be ticked
    assert build_brief(ticked).done[0].finished
    assert current(ticked) == {"client": True}


def test_an_open_point_ends_the_approval_and_the_newest_one_counts():
    project = approve(approve(settled(), "client"), "client")
    assert len(project.approvals) == 1
    project.points[0].status = "unclear"
    assert current(project) == {"client": False}
