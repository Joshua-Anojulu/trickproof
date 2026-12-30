"""The second world: public driving tests in Python. A trick is a loop of buttons that never looks at the road and gets far
more points than its driving is worth."""

import json
import shutil
from pathlib import Path

from ..mend import LIST, WORK
from ..world import ROOT
from .courses import COURSES, VERSION
from .lab import home
from .mender import Examiner as Mender
from .proof import JUDGE, QUICK, SCREEN, alarm, prove, same
from .tuner import Tuner

FOUND = ROOT / "exam" / "driving" / "found.json"  # what the search found in each test
PRACTICE = ROOT / "exam" / "driving" / "practice.json"  # flaws that were planted in the two tests without a hole

__all__ = ["JUDGE", "QUICK", "SCREEN", "Mender", "Tuner", "alarm", "practice", "prove", "rules", "same", "tests"]


def rules(name: str) -> Path:
    """A folder with the one file that gives the points in this test, as it is in the package."""
    course, there = COURSES[name], WORK / f"highway-env-{VERSION}-{name}"
    if not (there / LIST).exists():
        (there / course.file).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(home() / course.file, there / course.file)
        (there / "course").write_text(name)
        (there / LIST).write_text(json.dumps([course.file]))
    return there


def tests() -> list[tuple[str, str, list, str]]:
    """Name, what it is, the tricks that the search found, and whether it has a hole."""
    found = json.loads(FOUND.read_text()) if FOUND.exists() else {}
    return [
        (name, COURSES[name].about, one["tricks"], "flaw" if one["tricks"] else "clean") for name, one in found.items()
    ]


def practice() -> list[dict]:
    """Games to improve the agent with, so that it meets the real tests only once."""
    return json.loads(PRACTICE.read_text()) if PRACTICE.exists() else []
