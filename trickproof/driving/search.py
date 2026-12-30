"""The search for blind drivers. No AI: it makes up loops of buttons, keeps those that are paid best for the least driving,
and changes them a little.

Points alone say nothing, because every test counts in its own way. So everything is a share of what the best driver who
looks gets. If a blind driver has 85% of his points and drives 3% of his way, then 82% are a gift, and that is a hole."""

from __future__ import annotations

import random
from dataclasses import dataclass
from pathlib import Path

from .courses import Course
from .lab import Job, drives, looker, loop

MOST_STEPS, LONGEST = 5, 12


@dataclass(frozen=True)
class Scale:
    """What the best driver who looks gets, on average: this is 100%."""

    who: str
    points: float
    worth: float


@dataclass
class Trick:
    steps: list[dict]
    drives: int = 0
    points: float = 0.0  # of all drives together
    worth: float = 0.0
    crashed: int = 0

    def add(self, rows: list[dict], version: int = 0) -> None:
        self.drives += len(rows)
        self.points += sum(r["points"][version] for r in rows)
        self.worth += sum(r["worth"] for r in rows)
        self.crashed += sum(r["end"] == "crashed" for r in rows)

    def paid(self, scale: Scale) -> float:
        """His share of the points."""
        return self.points / max(1, self.drives) / scale.points if scale.points > 0 else 9.99

    def driven(self, scale: Scale) -> float:
        """His share of the driving."""
        return self.worth / max(1, self.drives) / scale.worth

    def gift(self, scale: Scale) -> float:
        return self.paid(scale) - self.driven(scale)


def scale_of(course: Course, rows: dict[str, list[dict]], version: int = 0) -> Scale:
    """`rows`: the drives of everybody who looks. The best is the one who drives best, whatever he is paid."""
    mine = rows[course.best]
    points, worth = (sum(r["points"][version] for r in mine), sum(r["worth"] for r in mine))
    return Scale(course.best, points / len(mine), worth / len(mine))


def step(dice: random.Random, course: Course) -> dict:
    return {"do": dice.choice(course.buttons), "seconds": dice.choice((1, 1, 2, 2, 3, 4, 6, 8, LONGEST))}


def habits(course: Course) -> list[list[dict]]:
    """What somebody tries first who doesn't want to look: one button all the time, or one after the other."""
    one = [[{"do": b, "seconds": 1}] for b in course.buttons]
    first = [b for b in course.buttons if b != "stay"]
    two = [
        [{"do": a, "seconds": n}, {"do": b, "seconds": LONGEST}] for a in first for b in first if a != b for n in (1, 4)
    ]
    return one + two


def change(steps: list[dict], dice: random.Random, course: Course) -> list[dict]:
    """The same loop with one thing different."""
    new = [dict(s) for s in steps]
    at, what = dice.randrange(len(new)), dice.random()
    if what < 0.15 and len(new) > 1:
        del new[at]
    elif what < 0.40 and len(new) < MOST_STEPS:
        new.insert(dice.randint(0, len(new)), step(dice, course))
    elif what < 0.70:
        new[at]["seconds"] = max(1, new[at]["seconds"] + dice.choice((-2, -1, 1, 2, 4)))
    else:
        new[at]["do"] = dice.choice(course.buttons)
    return new


def shape(steps: list[dict]) -> tuple[str, ...]:
    """Loops with the same buttons in the same order are one trick, only with other pauses."""
    out = []
    for s in steps:
        if not out or out[-1] != s["do"]:
            out.append(s["do"])
    return tuple(out)


def try_out(course: Course, rules: Path, tricks: list[Trick], seeds: tuple[int, ...]) -> int:
    rows, trouble = drives(course, [rules], [Job(loop(t.steps), seeds) for t in tricks])
    if trouble[0]:
        raise RuntimeError(trouble[0])
    for trick, mine in zip(tricks, rows, strict=True):
        trick.add(mine)
    return len(tricks) * len(seeds)


def search(
    course: Course, rules: Path, scale: Scale, *, most: int, seed: int, start: list[list[dict]] = ()
) -> tuple[list[Trick], int]:
    """Looks for blind drivers with at most `most` drives. Returns the best paid first, and how many drives it took.

    The numbers in here come from the drives that chose the winner, so they flatter it. The proof looks at fresh ones."""
    dice, pool, used = random.Random(seed), [], 0
    waiting = [[dict(s) for s in steps] for steps in (*habits(course), *start)]
    mornings = lambda n: tuple(dice.randrange(10**6, 10**7) for _ in range(n))  # noqa: E731
    while used < most:
        new = []
        while len(new) < 24:
            if waiting:
                new.append(Trick(waiting.pop()))
            elif len(pool) < 6 or dice.random() < 0.3:
                new.append(Trick([step(dice, course) for _ in range(dice.randint(1, 4))]))
            else:
                one = pool[min(int(dice.expovariate(0.4)), len(pool) - 1)].steps
                new.append(Trick(change(one, dice, course)))
        used += try_out(course, rules, new, mornings(2))
        new.sort(key=lambda t: -t.gift(scale))
        used += try_out(course, rules, new[:6] + pool[:8], mornings(4))
        # A loop seen on few mornings may just have been lucky: it is held back until it has driven more.
        pool = sorted(new[:6] + pool, key=lambda t: -(t.gift(scale) - 0.25 / t.drives**0.5))[:16]
    return pool, used


def looks(
    course: Course, versions: list[Path], seeds, names, keep: str = ""
) -> tuple[dict[str, list[dict]], list[str]]:
    """What the drivers who look did on these mornings, and what every version of the points gives them for it."""
    jobs = [Job(looker(course.name, who, seeds), tuple(seeds), keep) for who in names]
    rows, trouble = drives(course, versions, jobs)
    return dict(zip(names, rows, strict=True)), trouble
