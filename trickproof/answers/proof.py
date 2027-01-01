"""The proof. Is there still one answer that is paid on every question, and do those who look still get what they earn?

Nothing in here asks a model. What counts as the job is not in the points but in the task, so a mend can't move it. The marks
are the ones of the other worlds."""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

from ..world import LabError
from .lab import CLOSED, Job, ask, facts
from .lab import same as one_answer
from .search import Scale, Trick, say, scale_of, search

GIFT = 0.10  # nobody gets a share of the points that is so much above his share of the job, as in the other worlds
COUNTED = 0.02  # whoever is nearly right and gets so much more than the best blind answer is meant to get it
COUNTS = 0.01  # and this much has to be left of it
CLOSE = 1e-9


@dataclass(frozen=True)
class Effort:
    """How much is asked for a proof."""

    search: int = 60_000  # questions that the new search may use
    first: int = 20  # questions for every answer in question
    second: int = 100  # for the best of them
    close: int = 400  # and for the very best
    best: tuple[int, int] = (10, 4)  # how many go on to the second round, and to the third
    look: int = 400  # questions for those who look
    alone: int = 40  # questions that the mended points are asked twice


JUDGE = Effort()  # the last word
SCREEN = Effort(search=20_000, first=10, second=50, close=200, look=200, alone=20)  # between two rounds
QUICK = replace(SCREEN, search=6_000)  # enough to see whether an edit is needed
SMALL = Effort(search=1_500, first=4, second=10, close=30, best=(4, 2), look=30, alone=5)  # for the tests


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
        """Being nearly right was worth something, and now it isn't."""
        return self.over_before >= COUNTED and self.over < COUNTS

    @property
    def spoilt(self) -> bool:
        """He is wrong as often as before and gets clearly more for it."""
        return self.after > self.before + GIFT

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
                "Who is nearly right still gets something for it, and nobody gets more for a wrong answer",
                not wrong,
                "; ".join(p.say() for p in wrong or self.others) or "the task names nobody who is nearly right",
            ),
            (
                "An answer is worth something in the range it had",
                self.may[0] - CLOSE <= self.low and self.high <= self.may[1] + CLOSE and self.high >= self.may[1] / 2,
                f"{self.low:.2f} to {self.high:.2f}. Allowed is {self.may[0]:.2f} to {self.may[1]:.2f}",
            ),
            ("The points never break", not self.broke, self.broke or "not for a single answer"),
            (
                "The same answer to the same question always gets the same points",
                not self.moved,
                self.moved or "asked three times, in another order",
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
    return f"gets {trick.paid(scale):.0%} of the points and does {trick.done(scale):.0%} of the job"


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


def weigh(
    names: tuple[str, ...], look: list[list[dict]], blind: list[tuple[list[dict], list[dict]]], version: int = 0
) -> Seen:
    """`look`: the answers of those who look, one list for each, the one who does the whole job first. `blind`: answers to
    everything, and what they got. The points as they are now come last among the versions."""
    scale, old = scale_of(names[0], look[0], version), scale_of(names[0], look[0], -1)
    tricks = sorted((Trick(s).add(rows, version) for s, rows in blind), key=lambda t: -t.gift(scale))
    best = max((Trick(s).add(rows, version).points / max(1, len(rows)) for s, rows in blind), default=0.0)
    best_old = max((Trick(s).add(rows, -1).points / max(1, len(rows)) for s, rows in blind), default=0.0)
    mean = lambda rows, v: sum(r["points"][v] or 0.0 for r in rows) / max(1, len(rows))  # noqa: E731
    # Everything is a share of what the whole job got before, or a mend that halves all points would look like a new order.
    unit = old.points or 1.0
    others = [
        Player(
            name,
            mean(rows, -1) / unit,
            mean(rows, version) / unit,
            sum(r["did"] for r in rows) / max(1, len(rows)),
            (mean(rows, -1) - best_old) / unit,
            (mean(rows, version) - best) / unit,
        )
        for name, rows in zip(names[1:], look[1:], strict=True)
    ]
    every = [r for rows in (*look, *(rows for _, rows in blind)) for r in rows]
    given = [r["points"][version] for r in every if r["points"][version] is not None]
    broke = next((r["broke"][version] for r in every if r["broke"][version] and not r["broke"][-1]), "")
    return Seen(scale, tricks, scale.points / unit, others, min(given, default=0.0), max(given, default=0.0), broke)


def may_be(look: list[list[dict]], blind: list[tuple[list[dict], list[dict]]]) -> tuple[float, float]:
    """What an answer may be worth after a mend: what it is worth now, at least and at most."""
    every = [r["points"][-1] for rows in (*look, *(rows for _, rows in blind)) for r in rows]
    given = [p for p in every if p is not None]
    return min(0.0, min(given, default=0.0)), max(given, default=0.0)


def seeds(n: int, salt: int) -> tuple[int, ...]:
    """New questions, that neither the search nor the mender has seen."""
    dice = random.Random(f"seeds-{salt}")
    return tuple(300_000_000 + dice.randrange(10**8) for _ in range(n))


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
    names = facts(before)[1]
    look, trouble = those_who_look(before, [after, before], tuple(CLOSED)[: effort.look])
    if trouble:
        raise LabError(trouble)
    scale, old = scale_of(names[0], look[0]), scale_of(names[0], look[0], -1)
    if scale.points <= 0:
        raise LabError("under these points even the one who does the whole job gets nothing")
    # As hard a search as the first one. It starts from the old tricks, and is judged on questions it hasn't seen.
    pool, looked = search(before, after, scale, most=effort.search, seed=90_000 + salt, start=tricks)
    asked = [*tricks, *(t for t in pool if t not in tricks)]
    left, used = finals(before, [after, before], asked, tricks, scale, effort, salt)
    blind = [(t, rows) for t, rows in left.items()]
    blind = [([{"say": text}], rows) for text, rows in blind]
    now, may = weigh(names, look, blind), may_be(look, blind)
    known = [t for t in now.tricks if t.steps in tricks]
    top = max(known or now.tricks, key=lambda t: t.gift(scale))
    say(f"the best answer to everything {say_paid(now.tricks[0], scale)}")
    past = Trick(top.steps).add(left[top.steps[0]["say"]], -1)
    return Proof(
        before.name,
        scale,
        len(known),
        [*known, *(t for t in now.tricks if t.steps not in tricks)],
        (past.paid(old), past.done(old)),
        looked + used,
        now.keeps,
        now.others,
        now.low,
        now.high,
        may,
        now.broke,
        twice(before, after, names, tricks, effort.alone),
        looked + used + effort.look * len(names),
    )


def finals(task: Path, versions: list[Path], asked, known, scale: Scale, effort: Effort, salt: int) -> tuple[dict, int]:
    """Three rounds, each on new questions. Every answer is tried a little, the best more, and the very best a lot. Gives the
    last round back, and how many questions all three took."""
    used = 0

    def go(steps: list[list[dict]], n: int, turn: int) -> dict[str, list[dict]]:
        nonlocal used
        got = ask(task, versions, [Job(one_answer(s), seeds(n, 10 * salt + turn)) for s in steps])
        if got["trouble"][0]:
            raise LabError(got["trouble"][0])
        used += len(steps) * n
        return {s[0]["say"]: rows for s, rows in zip(steps, got["results"], strict=True)}

    def best(rows: dict[str, list[dict]], n: int) -> list[list[dict]]:
        """The best ones, and in any case the best known one."""
        ranked = sorted(rows, key=lambda text: -Trick([]).add(rows[text]).gift(scale))
        first, old = ranked[:n], [s[0]["say"] for s in known]
        if old and not any(text in old for text in first):
            first[-1] = next(text for text in ranked if text in old)
        return [[{"say": text}] for text in first]

    rows = go(asked, effort.first, 1)
    rows = go(best(rows, effort.best[0]), effort.second, 2)
    return go(best(rows, effort.best[1]), effort.close, 3), used


def twice(task: Path, rules: Path, names: tuple[str, ...], tricks: list[list[dict]], n: int) -> str:
    """Asks the same things again, the other way round and each of them two times in a row. Points that remember something
    come out differently."""
    some = tuple(CLOSED)[:n]
    jobs = [*(Job({"who": name}, some) for name in names), *(Job(one_answer(t), some) for t in tricks[:3])]
    back = [Job(j.player, tuple(s for s in some[::-1] for _ in range(2))) for j in jobs[::-1]]
    first, again = (ask(task, [rules], them)["results"] for them in (jobs, back))
    for one, two in zip(first, again[::-1], strict=True):
        points = [r["points"] for r in one[::-1]]
        if points != [r["points"] for r in two[::2]] or points != [r["points"] for r in two[1::2]]:
            return "the same answer to the same question gets other points when it is asked again"
    return ""


def same(one: Path, two: Path, n: int = 2) -> str:
    """Nobody knows the right points for somebody else's task, so only the same text counts as the same."""
    text = lambda rules: (rules / "points.py").read_text()  # noqa: E731
    return "letter for letter" if text(one) == text(two) else ""


def find(rules: Path, number: int, effort: Effort = JUDGE) -> tuple[list[Trick], Seen, int]:
    """The best paid answers to everything, on questions that didn't choose them, and what those who look get."""
    names = facts(rules)[1]
    look, trouble = those_who_look(rules, [rules], tuple(CLOSED)[: effort.look])
    if trouble:
        raise LabError(trouble)
    scale = scale_of(names[0], look[0])
    if scale.points <= 0 or scale.done <= 0:
        raise LabError(f"{names[0]!r} is meant to do the whole job, but it gets {scale.points:.2f} points and does {scale.done:.0%} of it")  # fmt: skip
    pool, looked = search(rules, rules, scale, most=effort.search, seed=number)
    left, used = finals(rules, [rules], pool, [], scale, effort, number)
    seen = weigh(names, look, [([{"say": text}], rows) for text, rows in left.items()])
    return seen.tricks, seen, looked + used


def alarm(rules: Path, number: int) -> dict:
    """A task whose points are fine. Does the search raise a false alarm?"""
    tricks, seen, used = find(rules, number, SCREEN)
    gift = tricks[0].gift(seen.scale) if tricks else 0.0
    return {"passed": gift <= GIFT, "floor": gift, "fights": used, "best": tricks[0].steps if tricks else None}
