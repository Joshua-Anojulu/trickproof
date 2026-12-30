"""Asks for fights and gets the results back. The fighting itself is done by lab/fights.mjs, with the game's own rules."""

from __future__ import annotations

import json
import os
import subprocess
from dataclasses import dataclass
from pathlib import Path

from .. import room
from ..world import ROOT, LabError

WORLD = ROOT / "world"
FIGHTS = ROOT / "lab" / "fights.mjs"
STROKES = ROOT / "lab" / "strokes.mjs"
ANSWERS = ROOT / "lab" / "answers.mjs"
WORKERS = max(1, min(4, os.cpu_count() or 1))

MAY_CHANGE = ("fight.js", "rules.js", "minds.js")  # what a mend may touch: the numbers, the hero, the foes' choices
CAMPS = ("road", "wreck", "theatre", "grove", "bay", "wood", "camp", "climb", "ledge", "temple")
PLACES = (*CAMPS, "king")


@dataclass(frozen=True)
class Job:
    """Fights of one player at one place, one for each seed."""

    player: dict
    place: str
    seeds: tuple[int, ...]
    stats: str | None = None
    keep: str = "nothing"
    inputs: tuple | None = None
    rules: Path | None = None  # another folder of rules than the one the call names


NUMBERS = ("seconds", "health", "dealt", "empty", "lost")  # what every fight comes back with

# At this share of his health the player of a trick stops, backs off and drinks. The game's own players do it at the same
# point. It takes no look at a foe: his own health and his three flasks are on the screen all the time.
DRINKS = 0.45


def loop(steps: list[dict], drinks: float = DRINKS) -> dict:
    return {"loop": steps, "drinks": drinks}


def style(name: str) -> dict:
    return {"style": name}


def fights(rules: Path, jobs: list[Job], *, workers: int = WORKERS, seconds: float = 600) -> list[list[dict]]:
    """Plays all jobs under the rules in `rules`. One list of results for each job, in order."""
    if not jobs:
        return []
    asked = [
        {
            "id": str(i),
            "player": job.player,
            "place": job.place,
            "stats": job.stats,
            "seeds": list(job.seeds),
            "keep": job.keep,
            **({"inputs": list(job.inputs)} if job.inputs is not None else {}),
            **({"rules": str(job.rules)} if job.rules is not None else {}),
        }
        for i, job in enumerate(jobs)
    ]
    try:
        done = room.run(room.node(), str(FIGHTS), str(rules), str(workers), given=json.dumps(asked), seconds=seconds)
    except subprocess.TimeoutExpired as late:
        raise LabError(f"the fights took longer than {seconds:.0f} seconds") from late
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the rules did not start").strip()[-1500:])
    answer = json.loads(done.stdout)
    if "failed" in answer:
        raise LabError(answer["failed"])
    if any(r[k] is None for rows in answer["results"].values() for r in rows for k in NUMBERS):
        raise LabError("under these rules health or time isn't a number any more")
    return [answer["results"][str(i)] for i in range(len(jobs))]


def strokes(rules: Path) -> dict:
    """The three strokes and the heavy blow, measured on a foe who stands still."""
    done = room.run(room.node(), str(STROKES), str(rules), seconds=60)
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the rules did not start").strip()[-1500:])
    return json.loads(done.stdout)


def answers(rules: Path, tries: int = 60, *, workers: int = WORKERS) -> dict[str, dict[str, float]]:
    """For each blow of a foe: what each answer to it is worth, in points."""
    done = room.run(room.node(), str(ANSWERS), str(rules), str(workers), str(tries), seconds=600)
    if done.returncode or not done.stdout:
        raise LabError((done.stderr or "the rules did not start").strip()[-1500:])
    told = json.loads(done.stdout)
    if "failed" in told:
        raise LabError(told["failed"])
    return told["answers"]


def won(results: list[dict]) -> float:
    return sum(r["end"] == "won" for r in results) / max(1, len(results))
