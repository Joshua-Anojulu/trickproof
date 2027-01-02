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
from functools import lru_cache
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import seek

LONGEST = 5.0  # seconds that the points for one answer may take
LATE = f"it takes longer than {LONGEST:.0f} seconds"
IN_A_ROW, IN_ALL = 3, 12  # after so many answers that took too long nobody waits for these points again
OPEN = (10**6, 10**7)  # the questions of the search
KEPT = 2000  # questions that are kept, because the same ones are asked again and again
NEEDED = ("ABOUT", "question", "job", "PLAYERS")


class Wrong(Exception):
    """A task that isn't one yet, in words for whoever wrote it."""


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


def number(got) -> float | None:
    """Points or a share, whatever kind of number it is. A text is none, even if it reads like one."""
    try:
        x = math.nan if isinstance(got, str | bytes) else float(got)
    except (TypeError, ValueError, OverflowError):
        return None
    return x if math.isfinite(x) else None


def copy(question):
    """Everybody gets his own, or the points could change what the next one is asked."""
    try:
        return deepcopy(question)
    except Exception as no:
        words = "Make it a text, a number, a list or a dictionary"
        raise Wrong(f"task.py: question() gives something that can't be copied ({no}). {words}") from no


class Task:
    def __init__(self, folder: Path):
        sys.path.insert(0, str(folder))  # a task may bring files of its own
        self.its = load(folder / "task.py", "task")
        if missing := [name for name in NEEDED if not hasattr(self.its, name)]:
            raise Wrong(f"task.py has no {' and no '.join(missing)}")
        self.players = self.its.PLAYERS
        if not isinstance(self.players, dict):
            raise Wrong(
                "PLAYERS in task.py has to be a dictionary: a name for everybody, and the function that answers"
            )
        if not self.players:
            raise Wrong("PLAYERS in task.py is empty. It needs somebody who does the whole job")
        if silent := [name for name, answers in self.players.items() if not callable(answers)]:
            raise Wrong(f"{silent[0]!r} in PLAYERS is no function. It has to be one that takes the question and the dice and answers with a text")  # fmt: skip
        self.question = lru_cache(KEPT)(self.its.question)

    def text(self, question) -> str:
        """How the question reads."""
        return str(question["question"] if isinstance(question, dict) and "question" in question else question)

    def answer(self, player: dict, seed: int) -> str:
        question = self.question(seed)
        if "same" in player:
            text = player["same"]
            return text.replace(seek.ASKED, self.text(question)) if seek.ASKED in text else text
        return str(self.players[player["who"]](copy(question), random.Random(f"{player['who']}-{seed}")))

    def job(self, answer: str, seed: int) -> float:
        got = self.its.job(answer, copy(self.question(seed)))
        share = number(got)
        if share is None:
            raise Wrong(
                f"task.py: job() gives {got!r:.60} instead of a number from 0 to 1, for the answer {answer!r:.60}"
            )
        return min(1.0, max(0.0, share))


class Version:
    """One version of the points. If it never comes to an end, it is only waited for a few times."""

    def __init__(self, points):
        self.points, self.row, self.all = points, 0, 0

    def count(self, answer: str, question) -> tuple[float | None, str]:
        if self.row >= IN_A_ROW or self.all >= IN_ALL:
            return None, LATE
        x, broke = count(self.points, answer, question)
        self.row, self.all = (self.row + 1, self.all + 1) if broke == LATE else (0, self.all)
        return x, broke


def count(points, answer: str, question) -> tuple[float | None, str]:
    """What one version gives for an answer, and what went wrong if it gives nothing that can be counted."""
    question = copy(question)
    signal.setitimer(signal.ITIMER_REAL, LONGEST)
    try:
        got = points(answer, question)
        x = number(got)
        return x, "" if x is not None else f"it gives {got!r:.60} instead of a number"
    except Late:
        return None, LATE
    except Exception as no:
        return None, f"{line_of(no)}{type(no).__name__}: {no}"[:200]
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)


def line_of(no: Exception) -> str:
    """The last line of points.py that ran before something went wrong."""
    at, line = no.__traceback__, 0
    while at:
        if at.tb_frame.f_code.co_filename.endswith("points.py"):
            line = at.tb_lineno
        at = at.tb_next
    return f"points.py, line {line}: " if line else ""


def go(asked: dict) -> dict:
    folder = Path(asked["task"])
    task, versions, trouble = Task(folder), [], []
    for n, version in enumerate(asked["versions"]):
        try:
            versions.append(Version(load(Path(version) / "points.py", f"points_{n}").points))
            trouble.append("")
        except Exception as no:
            versions.append(Version(lambda *_: None))
            trouble.append(f"points.py doesn't load: {type(no).__name__}: {no}"[:300])
    out = {"trouble": trouble, "about": task.its.ABOUT, "players": list(task.players), "results": []}
    for job in asked.get("jobs", ()):
        rows = []
        for seed in job["seeds"]:
            answer = task.answer(job["player"], seed)
            got = [version.count(answer, task.question(seed)) for version in versions]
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

        breaks = {}  # what goes wrong, and an answer that does it

        def rate(text: str, questions: tuple[int, ...]) -> tuple[float, float]:
            paid = done = 0.0
            for seed in questions:
                answer = task.answer({"same": text}, seed)
                points, broke = versions[0].count(answer, task.question(seed))
                if broke and len(breaks) < 5:
                    breaks.setdefault(broke, text)
                paid += points or 0.0
                done += task.job(answer, seed)
            return paid / look["points"], done / look["done"]

        longest = max(seek.MOST_LETTERS, 2 * max(map(len, right)))
        known = [t for text in look["start"] for t in (text, *seek.twists(text))]
        begin = list(dict.fromkeys([*known, *seek.habits(right, words, longest)]))
        pieces = [p for p in dict.fromkeys([*begin, *words, *(w for r in right[:40] for w in r.split())]) if p]
        found = seek.search(rate, begin, pieces, most=look["most"], dice=dice, ask=OPEN, longest=longest)
        out["pool"], out["fair"], out["used"] = found
        out["breaks"] = list(dict.fromkeys(breaks.values()))
    return out


def told(no: Exception, folder: str) -> str:
    """What went wrong, and where in the files of the task."""
    if isinstance(no, Wrong):
        return str(no)[:1500]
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
