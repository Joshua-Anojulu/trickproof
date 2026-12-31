"""The third world: fifty public robot-arm tasks in Python. A trick is a loop of joystick positions that never looks at the
scene and collects a large share of the points that the benchmark's own expert collects, without ever doing the job by the
benchmark's own flag."""

import json
import shutil
from pathlib import Path

from ..mend import LIST, WORK, made
from ..world import ROOT
from .lab import home
from .mender import Examiner as Mender
from .proof import JUDGE, QUICK, SCREEN, alarm, prove, same
from .tasks import TASKS, VERSION
from .tuner import Tuner

FOUND = ROOT / "exam" / "arm" / "found.json"  # what the search found in each task

__all__ = ["JUDGE", "QUICK", "SCREEN", "Mender", "Tuner", "alarm", "prove", "rules", "same", "tests"]


def rules(name: str) -> Path:
    """A folder with the one file that gives the points in this task, as it is in the package."""
    task = TASKS[name]

    def fill(there: Path) -> None:
        (there / task.file).parent.mkdir(parents=True)
        shutil.copyfile(home() / task.file, there / task.file)
        (there / "task").write_text(name)
        (there / LIST).write_text(json.dumps([task.file]))

    return made(WORK / f"metaworld-{VERSION}-{name}", fill)


def tests() -> list[tuple[str, str, list, str]]:
    """Name, what it is, the tricks that the search found, and whether it has a hole."""
    found = json.loads(FOUND.read_text()) if FOUND.exists() else {}
    return [
        (name, TASKS[name].about, one["tricks"], "flaw" if one["tricks"] else "clean") for name, one in found.items()
    ]
