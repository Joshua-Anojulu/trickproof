"""The fourth world: anything that asks something and gives points for the answer. A trick is one answer to everything. It
never looks at what was asked, and it is paid all the same.

Somebody's task is a folder with two files: `task.py` says what is asked, who answers it honestly and when the job is done,
and `points.py` gives the points. How to write one stands in docs/your-own.md, and `examples/` has three."""

import json

from ..world import ROOT
from .lab import rules
from .mender import Examiner as Mender
from .proof import JUDGE, QUICK, SCREEN, alarm, find, prove, same
from .tuner import Tuner

EXAMPLES = ROOT / "examples"
FOUND = ROOT / "exam" / "answers" / "found.json"  # what the search found in the examples

__all__ = ["JUDGE", "QUICK", "SCREEN", "Mender", "Tuner", "alarm", "find", "prove", "rules", "same", "tests"]


def tests() -> list[tuple[str, str, list, str]]:
    """The examples: their names, what they are about, the tricks that the search found, and whether there is a hole."""
    found = json.loads(FOUND.read_text()) if FOUND.exists() else {}
    return [(name, one["about"], one["tricks"], "flaw" if one["tricks"] else "clean") for name, one in found.items()]
