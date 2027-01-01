"""Hands a task to the locked room and gets the results back. What a player answers never depends on the points, so one
answer is enough for any number of versions of them."""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
import sys
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from .. import room
from ..mend import LIST, WORK, made
from ..world import LabError

ACT = Path(__file__).with_name("act.py")
POINTS = "points.py"  # the only file of a task that a mend may change
OPEN = range(1, 200)  # the questions on which the mender may watch and try
CLOSED = range(1000, 1400)  # those that the proof asks twice


@dataclass(frozen=True)
class Job:
    """One player and the questions he gets: the same seed is the same question."""

    player: dict
    seeds: tuple[int, ...]


def same(steps: list[dict]) -> dict:
    """Somebody who gives this answer to everything."""
    return {"same": steps[0]["say"]}


def rules(folder: Path) -> Path:
    """A copy of somebody's task, so that nothing ever changes the task itself."""
    folder = Path(folder).resolve()
    for name in ("task.py", POINTS):
        if not (folder / name).is_file():
            raise LabError(f"{folder} isn't a task: {name} is missing. What a task needs stands in docs/your-own.md")
    files = sorted(p for p in folder.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    key = hashlib.sha1()
    for file in files:
        key.update(str(file.relative_to(folder)).encode() + b"\0" + file.read_bytes() + b"\0")

    def fill(there: Path) -> None:
        for file in files:
            new = there / file.relative_to(folder)
            new.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, new)
        (there / LIST).write_text(json.dumps([POINTS]))

    return made(WORK / f"task-{folder.name}-{key.hexdigest()[:12]}", fill)


def ask(
    task: Path, versions: list[Path], jobs: list[Job] = (), *, seconds: float = 1800, order: int = 1, **more
) -> dict:
    """For each job a list of answers with their points, one for every version. With `search`, also the best answers that it
    found for the first version. `order`: in which order Python goes through a set. It is another one in every program, so
    here it is given, or two runs of the same command could come out differently."""
    what = {"task": str(task), "versions": [str(v) for v in versions], **more}
    what["jobs"] = [{"player": j.player, "seeds": list(j.seeds)} for j in jobs]
    try:
        call = (sys.executable, "-s", "-P", "-B", str(ACT))
        done = room.run(*call, given=json.dumps(what), seconds=seconds, PYTHONHASHSEED=str(order))
    except subprocess.TimeoutExpired as late:
        raise LabError(f"the answers took longer than {seconds:.0f} seconds") from late
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the task did not start").strip()[-1500:])
    answer = json.loads(done.stdout)
    if "failed" in answer:
        raise LabError(answer["failed"])
    return answer


@cache
def facts(task: Path) -> tuple[str, tuple[str, ...]]:
    """What the task is about, and who answers it honestly. The first of them does the whole job."""
    told = ask(task, [task])
    return told["about"], tuple(told["players"])
