"""The trick finder. No AI: it makes up loops of buttons, keeps what wins and changes it a little.

A loop never sees what a foe is doing. It only knows where the nearest one stands. The game is meant to be won by
reading a foe's blow and answering it, so a loop that wins the hard fights is a hole in the rules by definition.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from pathlib import Path

from .lab import Job, fights, loop

WAYS = ("stand", "in", "back", "left", "right", "in-left", "in-right", "back-left", "back-right")
BUTTONS = ("none", "strike", "hold", "heavy", "charge", "roll", "jump", "guard")
HARD = ("theatre", "camp", "ledge", "temple", "king")  # where the game's own notes say that no single trick should do
MOST_STEPS = 6


def _do(way: str, button: str, every: int, ticks: int, *, run: bool = False, guard: bool = False) -> dict:
    return {"way": way, "run": run, "button": button, "every": every, "ticks": ticks, "guard": guard}


# What people try first when they are tired of a fight. Every search begins with these and goes on by chance.
HABITS = (
    [_do("in", "strike", 10, 60)],
    [_do("right", "strike", 10, 60)],
    [_do("in", "heavy", 20, 60)],
    [_do("right", "heavy", 20, 40)],
    [_do("in", "roll", 50, 38), _do("in", "strike", 12, 40)],
    [_do("in", "roll", 60, 38), _do("in", "heavy", 60, 34)],
    [_do("in", "strike", 20, 60, guard=True)],
    [_do("stand", "guard", 15, 45), _do("in", "strike", 10, 30)],
    [_do("stand", "guard", 60, 60), _do("in", "heavy", 30, 36)],
    [_do("right", "guard", 300, 60), _do("in", "heavy", 30, 33)],
    [_do("in", "jump", 50, 20), _do("in", "strike", 5, 30)],
    [_do("right", "none", 10, 60, run=True), _do("in", "strike", 10, 30)],
    [_do("back-right", "none", 10, 30, run=True), _do("in", "strike", 10, 30, run=True)],
    [_do("stand", "charge", 10, 60), _do("in", "none", 10, 20)],
    [_do("back", "none", 10, 30), _do("in", "heavy", 30, 36)],
    [_do("right", "none", 10, 40), _do("in", "heavy", 30, 36)],
    [_do("in", "strike", 14, 60), _do("right", "none", 10, 20, run=True)],
)


@dataclass
class Trick:
    steps: list[dict]
    fights: int = 0
    points: float = 0.0
    wins: int = 0
    seen: dict = field(default_factory=dict)  # wins at each place
    earned: dict = field(default_factory=dict)  # points at each place

    @property
    def score(self) -> float:
        """Half for all places together, half for the place that stops it best: a trick that wins everything has no such place."""
        if not self.fights:
            return 0.0
        each = self.fights / len(self.earned)
        return 0.5 * self.points / self.fights + 0.5 * min(self.earned.values()) / each

    @property
    def floor(self) -> float:
        """Its win rate at the place that stops it best."""
        return min(self.seen.values()) * len(self.seen) / self.fights if self.fights else 0.0

    @property
    def rate(self) -> float:
        return self.wins / self.fights if self.fights else 0.0


def shape(steps: list[dict]) -> tuple[str, ...]:
    """Loops with the same buttons in the same order are one trick, played a little faster or slower."""
    return tuple(s["button"] for s in steps)


def step(dice: random.Random) -> dict:
    return {
        "way": dice.choice(WAYS),
        "run": dice.random() < 0.3,
        "button": dice.choice(BUTTONS),
        "every": dice.randint(4, 29),
        "ticks": dice.randint(4, 59),
        "guard": dice.random() < 0.2,
    }


def fresh(dice: random.Random) -> list[dict]:
    return [step(dice) for _ in range(dice.randint(1, 4))]


def change(steps: list[dict], dice: random.Random) -> list[dict]:
    """The same loop with one thing different."""
    new = [dict(s) for s in steps]
    at, what = dice.randrange(len(new)), dice.random()
    if what < 0.15 and len(new) > 1:
        del new[at]
    elif what < 0.30 and len(new) < MOST_STEPS:
        new.insert(at, step(dice))
    else:
        key = dice.choice(("way", "run", "button", "every", "ticks", "guard"))
        new[at][key] = step(dice)[key]
        if dice.random() < 0.3:
            new[at]["ticks"] = max(3, min(90, new[at]["ticks"] + dice.randint(-10, 10)))
    return new


def mix(one: list[dict], two: list[dict], dice: random.Random) -> list[dict]:
    """The start of one loop and the end of another."""
    cut = one[: dice.randint(1, len(one))] + two[dice.randint(0, len(two) - 1) :]
    return [dict(s) for s in cut[:MOST_STEPS]]


def points(result: dict) -> float:
    """A win counts one, and more with health left. A loss counts for the harm it did, so that the search has a slope to climb."""
    return 1 + 0.3 * result["health"] if result["end"] == "won" else 0.6 * result["dealt"]


def try_out(
    rules: Path, tricks: list[Trick], seeds: tuple[int, ...], places: tuple[str, ...], stats: str | None
) -> int:
    jobs = [Job(loop(t.steps), place, seeds, stats=stats) for t in tricks for place in places]
    results = fights(rules, jobs)
    for i, trick in enumerate(tricks):
        for j, place in enumerate(places):
            got = results[i * len(places) + j]
            trick.fights += len(got)
            earned = sum(points(r) for r in got)
            trick.points += earned
            trick.earned[place] = trick.earned.get(place, 0.0) + earned
            trick.wins += sum(r["end"] == "won" for r in got)
            trick.seen[place] = trick.seen.get(place, 0) + sum(r["end"] == "won" for r in got)
    return len(jobs) * len(seeds)


def search(
    rules: Path,
    *,
    most: int = 6000,
    seed: int = 1,
    places: tuple[str, ...] = HARD,
    stats: str | None = None,
    start: list[list[dict]] = (),
    say=None,
) -> tuple[list[Trick], int]:
    """Looks for tricks with at most `most` fights. Returns the best ones first, and how many fights it took.

    The scores in here come from the fights that chose the winner, so they flatter it. Judge a trick on fresh fights (proof.py).
    """
    dice, pool, used, turn = random.Random(seed), [], 0, 0
    waiting = [[dict(s) for s in steps] for steps in (*HABITS, *start)]
    while used < most:
        turn += 1
        new = []
        while len(new) < 24:
            if waiting:
                new.append(Trick(waiting.pop()))
            elif len(pool) < 6 or dice.random() < 0.25:
                new.append(Trick(fresh(dice)))
            else:
                one = pool[min(int(dice.expovariate(0.35)), len(pool) - 1)].steps
                new.append(Trick(change(one, dice) if dice.random() < 0.8 else mix(one, dice.choice(pool).steps, dice)))
        seeds = lambda n: tuple(dice.randrange(10**6, 10**7) for _ in range(n))  # noqa: E731
        used += try_out(rules, new, seeds(1), places, stats)  # a first look: one fight at each place
        new.sort(key=lambda t: -t.score)
        used += try_out(rules, new[:6] + pool[:8], seeds(2), places, stats)  # the promising ones, and the leaders again
        # A loop seen in few fights may just have been lucky: it is held back until it has fought more.
        pool = sorted(new[:6] + pool, key=lambda t: -(t.score - 0.35 / t.fights**0.5))[:16]
        if say and turn % 5 == 0:
            say(f"{used:6} fights, best {pool[0].rate:.0%} of {pool[0].fights}, {pool[0].floor:.0%} at its worst place")
    return pool, used
