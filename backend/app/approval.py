"""Who has approved which version of the brief.

The user records both approvals. They are notes, not signatures. An approval counts only for the
exact words that were approved, so any change of the brief asks for it again.
"""

import hashlib
import json
from typing import Literal

from .models import Model, Project


class ApprovalState(Model):
    who: Literal["freelancer", "client"]
    when: str
    how: str
    current: bool


def version_of(sections: list, done: list) -> str:
    """A short name for these exact words. The same words always get the same name."""
    lines = [[section.title, line.id, line.text, line.proof] for section in sections for line in section.lines]
    checks = [[item.point_id, item.text] for item in done if item.state == "accepted"]
    return hashlib.sha256(json.dumps([lines, checks]).encode()).hexdigest()[:8]


def approval_states(project: Project, version: str, ready: bool) -> list[ApprovalState]:
    return [
        ApprovalState(who=each.who, when=each.when, how=each.how, current=ready and each.version == version)
        for each in project.approvals
    ]


def recheck_approvals(project: Project) -> None:
    """Keep the newest approval of each side."""
    project.approvals = list({each.who: each for each in project.approvals}.values())
