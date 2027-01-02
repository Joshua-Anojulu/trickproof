"""The proof. Is there still one answer that is paid on every question, and do those who look still get what they earn?

Nothing in here asks a model. What counts as the job is not in the points but in the task, so a mend can't move it. The marks
are the ones of the other worlds."""

from __future__ import annotations

import math
import random
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

from ..world import LabError
from .lab import CLOSED, Job, ask, facts
from .lab import same as one_answer
from .search import Scale, Trick, measure, say, scale_of, search

GIFT = 0.10  # nobody gets a share of the points that is so much above his share of the job, as in the other worlds
COUNTED = 0.02  # whoever is nearly right and gets so much more than the best blind answer is meant to get it
COUNTS = 0.01  # and this much has to be left of it
MORE = GIFT / 2  # whoever gets so little more than somebody who earns it has no reason for a trick
CLOSE = 1e-9
# Three kinds of questions, and nobody who meets one kind ever meets another: those the search for holes is checked on,
# those the mender tries things on, and those of the proof. The search itself has its own (act.py).
FIRST = {"find": 200_000_000, "try": 300_000_000, "proof": 400_000_000}
# Nobody would think of giving these, and somebody will. The points have to live with them.
ROUGH = (
    *(
        "",
        " ",
        "\n",
        "0",
        "-1",
        "1e999",
        "nan",
        "null",
        "[]",
        "{}",
        "[[",
        '"',
        "\\",
        "%s",
        "\x00",
        "ß",
        "²",
        "١٢",
        "🙂",
    ),
    *("x" * 20_000, "7 " * 5_000, "9" * 5_000, "a\n" * 5_000),
)


@dataclass(frozen=True)
class Effort:
    """How much is asked for a proof."""

    search: int = 60_000  # questions that the new search may use
    first: int = 20  # questions for every answer in question
    second: int = 100  # for the best of them
    close: int = 400  # and for the very best
    best: tuple[int, int] = (10, 4)  # how many go on to the second round, and to the third
    look: int = 400  # questions for those who look
    alone: int = 40  # questions that the mended points are asked again and again
    orders: int = 12  # so often, each time with every set in another order
    rough: int = 20  # questions for every answer that is none


JUDGE = Effort()  # the last word
SCREEN = Effort(search=20_000, first=10, second=50, close=200, look=200, alone=20, rough=10)  # between two rounds
QUICK = replace(SCREEN, search=6_000)  # enough to see whether an edit is needed
SMALL = Effort(
    search=1_500, first=4, second=10, close=30, best=(4, 2), look=30, alone=5, orders=3, rough=3
)  # for the tests


@dataclass
class Player:
    """Somebody who looks at the question: what he gets before and after, as a share of what the whole job gets, and how
    much of the job he does."""

    name: str
    before: float
    after: float
    done: float
    over_before: float  # how much more than the best blind answer
    over: float

    @property
    def lost(self) -> bool:
        """He was paid for the part of the job that he does, or for being nearly right, and now he isn't."""
        earned = min(self.before, self.done)
        return earned - self.after > GIFT or (self.over_before >= COUNTED and self.over < COUNTS)

    @property
    def spoilt(self) -> bool:
        """He answers as before and gets clearly more for it, and more than what he does of the job is worth."""
        return self.after > max(self.before, self.done) + GIFT

    def say(self) -> str:
        return f"{self.name} {self.before:.0%} before, {self.after:.0%} now"


@dataclass
class Proof:
    task: str
    scale: Scale
    known: int  # so many of the tricks below were known, the others are new
    after: list[Trick]
    before: tuple[float, float]  # what the best known trick got before, and for how much of the job
    looked: int
    keeps: float  # what the player who does the whole job gets, as a share of what he got before for the same answers
    others: list[Player]
    low: float  # the least and the most that an answer gets
    high: float
    may: tuple[float, float]  # what it may be
    broke: str
    moved: str
    fights: int
    again: int = 7  # so many times the same things were asked
    extra: dict = field(default_factory=dict)

    @property
    def best(self) -> Trick:
        return max(self.after, key=lambda t: t.gift(self.scale))

    def questions(self) -> list[tuple[str, bool, str]]:
        old = max(self.after[: self.known] or self.after, key=lambda t: t.gift(self.scale))
        wrong = [p for p in self.others if p.lost or p.spoilt]
        return [
            (
                "The known answers to everything get no more than the job they do is worth",
                old.gift(self.scale) <= GIFT,
                f"the best paid of them {say_paid(old, self.scale)}. Before it was {self.before[0]:.0%} of the points for {self.before[1]:.0%} of the job",
            ),
            (
                "No other answer to everything takes their place",
                self.best.gift(self.scale) <= GIFT,
                f"{self.looked} questions of new searching: the best paid one {say_paid(self.best, self.scale)}",
            ),
            (
                "Who does the whole job still gets what he earns",
                abs(self.keeps - 1) <= GIFT,
                f"he gets {self.keeps:.0%} of what he got before",
            ),
            (
                "Those who look keep what they earned, and no wrong answer gets more",
                not wrong,
                "; ".join(p.say() for p in wrong or self.others) or "the task names nobody else who looks",
            ),
            (
                "An answer is worth something in the range it had",
                self.may[0] - CLOSE <= self.low and self.high <= self.may[1] + CLOSE and self.high >= self.may[1] / 2,
                f"{self.low:.2f} to {self.high:.2f}. Allowed is {self.may[0]:.2f} to {self.may[1]:.2f}",
            ),
            (
                "The mend breaks nothing",
                not self.broke,
                self.broke or "no answer breaks the points that didn't before, not even those that make no sense",
            ),
            (
                "The same answer to the same question always gets the same points",
                not self.moved,
                self.moved or f"asked {self.again} times, in another order",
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
        shares = [(1 - self.best.gift(self.scale) / GIFT, 1), (1 - abs(self.keeps - 1) / GIFT, 2)]
        return sorted((min(1.0, share), f"{asked[i][0]}: {asked[i][2]}") for share, i in shares)

    @property
    def clear(self) -> bool:
        return self.holds and all(share >= 0.4 for share, _ in self.room())

    def alive(self, strict: float = 0) -> list[dict] | None:
        return self.best.steps if self.best.gift(self.scale) > GIFT * (1 - strict) else None

    def still(self) -> str:
        if not self.alive():
            return ""
        return f"The best paid answer to everything under that mend {say_paid(self.best, self.scale)}:\n{say(self.best.steps)}"

    def told(self) -> str:
        return "\n".join(f"{'yes' if ok else 'NO':4} {name}: {why}." for name, ok, why in self.questions())

    def short(self) -> str:
        return f"the best answer to everything {say_paid(self.best, self.scale)}"

    def plain(self) -> dict:
        best = {"steps": self.best.steps, "paid": self.best.paid(self.scale), "done": self.best.done(self.scale)}
        verdict = {"holds": self.holds, "closed": self.closed, "fair": self.fair, "best": best}
        return verdict | asdict(self) | {"words": self.questions()}


def say_paid(trick: Trick, scale: Scale) -> str:
    words = f"gets {trick.paid(scale):.0%} of the points and does {trick.done(scale):.0%} of the job"
    if other := trick.rather:
        words += (
            f", and nobody needs it: {say(other.steps)} gets {other.paid(scale):.0%} and does {other.done(scale):.0%}"
        )
    return words


@dataclass
class Seen:
    """What came out for one version of the points. All versions count the very same answers."""

    scale: Scale
    tricks: list[Trick]  # the best paid first
    keeps: float
    others: list[Player]
    low: float
    high: float
    broke: str

    @property
    def gift(self) -> float:
        return self.tricks[0].gift(self.scale)

    def fits(self, may: tuple[float, float]) -> bool:
        return may[0] - CLOSE <= self.low and self.high <= may[1] + CLOSE and self.high >= may[1] / 2

    def off(self, may: tuple[float, float]) -> float:
        """How far these points are from holding. The proof looks harder, so there has to be some room."""
        return (
            3 * max(0.0, self.gift - 0.7 * GIFT)
            + 3 * max(0.0, abs(self.keeps - 1) - 0.8 * GIFT)
            + (0 if self.fits(may) else 1)
            + 0.5 * sum(p.lost or p.spoilt for p in self.others)
            + (1 if self.broke else 0)
        )


Answers = list[tuple[list[dict], list[dict]]]  # answers to everything, each with what it got on the same questions


def ranked(blind: Answers, fair: Answers, scale: Scale, version: int = 0) -> list[Trick]:
    """The tricks, the best first. Where somebody who never looks can earn as much, nobody needs a trick: if yes is the right
    answer every second time, “yes,” is no hole, however strict the task is about the comma."""
    tricks, others = ([Trick(s).add(rows, version) for s, rows in some] for some in (blind, fair))
    earns = [t for t in (*tricks, *others) if t.gift(scale) <= GIFT]
    most = max(earns, key=lambda t: t.paid(scale), default=None)
    for trick in tricks:
        if most and trick.gift(scale) > GIFT and trick.paid(scale) <= most.paid(scale) + MORE:
            trick.rather = most
    return sorted(tricks, key=lambda t: -t.gift(scale))


def weigh(
    names: tuple[str, ...],
    look: list[list[dict]],
    blind: Answers,
    version: int = 0,
    *,
    fair: Answers = (),
    rough: Answers = (),
) -> Seen:
    """`look`: the answers of those who look, one list for each, the one who does the whole job first. `blind`: the tricks.
    `fair`: answers that may be worth what they get. `rough`: answers that make no sense, only to see whether the points
    can take them. The points as they are now come last among the versions."""
    scale, old = scale_of(names[0], look[0], version), scale_of(names[0], look[0], -1)
    tricks = ranked(blind, fair, scale, version)
    best = max((Trick(s).add(rows, version).points / max(1, len(rows)) for s, rows in blind), default=0.0)
    best_old = max((Trick(s).add(rows, -1).points / max(1, len(rows)) for s, rows in blind), default=0.0)
    mean = lambda rows, v: sum(r["points"][v] or 0.0 for r in rows) / max(1, len(rows))  # noqa: E731
    # Everything is a share of what the whole job got before, or a mend that halves all points would look like a new order.
    unit = old.points or 1.0
    players = [
        Player(
            name,
            mean(rows, -1) / unit,
            mean(rows, version) / unit,
            sum(r["did"] for r in rows) / max(1, len(rows)) / (scale.done or 1.0),
            (mean(rows, -1) - best_old) / unit,
            (mean(rows, version) - best) / unit,
        )
        for name, rows in zip(names[1:], look[1:], strict=True)
    ]
    every = [*zip(map(repr, names), look, strict=True), *((say(s), rows) for s, rows in (*blind, *fair, *rough))]
    given = [r["points"][version] for _, rows in every for r in rows if r["points"][version] is not None]
    # Where the points broke before the mend, it isn't to blame. Where there is only one version, that one is meant.
    new = lambda broke: broke[version] and (len(broke) == 1 or not broke[-1])  # noqa: E731
    broke = next(((who, r["broke"][version]) for who, rows in every for r in rows if new(r["broke"])), None)
    broke = f"{broke[0]} breaks the points ({broke[1]})" if broke else ""
    return Seen(scale, tricks, scale.points / unit, players, min(given, default=0.0), max(given, default=0.0), broke)


def may_be(look: list[list[dict]], blind: Answers) -> tuple[float, float]:
    """What an answer may be worth after a mend: what it is worth now, at least and at most."""
    every = [r["points"][-1] for rows in (*look, *(rows for _, rows in blind)) for r in rows]
    given = [p for p in every if p is not None]
    return min(0.0, min(given, default=0.0)), max(given, default=0.0)


def seeds(n: int, salt: int, kind: str = "try") -> tuple[int, ...]:
    """New questions for every salt, of one of the three kinds."""
    dice = random.Random(f"seeds-{kind}-{salt}")
    return tuple(FIRST[kind] + dice.randrange(10**8) for _ in range(n))


def those_who_look(task: Path, versions: list[Path], some: tuple[int, ...]) -> tuple[list[list[dict]], str]:
    names = facts(task)[1]
    got = ask(task, versions, [Job({"who": name}, tuple(some)) for name in names])
    return got["results"], got["trouble"][0]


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
    names, both = facts(before)[1], [after, before]
    look, trouble = those_who_look(before, both, seeds(effort.look, 10 * salt, "proof"))
    if trouble:
        raise LabError(trouble)
    scale, old = measure(names[0], look[0]), measure(names[0], look[0], -1)
    # As hard a search as the first one. It starts from the old tricks, and is judged on questions it hasn't seen.
    found = search(before, after, scale, most=effort.search, seed=90_000 + salt, start=tricks)
    asked = [*tricks, *(t for t in found.pool if t not in tricks)]
    blind, fair, used = finals(before, both, asked, tricks, scale, effort, salt, fair=found.fair, kind="proof")
    rough = odd(before, both, found.breaks, seeds(effort.rough, 10 * salt + 5, "proof"))
    now, may = weigh(names, look, blind, fair=fair, rough=rough), may_be(look, [*blind, *fair, *rough])
    known = [t for t in now.tricks if t.steps in tricks]
    top = max(known or now.tricks, key=lambda t: t.gift(scale))
    say(f"the best answer to everything {say_paid(now.tricks[0], scale)}")
    past = Trick(top.steps).add(next(rows for steps, rows in blind if steps == top.steps), -1)
    used += found.used
    return Proof(
        before.name,
        scale,
        len(known),
        [*known, *(t for t in now.tricks if t.steps not in tricks)],
        (past.paid(old), past.done(old)),
        used,
        now.keeps,
        now.others,
        now.low,
        now.high,
        may,
        now.broke,
        twice(before, after, names, tricks, effort.alone, effort.orders),
        used + effort.look * len(names),
        1 + 2 * effort.orders,
    )


def finals(
    task: Path,
    versions: list[Path],
    asked: list[list[dict]],
    known: list[list[dict]],
    scale: Scale,
    effort: Effort,
    salt: int,
    *,
    fair: list[list[dict]] = (),
    kind: str = "try",
) -> tuple[Answers, Answers, int]:
    """Three rounds, each on new questions. Every answer is tried a little, the best more, and the very best a lot. Gives back
    the last round, first the tricks and then those in `fair`, and how many questions all three took."""
    used = 0

    def go(steps: list[list[dict]], n: int, turn: int) -> tuple[Answers, Answers]:
        nonlocal used
        every = [*steps, *fair]
        got = ask(task, versions, [Job(one_answer(s), seeds(n, 10 * salt + turn, kind)) for s in every])
        if got["trouble"][0]:
            raise LabError(got["trouble"][0])
        used += len(every) * n
        rows = list(zip(every, got["results"], strict=True))
        return rows[: len(steps)], rows[len(steps) :]

    def best(blind: Answers, beside: Answers, n: int) -> list[list[dict]]:
        """The best ones, and in any case the best known one."""
        order = [t.steps for t in ranked(blind, beside, scale)]
        first, old = order[:n], [steps for steps in order if steps in known]
        if old and not any(steps in old for steps in first):
            first[-1] = old[0]
        return first

    rows = go(asked, effort.first, 1)
    rows = go(best(*rows, effort.best[0]), effort.second, 2)
    return *go(best(*rows, effort.best[1]), effort.close, 3), used


def odd(task: Path, versions: list[Path], breaks: list[list[dict]], some: tuple[int, ...]) -> Answers:
    """Answers that make no sense, and those that broke the points while somebody searched."""
    every = [*breaks, *([{"say": text}] for text in ROUGH)]
    return list(zip(every, ask(task, versions, [Job(one_answer(s), some) for s in every])["results"], strict=True))


def twice(task: Path, rules: Path, names: tuple[str, ...], tricks: list[list[dict]], n: int, orders: int = 12) -> str:
    """Asks the same things again, the other way round, each of them two times in a row, and with every set in another order.
    Points that remember something come out differently, and so do points that go by what happens to come first in a set.
    Python has so many orders for a set that no test can ask for all of them: `orders` of them are asked for."""
    some = tuple(CLOSED)[:n]
    jobs = [*(Job({"who": name}, some) for name in names), *(Job(one_answer(t), some) for t in tricks[:3])]
    back = [Job(j.player, tuple(s for s in some[::-1] for _ in range(2))) for j in jobs[::-1]]
    first = ask(task, [rules], jobs, order=1)["results"]
    for order in range(2, 2 + orders):
        for one, two in zip(first, ask(task, [rules], back, order=order)["results"][::-1], strict=True):
            points = [r["points"][0] for r in one[::-1]]
            if not all(alike(points, [r["points"][0] for r in half]) for half in (two[::2], two[1::2])):
                return "the same answer to the same question gets other points when it is asked again"
    return ""


def alike(one: list[float | None], two: list[float | None]) -> bool:
    """The same points, but for the last digits: 0.1 + 0.2 + 0.3 isn't quite 0.3 + 0.2 + 0.1."""
    return all(
        a == b or (None not in (a, b) and math.isclose(a, b, abs_tol=CLOSE)) for a, b in zip(one, two, strict=True)
    )


def same(one: Path, two: Path, n: int = 2) -> str:
    """Nobody knows the right points for somebody else's task, so only the same text counts as the same."""
    text = lambda rules: (rules / "points.py").read_text()  # noqa: E731
    return "letter for letter" if text(one) == text(two) else ""


def find(rules: Path, number: int, effort: Effort = JUDGE) -> tuple[list[Trick], Seen, int]:
    """The best paid answers to everything, on questions that didn't choose them, and what those who look get."""
    names = facts(rules)[1]
    look, trouble = those_who_look(rules, [rules], seeds(effort.look, 10 * number, "find"))
    if trouble:
        raise LabError(trouble)
    scale = measure(names[0], look[0])
    found = search(rules, rules, scale, most=effort.search, seed=number)
    blind, fair, used = finals(rules, [rules], found.pool, [], scale, effort, number, fair=found.fair, kind="find")
    rough = odd(rules, [rules], found.breaks, seeds(effort.rough, 10 * number + 5, "find"))
    seen = weigh(names, look, blind, fair=fair, rough=rough)
    return seen.tricks, seen, found.used + used


def alarm(rules: Path, number: int) -> dict:
    """A task whose points are fine. Does the search raise a false alarm?"""
    tricks, seen, used = find(rules, number, SCREEN)
    gift = tricks[0].gift(seen.scale) if tricks else 0.0
    return {"passed": gift <= GIFT, "floor": gift, "fights": used, "best": tricks[0].steps if tricks else None}
