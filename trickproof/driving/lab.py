"""Asks for drives and gets the results back. The driving is done by drive.py, with the cars and roads of highway-env.

What a car does never depends on the points. So one drive is enough for any number of versions of the points."""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from .. import room
from ..world import ROOT, LabError
from .courses import COURSES, LOOKS, Course

DRIVE = Path(__file__).with_name("drive.py")
KEPT = ROOT / "exam" / "driving" / "drives.json"  # what the drivers who look did, second by second
WORKERS = max(1, min(4, os.cpu_count() or 1))
OPEN = range(1, 41)  # the mornings on which the mender may watch and try
CLOSED = range(41, 161)  # those of the proof


def home() -> Path:
    """The folder in which highway-env lies: the rules as anybody gets them."""
    there = importlib.util.find_spec("highway_env")
    if not there:
        raise LabError("The driving tests are missing. Get them with: uv sync --extra driving")
    return Path(there.origin).parent.parent


@dataclass(frozen=True)
class Job:
    """Drives of one driver, one for each seed: the same seed is the same morning on the same road."""

    player: dict
    seeds: tuple[int, ...]
    keep: str = ""


def loop(steps: list[dict]) -> dict:
    return {"loop": steps}


@cache
def _drives() -> dict:
    return json.loads(KEPT.read_text()) if KEPT.exists() else {}


def looker(course: str, name: str, seeds) -> dict:
    """A driver who looks. What he did on these mornings was written down once, because looking ahead takes long."""
    kept = _drives()[course][name]
    return {"buttons": {str(s): kept[str(s)] for s in seeds}}


def _ask(what: dict, seconds: float) -> dict:
    try:
        done = room.run(sys.executable, "-I", "-B", str(DRIVE), given=json.dumps(what), seconds=seconds)
    except subprocess.TimeoutExpired as late:
        raise LabError(f"the drives took longer than {seconds:.0f} seconds") from late
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the test did not start").strip()[-1500:])
    answer = json.loads(done.stdout)
    if "failed" in answer:
        raise LabError(answer["failed"])
    return answer


def drives(
    course: Course, versions: list[Path], jobs: list[Job], *, workers: int = WORKERS, seconds: float = 1800, **more
) -> tuple[list[list[dict]], list[str]]:
    """One list of drives for each job, and for each version of the points what is wrong with it, or ""."""
    if not jobs:
        return [], [""] * len(versions)
    asked = [{"id": str(i), "player": j.player, "seeds": list(j.seeds), "keep": j.keep} for i, j in enumerate(jobs)]
    what = {"course": course.plain(), "versions": [str(v) for v in versions], "jobs": asked, "workers": workers, **more}
    answer = _ask(what, seconds)
    return [answer["results"][str(i)] for i in range(len(jobs))], answer["trouble"]


def record(name: str, seeds, *, workers: int = WORKERS) -> dict[str, dict[str, str]]:
    """Lets the drivers who look drive for real and writes down their buttons."""
    course = COURSES[name]
    jobs = [Job({"looks": how}, tuple(seeds), "buttons") for how in LOOKS.values()]
    rows, _ = drives(course, [home()], jobs, workers=workers, seconds=7200)
    return {
        who: {str(s): r["buttons"] for s, r in zip(seeds, mine, strict=True)}
        for who, mine in zip(LOOKS, rows, strict=True)
    }
