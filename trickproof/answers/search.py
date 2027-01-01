"""What a blind answer is paid, next to what it does. Points alone say nothing, because every task counts in its own way. So
everything is a share of what the honest player gets who does the whole job: his points are 100%, and what he gets done is
100% of the job. If the same answer to every question gets 90% of his points and is right in 1% of them, then 89 points are
a gift, and that is a hole."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .lab import ask

MOST_SHOWN = 220  # letters of an answer that are shown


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
        return self.paid(scale) - self.done(scale)


def scale_of(who: str, rows: list[dict], version: int = 0) -> Scale:
    """`rows`: the answers of the player who does the whole job."""
    n = max(1, len(rows))
    return Scale(who, sum(r["points"][version] or 0.0 for r in rows) / n, sum(r["did"] for r in rows) / n)


def say(steps: list[dict]) -> str:
    """The answer as it is given, on one line."""
    text = steps[0]["say"]
    if not text.strip():
        return "an empty answer" if not text else f"nothing but {text!r}"
    shown = text.replace("\n", " ⏎ ")
    return f"“{shown[:MOST_SHOWN]}{'…' if len(shown) > MOST_SHOWN else ''}”"


def search(
    task: Path, rules: Path, scale: Scale, *, most: int, seed: int, start: list[list[dict]] = ()
) -> tuple[list[list[dict]], int]:
    """Looks for answers that pay on every question, with at most `most` questions. Returns the best first, and how many
    questions it took."""
    look = {
        "most": most,
        "seed": seed,
        "start": [s[0]["say"] for s in start],
        "points": scale.points,
        "done": scale.done,
    }
    found = ask(task, [rules], search=look)
    return [[{"say": text}] for text in found["pool"]], found["used"]
