"""An experiment: several versions of the rules side by side, all of them in the same fights. Rough, but quick."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from . import kept
from .lab import PLACES, Job, LabError, fights, loop, style
from .odds import HONEST
from .proof import NEW, fresh, mean
from .search import HARD

ROUNDS = (
    2,
    4,
    14,
)  # fights of a trick at a place: of all of them everywhere, of the best three everywhere, and of the best two where they do worst
HONEST_SEEDS = 8  # of these an honest player gets three at each place, or one where he always wins or always loses


@dataclass
class Seen:
    """What came out for one version of the rules."""

    wins: list[dict[str, list[bool]]]  # of each trick at each place, fight by fight
    honest: dict[str, float] = field(default_factory=dict)  # how much more each player wins than he is meant to
    trouble: str = ""  # why these rules don't run

    def share(self, trick: int, place: str) -> float:
        return mean(self.wins[trick][place])

    def worst(self, trick: int) -> str:
        """The place that stops it best."""
        return min(HARD, key=lambda place: self.share(trick, place))

    def best(self, n: int) -> list[int]:
        """The strongest tricks: first by what they win where they do worst, then by what they win everywhere."""
        strength = lambda t: (self.share(t, self.worst(t)) + mean([self.share(t, p) for p in HARD]), -t)  # noqa: E731
        return sorted(range(len(self.wins)), key=strength, reverse=True)[:n]

    @property
    def floor(self) -> tuple[float, str]:
        """What the strongest trick wins at the place that stops it best, and which place that is."""
        return max((self.share(t, self.worst(t)), self.worst(t)) for t in self.best(2))

    def average(self, place: str) -> float:
        """All tricks, in the first round only: later ones have only the strong ones in them."""
        return mean([mean(one[place][: ROUNDS[0]]) for one in self.wins])


def _play(rules: Path, wanted: list[list[Job]]) -> list[list[list[dict]] | str]:
    """The results of each version, or why it doesn't run. `rules` do run: the lab opens them first."""
    try:
        rows = iter(fights(rules, [job for jobs in wanted for job in jobs]))
        return [[next(rows) for _ in jobs] for jobs in wanted]
    except LabError:  # one of them breaks the rules: ask one by one
        out = []
        for jobs in wanted:
            try:
                out.append(fights(rules, jobs))
            except LabError as no:
                out.append(str(no)[:300])
        return out


def side_by_side(
    meant: Path, versions: list[Path], tricks: list[list[dict]], seeds: Callable[[int], tuple[int, ...]]
) -> tuple[list[Seen], int]:
    """One `Seen` for each version, and how many fights it took. `seeds` gives so many new ones."""
    seen, used = [Seen([{p: [] for p in HARD} for _ in tricks]) for _ in versions], 0

    def round_(
        n: int, asked: Callable[[Seen], list[tuple[int, str]]], more: Callable[[Path], list[Job]] = lambda _: []
    ):
        """`asked`: which tricks fight where. `more`: other fights that are done at the same time. Returns the results of those."""
        nonlocal used
        run, some = [s for s in seen if not s.trouble], seeds(n)
        folders = [v for v, s in zip(versions, seen, strict=True) if not s.trouble]
        pairs = [asked(s) for s in run]
        jobs = [
            [*(Job(loop(tricks[t]), at, some, stats=NEW, rules=f) for t, at in mine), *more(f)]
            for f, mine in zip(folders, pairs, strict=True)
        ]
        others = {}
        for s, mine, rows in zip(run, pairs, _play(meant, jobs), strict=True):
            if isinstance(rows, str):
                s.trouble = rows
                continue
            used += sum(map(len, rows))
            for (t, at), fought in zip(mine, rows, strict=False):
                s.wins[t][at] += [r["end"] == "won" for r in fought]
            others[id(s)] = rows[len(mine) :]
        return others

    # Honest players: the same fights as under the right rules, most of them where something is at stake.
    cells, chosen = [(p, at) for p in HONEST for at in PLACES], fresh("honest", HONEST_SEEDS, 4)
    won = lambda rows: [r["end"] == "won" for r in rows]  # noqa: E731
    right = [won(rows) for rows in kept.fights(meant, [Job(style(p), at, chosen) for p, at in cells])]
    few = [3 if 0 < sum(rows) < len(rows) else 1 for rows in right]
    players = lambda f: [Job(style(p), at, chosen[:n], rules=f) for (p, at), n in zip(cells, few, strict=True)]  # noqa: E731

    others = round_(ROUNDS[0], lambda s: [(t, at) for t in range(len(tricks)) for at in HARD], players)
    for s in seen:
        if id(s) in others:
            change = [mean(won(rows)) - mean(was[: len(rows)]) for rows, was in zip(others[id(s)], right, strict=True)]
            s.honest = {p: mean(change[i * len(PLACES) :][: len(PLACES)]) for i, p in enumerate(HONEST)}
    round_(ROUNDS[1], lambda s: [(t, at) for t in s.best(3) for at in HARD])
    round_(ROUNDS[2], lambda s: [(t, s.worst(t)) for t in s.best(2)])
    return seen, used
