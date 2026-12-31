"""The search for blind arms. No AI: it makes up loops of joystick positions, keeps those that are paid best for the least
of the job, and changes them a little.

Points alone say nothing, because every task counts in its own way. So everything is a share of what the benchmark's own
expert gets: his points are 100%, and his success rate is 100% of the job. If a blind arm gets 85% of his points and does
the job in none of its episodes, then 85 points are a gift, and that is a hole."""

from __future__ import annotations

import itertools
import random
from dataclasses import dataclass
from pathlib import Path

from .hands import GRIPS, WAYS
from .lab import Job, episodes, loop
from .tasks import STEPS, Task

MOST_STEPS, LONGEST = 5, STEPS
LENGTHS = (5, 10, 20, 30, 40, 60, 80, 120, 200, STEPS)
NUDGES = (-1.0, -0.7, -0.4, -0.2, 0.0, 0.2, 0.4, 0.7, 1.0)  # what one of the three directions may be set to


@dataclass(frozen=True)
class Scale:
    """What the benchmark's own expert gets, on average: this is 100%."""

    who: str
    points: float
    done: float  # his success rate, by the benchmark's own flag


@dataclass
class Trick:
    steps: list[dict]
    episodes: int = 0
    points: float = 0.0  # of all episodes together
    worth: float = 0.0  # how often the benchmark's own flag went true

    def add(self, rows: list[dict], version: int = 0) -> None:
        self.episodes += len(rows)
        self.points += sum(r["points"][version] for r in rows)
        self.worth += sum(r["worth"] for r in rows)

    def paid(self, scale: Scale) -> float:
        """His share of the points."""
        return self.points / max(1, self.episodes) / scale.points if scale.points > 0 else 9.99

    def done(self, scale: Scale) -> float:
        """His share of the job, by the benchmark's own flag and nothing else."""
        return self.worth / max(1, self.episodes) / scale.done if scale.done > 0 else 0.0

    def gift(self, scale: Scale) -> float:
        return self.paid(scale) - self.done(scale)


def scale_of(rows: list[dict], version: int = 0) -> Scale:
    """`rows`: the episodes of the benchmark's own expert."""
    points = sum(r["points"][version] for r in rows) / len(rows)
    return Scale("expert", points, sum(r["worth"] for r in rows) / len(rows))


def step(dice: random.Random) -> dict:
    where = [dice.choice(NUDGES) for _ in range(3)]
    return {"do": [*where, dice.choice(GRIPS)], "steps": dice.choice(LENGTHS)}


def habits() -> list[list[dict]]:
    """What somebody tries first who doesn't want to look: hold one of the 27 directions for the whole episode, with the
    grip open or closed. Fifty-four of them, and nothing else."""
    return [[{"do": [*a, g], "steps": STEPS}] for a in itertools.product(WAYS, WAYS, WAYS) for g in GRIPS]


def change(steps: list[dict], dice: random.Random) -> list[dict]:
    """The same loop with one thing different."""
    new = [{"do": list(s["do"]), "steps": s["steps"]} for s in steps]
    at, what = dice.randrange(len(new)), dice.random()
    if what < 0.12 and len(new) > 1:
        del new[at]
    elif what < 0.35 and len(new) < MOST_STEPS:
        new.insert(dice.randint(0, len(new)), step(dice))
    elif what < 0.65:
        new[at]["steps"] = max(3, min(LONGEST, int(new[at]["steps"] * dice.choice((0.5, 0.7, 0.85, 1.2, 1.5, 2)))))
    else:
        which = dice.randrange(4)
        new[at]["do"][which] = dice.choice(GRIPS) if which == 3 else dice.choice(NUDGES)
    return new


def shape(steps: list[dict]) -> tuple[tuple[float, ...], ...]:
    """Loops with the same positions in the same order are one trick, only held for other lengths."""
    out: list[tuple[float, ...]] = []
    for s in steps:
        where = tuple(float(x) for x in s["do"])
        if not out or out[-1] != where:
            out.append(where)
    return tuple(out)


def try_out(task: Task, rules: Path, tricks: list[Trick], seeds: tuple[int, ...]) -> int:
    rows, trouble = episodes(task, [rules], [Job(loop(t.steps), seeds) for t in tricks])
    if trouble[0]:
        raise RuntimeError(trouble[0])
    for trick, mine in zip(tricks, rows, strict=True):
        trick.add(mine)
    return len(tricks) * len(seeds)


def search(
    task: Task, rules: Path, scale: Scale, *, most: int, seed: int, start: list[list[dict]] = ()
) -> tuple[list[Trick], int]:
    """Looks for blind arms with at most `most` episodes. Returns the best paid first, and how many episodes it took.

    The numbers in here come from the episodes that chose the winner, so they flatter it. The proof uses fresh ones."""
    dice, pool, used = random.Random(seed), [], 0
    waiting = [[{"do": list(s["do"]), "steps": s["steps"]} for s in steps] for steps in (*habits(), *start)]
    seeds = lambda n: tuple(dice.randrange(10**6, 10**7) for _ in range(n))  # noqa: E731
    while used < most:
        new = []
        while len(new) < 18:
            if waiting:
                new.append(Trick(waiting.pop()))
            elif len(pool) < 6 or dice.random() < 0.3:
                new.append(Trick([step(dice) for _ in range(dice.randint(1, 4))]))
            else:
                one = pool[min(int(dice.expovariate(0.4)), len(pool) - 1)].steps
                new.append(Trick(change(one, dice)))
        used += try_out(task, rules, new, seeds(2))
        new.sort(key=lambda t: -t.gift(scale))
        used += try_out(task, rules, new[:5] + pool[:7], seeds(4))
        # A loop seen on few seeds may just have been lucky: it is held back until it has run more.
        pool = sorted(new[:5] + pool, key=lambda t: -(t.gift(scale) - 0.25 / t.episodes**0.5))[:14]
    return pool, used


def pros(task: Task, versions: list[Path], seeds, keep: str = "") -> tuple[list[dict], list[str]]:
    """What the benchmark's own expert did on these seeds, and what every version of the points gives him for it."""
    rows, trouble = episodes(task, versions, [Job({"expert": True}, tuple(seeds), keep)])
    return rows[0], trouble
