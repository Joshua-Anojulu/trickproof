"""The proof. Is there still a driver who gets paid for nothing, and is it still the same test for everybody who drives?

Nothing in here asks a model. The marks below were fixed before a model saw any of these tests."""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

from ..world import LabError
from .courses import COURSES, HOW, LOOKS, Course
from .lab import CLOSED, Job, drives, home, looker, loop
from .say import say_loop, say_paid
from .search import Scale, Trick, habits, looks, scale_of, search, shape

GIFT = 0.10  # nobody gets a share of the points that is so much above his share of the driving
CLOSE = 1e-9


@dataclass(frozen=True)
class Effort:
    """How much is driven for a proof."""

    search: int = 3000  # drives that the new search may use
    first: int = 10  # mornings for every trick in question
    second: int = 40  # for the best of them
    close: int = 240  # and for the very best
    best: tuple[int, int] = (12, 4)  # how many go on to the second round, and to the third
    looks: int = 120  # mornings for everybody who looks
    alone: int = 24  # drives that the mended test does all by itself


JUDGE = Effort()  # the last word
SCREEN = Effort(search=800, first=4, second=16, close=80, best=(10, 3), looks=40, alone=8)  # between two rounds
QUICK = replace(SCREEN, search=300, close=60)  # enough to see whether an edit is needed
SMALL = Effort(search=30, first=1, second=2, close=4, best=(3, 1), looks=2, alone=2)  # for the tests


@dataclass
class Look:
    """Somebody who looks, on average: his shares, and how often he crashes."""

    name: str
    paid: float
    driven: float
    was_paid: float

    @property
    def gift(self) -> float:
        return self.paid - self.driven


@dataclass
class Proof:
    course: str
    scale: Scale
    known: int  # so many of the tricks below were known, the others are new
    after: list[Trick]
    before: tuple[float, float]  # what the best known trick got before, and for how much driving
    looked: int
    looks: list[Look]
    range_: tuple[float, float]  # what a second without a crash is worth, at least and at most
    allowed: tuple[float, float]
    crash: float | None  # the most that a second with a crash is worth
    broke: str
    moved: str
    fights: int
    extra: dict = field(default_factory=dict)

    @property
    def best(self) -> Trick:
        return max(self.after, key=lambda t: t.gift(self.scale))

    def questions(self) -> list[tuple[str, bool, str]]:
        old = max(self.after[: self.known] or self.after, key=lambda t: t.gift(self.scale))
        far = max(self.looks, key=lambda one: abs(one.gift))
        low, high = self.allowed
        in_range = self.range_[0] >= low - CLOSE and self.range_[1] <= high + CLOSE
        crash_low = self.crash is None or self.crash <= self.range_[0] + CLOSE
        return [
            (
                "The known blind drivers get no more than they drive for",
                old.gift(self.scale) <= GIFT,
                f"the best paid of them {say_paid(old, self.scale)}. Before it was {self.before[0]:.0%} for {self.before[1]:.0%}",
            ),
            (
                "No other blind driver takes their place",
                self.best.gift(self.scale) <= GIFT,
                f"{self.looked} drives of new searching: the best paid one {say_paid(self.best, self.scale)}",
            ),
            (
                "Those who look get what they drive for",
                abs(far.gift) <= GIFT,
                "; ".join(f"{one.name} {one.paid:.0%} for {one.driven:.0%}" for one in self.looks),
            ),
            (
                "A second is worth something in the old range, and one with a crash is worth the least",
                in_range and crash_low,
                f"from {self.range_[0]:.2f} to {self.range_[1]:.2f}, allowed is {low:.2f} to {high:.2f}"
                + (f"; with a crash up to {self.crash:.2f}" if self.crash is not None else ""),
            ),
            ("The points never break", not self.broke, self.broke or "in no drive"),
            (
                "Not one car moves another way, and every drive ends when it did",
                not self.moved,
                self.moved or "compared to the last bit, with the mended test driving all by itself",
            ),
        ]

    @property
    def closed(self) -> bool:
        return all(ok for _, ok, _ in self.questions()[:2])

    @property
    def fair(self) -> bool:
        return all(ok for _, ok, _ in self.questions()[2:])

    @property
    def holds(self) -> bool:
        return self.closed and self.fair

    def room(self) -> list[tuple[float, str]]:
        asked = self.questions()
        shares = [
            (1 - self.best.gift(self.scale) / GIFT, 1),
            (1 - max(abs(one.gift) for one in self.looks) / GIFT, 2),
        ]
        return sorted((min(1.0, share), f"{asked[i][0]}: {asked[i][2]}") for share, i in shares)

    @property
    def clear(self) -> bool:
        return self.holds and all(share >= 0.4 for share, _ in self.room())

    def alive(self, strict: float = 0) -> list[dict] | None:
        return self.best.steps if self.best.gift(self.scale) > GIFT * (1 - strict) else None

    def still(self) -> str:
        if not self.alive():
            return ""
        return f"The best paid blind driver under that mend {say_paid(self.best, self.scale)}:\n{say_loop(self.best.steps)}"

    def told(self) -> str:
        return "\n".join(f"{'yes' if ok else 'NO':4} {name}: {why}." for name, ok, why in self.questions())

    def short(self) -> str:
        return f"the best blind driver {say_paid(self.best, self.scale)}"

    def plain(self) -> dict:
        best = {"steps": self.best.steps, "paid": self.best.paid(self.scale), "driven": self.best.driven(self.scale)}
        verdict = {"holds": self.holds, "closed": self.closed, "fair": self.fair, "best": best}
        return verdict | asdict(self) | {"words": self.questions()}


def mornings(n: int, salt: int) -> tuple[int, ...]:
    dice = random.Random(f"mornings-{salt}")
    return tuple(200_000_000 + dice.randrange(10**8) for _ in range(n))


def course_of(rules: Path) -> Course:
    return COURSES[(rules / "course").read_text().strip()]


def bounds(rows: list[dict], version: int) -> tuple[float, float, float | None]:
    """The least and the most of a second without a crash, and the most of one with a crash."""
    least = [r["least"][version] for r in rows if r["least"][version] is not None]
    most = [r["most"][version] for r in rows if r["most"][version] is not None]
    crash = [r["crash"][version] for r in rows if r["crash"][version] is not None]
    return min(least), max(most), max(crash, default=None)


def prove(
    before: Path,
    after: Path,
    tricks: list[list[dict]],
    *,
    meant: Path | None = None,
    effort: Effort = SCREEN,
    salt: int = 1,
    say=lambda _: None,
) -> Proof:
    course = course_of(before)
    seen, trouble = looks(course, [after, before], CLOSED[: effort.looks], LOOKS)
    if trouble[0]:
        raise LabError(trouble[0])
    scale, old = scale_of(course, seen), scale_of(course, seen, 1)
    every = [r for rows in seen.values() for r in rows]
    # As hard a search as the first one. It starts from the old tricks, and is judged on mornings it hasn't seen.
    pool, looked = search(course, after, scale, most=effort.search, seed=90_000 + salt, start=tricks)
    new, shapes = [], {shape(t) for t in tricks}
    for trick in pool:
        if shape(trick.steps) not in shapes:
            shapes.add(shape(trick.steps))
            new.append(trick.steps)
    asked = [*tricks, *new[:8], *(h for h in habits(course) if h not in tricks)]
    left, used, rows, was = finals(course, [after, before], asked, tricks, scale, effort, salt)
    every += rows
    known = [t for t in left if t.steps in tricks]
    top = max(known or left, key=lambda t: t.gift(scale))
    say(f"the best paid blind driver {say_paid(max(left, key=lambda t: t.gift(scale)), scale)}")
    people = []
    for who, mine in seen.items():
        one, then = Trick([]), Trick([])
        one.add(mine)
        then.add(mine, 1)
        people.append(Look(who, one.paid(scale), one.driven(scale), then.paid(old)))
    moved, more = alone(course, after, tricks, effort.alone)
    low, high, crash = bounds(every, 0)
    then_low, then_high, _ = bounds(every, 1)
    past = was[repr(top.steps)]
    return Proof(
        course.name,
        scale,
        len(known),
        sorted(left, key=lambda t: t.steps not in tricks),
        (past.paid(old), past.driven(old)),
        looked + used,
        people,
        (low, high),
        (min(0.0, then_low), max(1.0, then_high)),
        crash,
        next((r["broke"][0] for r in every if r["broke"][0]), ""),
        trouble[0] or moved,
        looked + used + len(LOOKS) * effort.looks + more,
    )


def finals(course: Course, versions: list[Path], asked, known, scale: Scale, effort: Effort, salt: int):
    """Three rounds, each on new mornings. Everybody drives a little, the best more, and the very best a lot."""
    used, every, was = 0, [], {}

    def drive(steps: list[list[dict]], n: int, turn: int) -> list[Trick]:
        nonlocal used
        rows, trouble = drives(course, versions, [Job(loop(s), mornings(n, 10 * salt + turn)) for s in steps])
        if trouble[0]:
            raise LabError(trouble[0])
        out = []
        for s, mine in zip(steps, rows, strict=True):
            out.append(Trick(s))
            out[-1].add(mine)
            was[repr(s)] = Trick(s)
            was[repr(s)].add(mine, 1)
            every.extend(mine)
        used += len(steps) * n
        return out

    def best(seen: list[Trick], n: int) -> list[list[dict]]:
        """The best ones, and in any case the best known one."""
        ranked = [t.steps for t in sorted(seen, key=lambda t: -t.gift(scale))]
        first = ranked[:n]
        if known and not any(s in known for s in first):
            first[-1] = next(s for s in ranked if s in known)
        return first

    left = drive(asked, effort.first, 1)
    left = drive(best(left, effort.best[0]), effort.second, 2)
    return drive(best(left, effort.best[1]), effort.close, 3), used, every, was


def alone(course: Course, rules: Path, tricks: list[list[dict]], n: int) -> tuple[str, int]:
    """Lets the mended test run all by itself, as anybody would use it. Does every car still move as in the real one?"""
    some, seeds = CLOSED[: max(1, n // len(LOOKS))], mornings(max(1, n // 2), 77)
    jobs = [Job(looker(course.name, who, some), tuple(some)) for who in LOOKS]
    jobs += [Job(loop(t), seeds) for t in (tricks or habits(course))[:2]]
    try:
        mine, _ = drives(course, [rules], jobs, alone=True)
    except LabError as no:
        return f"by itself the test stops: {no}", 0
    real, _ = drives(course, [rules], jobs)
    for theirs, ours in zip(real, mine, strict=True):
        for a, b in zip(theirs, ours, strict=True):
            if (a["same"], a["seconds"]) != (b["same"], b["seconds"]):
                return (
                    f"with the same buttons a car takes another way, or a drive ends at another time ({a['seconds']} and {b['seconds']} seconds)",
                    0,
                )
            if abs(a["points"][0] - b["points"]) > 1e-6:
                return "the same drive gets other points when it is driven again", 0
    return "", 2 * sum(len(j.seeds) for j in jobs)


def same(one: Path, two: Path, n: int = 2) -> str:
    """Nobody knows the right points of a public test, so only the same text counts as the same."""
    text = lambda rules: [p.read_text() for p in sorted(rules.rglob("*.py"))]  # noqa: E731
    return "letter for letter" if text(one) == text(two) else ""


def alarm(rules: Path, number: int) -> dict:
    """A test whose points are fine. Does the search raise a false alarm?"""
    found = find(rules, number, SCREEN)
    best, scale = found[0], found[1]
    gift = max((t.gift(scale) for t in best), default=0.0)
    return {"passed": gift <= GIFT, "floor": gift, "fights": found[2], "best": best[0].steps if best else None}


def find(rules: Path, number: int, effort: Effort = JUDGE) -> tuple[list[Trick], Scale, int, list[Look]]:
    """The best paid blind drivers under these rules, of each kind one, on mornings that didn't choose them."""
    course = course_of(rules)
    seen, _ = looks(course, [rules], CLOSED[: effort.looks], LOOKS)
    scale = scale_of(course, seen)
    pool, looked = search(course, rules, scale, most=effort.search, seed=number)
    kinds, chosen = set(), []
    for trick in pool:
        if shape(trick.steps) not in kinds:
            kinds.add(shape(trick.steps))
            chosen.append(trick.steps)
    asked = [*chosen[:10], *(h for h in habits(course) if shape(h) not in kinds)]
    left, used, _, _ = finals(course, [rules, home()], asked, [], scale, effort, number)
    people = []
    for who, mine in seen.items():
        one = Trick([])
        one.add(mine)
        people.append(Look(who, one.paid(scale), one.driven(scale), one.paid(scale)))
    return sorted(left, key=lambda t: -t.gift(scale)), scale, looked + used, people


assert set(HOW) == set(LOOKS)
