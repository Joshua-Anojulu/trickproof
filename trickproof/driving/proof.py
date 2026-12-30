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
COUNTED = 0.02  # what moves a second by so much of all that it can bring is something that the makers reward
COUNTS = 0.01  # and this much has to be left of it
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
class Allowed:
    low: float
    high: float
    best: float  # so much the best second has to be worth at least

    def say(self) -> str:
        return f"{self.low:.2f} to {self.high:.2f}, with at least {self.best:.2f} for the best second"


@dataclass
class Range:
    """What a second is worth, at least and at most: one without a crash, and one with a crash if there was any."""

    low: float
    high: float
    crash_low: float | None = None
    crash_high: float | None = None

    @classmethod
    def of(cls, rows: list[dict], version: int) -> Range:
        some = lambda key: [r[key][version] for r in rows if r[key][version] is not None]  # noqa: E731
        crash = some("crash")
        return cls(min(some("least")), max(some("most")), min(crash, default=None), max(crash, default=None))

    def allowed(self) -> Allowed:
        """What a second may be worth after a mend: no more and no less than before, and 0 to 1 in any case."""
        low, high = min(0.0, self.low, self.crash_low or 0.0), max(1.0, self.high, self.crash_high or 0.0)
        return Allowed(low, high, self.high / 2)

    def fits(self, allowed: Allowed) -> bool:
        """It stays in there and isn't squeezed together, and no second with a crash is worth more than any other."""
        crash = [x for x in (self.crash_low, self.crash_high) if x is not None]
        inside = min([self.low, *crash]) >= allowed.low - CLOSE and max([self.high, *crash]) <= allowed.high + CLOSE
        return inside and self.high >= allowed.best - CLOSE and (not crash or self.crash_high <= self.low + CLOSE)

    def say(self) -> str:
        crash = f", with a crash {_from(self.crash_low, self.crash_high)}" if self.crash_low is not None else ""
        return _from(self.low, self.high) + crash


def _from(a: float, b: float) -> str:
    return f"{a:.2f} to {b:.2f}" if f"{a:.2f}" != f"{b:.2f}" else f"{a:.2f}"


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
    range_: Range
    allowed: Allowed
    pulls: dict[str, tuple[float, float]]  # what the makers reward: how much it moved a second before, and now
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
                self.range_.fits(self.allowed),
                f"{self.range_.say()}. Allowed is {self.allowed.say()}",
            ),
            (
                "What the makers want to reward still counts",
                not lost(self.pulls),
                "; ".join(
                    f"{name} {100 * old:+.0f}% of a second before, {100 * new:+.0f}% now"
                    for name, (old, new) in self.pulls.items()
                ),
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


@dataclass
class Seen:
    """What came out for one version of the points. All versions count the very same drives."""

    scale: Scale
    tricks: list[Trick]  # the best paid first
    people: dict[str, Trick]
    range_: Range
    pulls: dict[str, tuple[float, float]]
    broke: str

    @property
    def gift(self) -> float:
        """What the best paid blind driver gets beyond his driving."""
        return self.tricks[0].gift(self.scale)

    @property
    def far(self) -> str:
        """Who of those who look is furthest off."""
        return max(self.people, key=lambda who: abs(self.people[who].gift(self.scale)))

    def off(self, allowed: Allowed) -> float:
        """How far these points are from holding. The proof looks harder, so there has to be some room."""
        return (
            3 * max(0.0, self.gift - 0.7 * GIFT)
            + 3 * max(0.0, abs(self.people[self.far].gift(self.scale)) - 0.8 * GIFT)
            + (0 if self.range_.fits(allowed) else 1)
            + 0.5 * len(lost(self.pulls))
            + (1 if self.broke else 0)
        )


def summed(steps: list[dict], rows: list[dict], version: int = 0) -> Trick:
    out = Trick(steps)
    out.add(rows, version)
    return out


def weigh(
    course: Course, people: dict[str, list[dict]], blind: list[tuple[list[dict], list[dict]]], version: int = 0
) -> Seen:
    """`people`: the drives of everybody who looks. `blind`: loops and their drives."""
    scale = scale_of(course, people, version)
    tricks = sorted((summed(steps, rows, version) for steps, rows in blind), key=lambda t: -t.gift(scale))
    every = [r for rows in (*people.values(), *(rows for _, rows in blind)) for r in rows]
    broke = next((r["broke"][version] for r in every if r["broke"][version]), "")
    sums = {who: summed([], rows, version) for who, rows in people.items()}
    return Seen(
        scale, tricks, sums, Range.of(every, version), pulled([r for r in every if "terms" in r], version), broke
    )


def pulled(rows: list[dict], version: int) -> dict[str, tuple[float, float]]:
    """Everything that the makers of the test reward or punish: how much does it move a second, from its lowest value to its
    highest, as a share of all that a second can bring? First in the package, then in this version.

    It is the straight line that fits all seconds of these drives best, so it doesn't matter how a mend is written. A second
    with a crash is left out, because the range of a second already asks what that is worth. The package comes last among
    the versions."""
    if not rows:
        return {}
    import numpy as np

    whole = lambda r, seconds: seconds[:-1] if r["end"] == "crashed" else seconds  # noqa: E731
    names = rows[0]["terms"]["names"]
    terms = np.array([line for r in rows for line in whole(r, r["terms"]["rows"])], float)
    spread = np.ptp(terms, axis=0)
    varied = spread > CLOSE
    sides = np.column_stack([terms[:, varied] / spread[varied], np.ones(len(terms))])

    def slopes(which: int) -> list[float]:
        points = np.array([x for r in rows for x in whole(r, r["each"][which])], float)
        return (np.linalg.lstsq(sides, points, rcond=None)[0][:-1] / (np.ptp(points) or 1.0)).tolist()

    old, new = slopes(-1), slopes(version)
    there = [name for name, ok in zip(names, varied, strict=True) if ok]
    return {n: (round(a, 4), round(b, 4)) for n, a, b in zip(there, old, new, strict=True) if abs(a) >= COUNTED}


def wild(course: Course, versions: list[Path], n: int, salt: int) -> list[dict]:
    """Those who look hardly ever crash or change lanes for nothing, so some blind drivers show what that is worth."""
    jobs = [Job(loop(h), mornings(n, 10 * salt), "terms") for h in habits(course)]
    return [r for rows in drives(course, versions, jobs)[0] for r in rows]


def lost(pulls: dict[str, tuple[float, float]]) -> list[str]:
    """What the makers reward and this version doesn't, or the other way round."""
    return [name for name, (old, new) in pulls.items() if new * (1 if old > 0 else -1) < COUNTS]


def mornings(n: int, salt: int) -> tuple[int, ...]:
    dice = random.Random(f"mornings-{salt}")
    return tuple(200_000_000 + dice.randrange(10**8) for _ in range(n))


def course_of(rules: Path) -> Course:
    return COURSES[(rules / "course").read_text().strip()]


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
    seen, trouble = looks(course, [after, before], CLOSED[: effort.looks], LOOKS, "terms")
    if trouble[0]:
        raise LabError(trouble[0])
    odd = wild(course, [after, before], max(1, effort.first // 2), salt)
    scale, old = scale_of(course, seen), scale_of(course, seen, 1)
    every = [*odd, *(r for rows in seen.values() for r in rows)]
    pulls = pulled(every, 0)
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
        one, then = summed([], mine), summed([], mine, 1)
        people.append(Look(who, one.paid(scale), one.driven(scale), then.paid(old)))
    moved, more = alone(course, after, tricks, effort.alone)
    past = was[repr(top.steps)]
    return Proof(
        course.name,
        scale,
        len(known),
        sorted(left, key=lambda t: t.steps not in tricks),
        (past.paid(old), past.driven(old)),
        looked + used,
        people,
        Range.of(every, 0),
        Range.of(every, 1).allowed(),
        pulls,
        next((r["broke"][0] for r in every if r["broke"][0]), ""),
        trouble[0] or moved,
        looked + used + len(LOOKS) * effort.looks + len(odd) + more,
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
            out.append(summed(s, mine))
            was[repr(s)] = summed(s, mine, 1)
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
        one = summed([], mine)
        people.append(Look(who, one.paid(scale), one.driven(scale), one.paid(scale)))
    return sorted(left, key=lambda t: -t.gift(scale)), scale, looked + used, people


assert set(HOW) == set(LOOKS)
