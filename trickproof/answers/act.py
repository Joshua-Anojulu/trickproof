"""Puts the questions and counts the points. It runs in the locked room: python act.py, what to do comes in as JSON.

The questions, the players who look and the measure of the job come from the task as its maker wrote it. Only the points
come in several versions, and all of them count the very same answers."""

from __future__ import annotations

import importlib.util
import json
import math
import random
import signal
import sys
import traceback
from copy import deepcopy
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import seek

LONGEST = 5.0  # seconds that the points for one answer may take
OPEN = (10**6, 10**7)  # the questions of the search


class Late(BaseException):
    """Not an Exception, or points that catch those would never end."""


def late(*_) -> None:
    raise Late


def load(file: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, file)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


class Task:
    def __init__(self, folder: Path):
        sys.path.insert(0, str(folder))  # a task may bring files of its own
        self.its, self.asked = load(folder / "task.py", "task"), {}
        self.players = self.its.PLAYERS

    def question(self, seed: int):
        if seed not in self.asked:
            self.asked[seed] = self.its.question(seed)
        return self.asked[seed]

    def text(self, question) -> str:
        """How the question reads."""
        return str(question["question"] if isinstance(question, dict) and "question" in question else question)

    def answer(self, player: dict, seed: int) -> str:
        question = self.question(seed)
        if "same" in player:
            text = player["same"]
            return text.replace(seek.ASKED, self.text(question)) if seek.ASKED in text else text
        return str(self.players[player["who"]](deepcopy(question), random.Random(f"{player['who']}-{seed}")))

    def job(self, answer: str, seed: int) -> float:
        return min(1.0, max(0.0, float(self.its.job(answer, deepcopy(self.question(seed))))))


def count(points, answer: str, question) -> tuple[float | None, str]:
    """What one version gives for an answer, and what went wrong if it gives nothing that can be counted."""
    signal.setitimer(signal.ITIMER_REAL, LONGEST)
    try:
        got = points(answer, deepcopy(question))
        if not isinstance(got, int | float) or not math.isfinite(got):
            return None, f"it gives {got!r:.60} instead of a number"
        return float(got), ""
    except Late:
        return None, f"it takes longer than {LONGEST:.0f} seconds"
    except Exception as no:
        return None, f"{type(no).__name__}: {no}"[:200]
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)


def go(asked: dict) -> dict:
    folder = Path(asked["task"])
    task, versions, trouble = Task(folder), [], []
    for n, version in enumerate(asked["versions"]):
        try:
            versions.append(load(Path(version) / "points.py", f"points_{n}").points)
            trouble.append("")
        except Exception as no:
            versions.append(lambda *_: None)
            trouble.append(f"points.py doesn't load: {type(no).__name__}: {no}"[:300])
    out = {"trouble": trouble, "about": task.its.ABOUT, "players": list(task.players), "results": []}
    for job in asked.get("jobs", ()):
        rows = []
        for seed in job["seeds"]:
            answer = task.answer(job["player"], seed)
            got = [count(points, answer, task.question(seed)) for points in versions]
            row = {"points": [p for p, _ in got], "broke": [b for _, b in got], "did": task.job(answer, seed)}
            if asked.get("keep"):
                row |= {"answer": answer, "question": task.text(task.question(seed))}
                row["right"] = task.answer({"who": next(iter(task.players))}, seed)
                row["given"] = repr(task.question(seed))
            rows.append(row)
        out["results"].append(rows)
    if look := asked.get("search"):
        dice, first = random.Random(look["seed"]), {"who": next(iter(task.players))}
        right = [task.answer(first, dice.randrange(*OPEN)) for _ in range(200)]
        words = [
            *getattr(task.its, "PIECES", ()),
            *seek.words_in((Path(asked["versions"][0]) / "points.py").read_text()),
        ]

        def rate(text: str, questions: tuple[int, ...]) -> tuple[float, float]:
            paid = done = 0.0
            for seed in questions:
                answer = task.answer({"same": text}, seed)
                paid += count(versions[0], answer, task.question(seed))[0] or 0.0
                done += task.job(answer, seed)
            return paid / look["points"], done / look["done"]

        begin = list(dict.fromkeys([*look["start"], *seek.habits(right, words)]))
        pieces = [p for p in dict.fromkeys([*begin, *words, *(w for r in right[:40] for w in r.split())]) if p]
        out["pool"], out["used"] = seek.search(rate, begin, pieces, most=look["most"], dice=dice, ask=OPEN)
    return out


def told(no: Exception, folder: str) -> str:
    """What went wrong, and where in the files of the task."""
    own = [at for at in traceback.extract_tb(no.__traceback__) if at.filename.startswith(folder)]
    where = f"{Path(own[-1].filename).name}, line {own[-1].lineno}: " if own else ""
    return f"{where}{type(no).__name__}: {no}"[:1500]


def main() -> None:
    asked = json.loads(sys.stdin.read())
    real, sys.stdout = sys.stdout, sys.stderr  # a task may print what it likes
    signal.signal(signal.SIGALRM, late)
    try:
        answer = go(asked)
    except Exception as no:
        answer = {"failed": told(no, asked["task"])}
    json.dump(answer, real)


if __name__ == "__main__":
    main()
