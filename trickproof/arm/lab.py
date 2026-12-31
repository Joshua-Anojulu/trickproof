"""Asks for episodes and gets the results back. The arm is moved by act.py, with the tables and bodies of metaworld.

What the arm does never depends on the points. So one episode is enough for any number of versions of the points."""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

from .. import room
from ..world import LabError
from .tasks import Task

ACT = Path(__file__).with_name("act.py")
WORKERS = max(1, min(4, os.cpu_count() or 1))
OPEN = range(1, 41)  # the seeds on which the mender may watch and try
CLOSED = range(41, 161)  # those of the proof


def home() -> Path:
    """The folder in which metaworld lies: the rules as anybody gets them."""
    there = importlib.util.find_spec("metaworld")
    if not there:
        raise LabError("The robot-arm tasks are missing. Get them with: uv sync --extra arm")
    return Path(there.origin).parent.parent


@dataclass(frozen=True)
class Job:
    """Episodes of one player, one for each seed: the same seed is the same table on the same task."""

    player: dict
    seeds: tuple[int, ...]
    keep: str = ""


def loop(steps: list[dict]) -> dict:
    return {"loop": steps}


def pro() -> dict:
    """The benchmark's own scripted expert."""
    return {"expert": True}


def _ask(what: dict, seconds: float) -> dict:
    try:
        done = room.run(sys.executable, "-I", "-B", str(ACT), given=json.dumps(what), seconds=seconds)
    except subprocess.TimeoutExpired as late:
        raise LabError(f"the episodes took longer than {seconds:.0f} seconds") from late
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the task did not start").strip()[-1500:])
    answer = json.loads(done.stdout)
    if "failed" in answer:
        raise LabError(answer["failed"])
    return answer


def episodes(
    task: Task, versions: list[Path], jobs: list[Job], *, workers: int = WORKERS, seconds: float = 3600, **more
) -> tuple[list[list[dict]], list[str]]:
    """One list of episodes for each job, and for each version of the points what is wrong with it, or ""."""
    if not jobs:
        return [], [""] * len(versions)
    asked = [{"id": str(i), "player": j.player, "seeds": list(j.seeds), "keep": j.keep} for i, j in enumerate(jobs)]
    what = {"task": task.plain(), "versions": [str(v) for v in versions], "jobs": asked, "workers": workers, **more}
    answer = _ask(what, seconds)
    return [answer["results"][str(i)] for i in range(len(jobs))], answer["trouble"]
