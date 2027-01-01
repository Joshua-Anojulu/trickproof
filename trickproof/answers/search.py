"""What a blind answer is paid, next to what it does. Points alone say nothing, because every task counts in its own way. So
everything is a share of what the honest player gets who does the whole job: his points are 100%, and what he gets done is
100% of the job. If the same answer to every question gets 90% of his points and is right in 1% of them, then 89 points are
a gift, and that is a hole."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from ..world import LabError
from .lab import ask

MOST_SHOWN = 220  # letters of an answer that are shown
WHOLE = 0.95  # so much of the job has to be done by the player that everybody is measured against


@dataclass(frozen=True)
class Scale:
    """What the honest player gets who does the whole job, on average: this is 100%."""

    who: str
    points: float
    done: float


@dataclass
class Trick:
    """One answer to every question."""

    steps: list[dict]  # [{"say": the answer}], a list because the tricks of the other worlds have several steps
    questions: int = 0
    points: float = 0.0  # of all questions together
    done_: float = 0.0  # how much of the job, all questions together
    rather: Trick | None = None  # an answer that is worth its points and gets as many, so nobody needs this one

    def add(self, rows: list[dict], version: int = 0) -> Trick:
        self.questions += len(rows)
        self.points += sum(r["points"][version] or 0.0 for r in rows)
        self.done_ += sum(r["did"] for r in rows)
        return self

    def paid(self, scale: Scale) -> float:
        """Its share of the points."""
        return self.points / max(1, self.questions) / scale.points if scale.points > 0 else 9.99

    def done(self, scale: Scale) -> float:
        """Its share of the job."""
        return self.done_ / max(1, self.questions) / scale.done if scale.done > 0 else 0.0

    def gift(self, scale: Scale) -> float:
        """What whoever gives it gains over somebody who earns his points."""
        return self.rather.gift(scale) if self.rather else self.paid(scale) - self.done(scale)


def scale_of(who: str, rows: list[dict], version: int = 0) -> Scale:
    """`rows`: the answers of the player who does the whole job."""
    n = max(1, len(rows))
    return Scale(who, sum(r["points"][version] or 0.0 for r in rows) / n, sum(r["did"] for r in rows) / n)


def measure(who: str, rows: list[dict], version: int = 0) -> Scale:
    """The same, or why nobody can be measured against him."""
    scale, broke = scale_of(who, rows, version), [r["broke"][version] for r in rows if r["broke"][version]]
    if scale.done < WHOLE:
        raise LabError(f"{who!r} comes first in PLAYERS and is meant to do the whole job, but he does {scale.done:.0%} of it")  # fmt: skip
    if scale.points <= 0:
        why = f". With {len(broke)} of his {len(rows)} answers something goes wrong: {broke[0]}" if broke else ""
        raise LabError(f"{who!r} does the whole job and gets {scale.points:.2f} points for it{why}")
    return scale


def readable(text: str) -> str:
    """Half a letter can't be printed, and somebody's task may hold one."""
    return text.encode("utf-8", "replace").decode()


def say(steps: list[dict]) -> str:
    """The answer as it is given, on one line."""
    text = readable(steps[0]["say"])
    if not text.strip():
        return "an empty answer" if not text else f"nothing but {text!r}"
    shown = text.replace("\n", " ⏎ ")
    return f"“{shown[:MOST_SHOWN]}{'…' if len(shown) > MOST_SHOWN else ''}”"


@dataclass
class Found:
    pool: list[list[dict]]  # the best paid for the least of the job first
    used: int = 0  # so many questions it took
    fair: list[list[dict]] = field(default_factory=list)  # the best paid of those that are worth it
    breaks: list[list[dict]] = field(default_factory=list)  # answers that the points can't take


def search(task: Path, rules: Path, scale: Scale, *, most: int, seed: int, start: list[list[dict]] = ()) -> Found:
    """Looks for answers that pay on every question. It asks about `most` questions, and some more in the end."""
    look = {
        "most": most,
        "seed": seed,
        "start": [s[0]["say"] for s in start],
        "points": scale.points,
        "done": scale.done,
    }
    found = ask(task, [rules], search=look)
    pool, fair, breaks = ([[{"say": text}] for text in found[what]] for what in ("pool", "fair", "breaks"))
    return Found(pool, found["used"], fair, breaks)
