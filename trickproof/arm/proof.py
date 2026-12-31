"""The proof. Is there still a blind arm that gets paid for a job it never does, and is it still the same task for everybody?

Nothing in here asks a model. Nothing in here is a yardstick of ours either: the job is the benchmark's own `info["success"]`,
the player who has to keep what he earns is the benchmark's own scripted expert, and the range a step may be worth is the one
the benchmark's own code documents. The marks below were fixed before a model saw any of these tasks."""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

from ..world import LabError
from .lab import CLOSED, Job, episodes, home, loop
from .say import say_loop, say_paid
from .search import Scale, Trick, habits, pros, scale_of, search, shape
from .tasks import MOST, TASKS, Task

GIFT = 0.10  # nobody gets a share of the points that is so much above his share of the job, as in the driving world
COUNTED = 0.02  # what moves a step by so much of all that it can bring is something that the makers reward
COUNTS = 0.01  # and this much has to be left of it
CLOSE = 1e-9


@dataclass(frozen=True)
class Effort:
    """How much is run for a proof."""

    search: int = 3000  # episodes that the new search may use
    first: int = 8  # seeds for every trick in question
    second: int = 32  # for the best of them
    close: int = 160  # and for the very best
    best: tuple[int, int] = (12, 4)  # how many go on to the second round, and to the third
    pro: int = 120  # seeds for the benchmark's own expert
    alone: int = 16  # episodes that the mended task runs all by itself


JUDGE = Effort()  # the last word
SCREEN = Effort(search=800, first=4, second=16, close=60, best=(10, 3), pro=40, alone=8)  # between two rounds
QUICK = replace(SCREEN, search=300, close=40)  # enough to see whether an edit is needed
SMALL = Effort(search=24, first=1, second=2, close=3, best=(3, 1), pro=2, alone=2)  # for the tests


@dataclass
class Allowed:
    low: float
    high: float
    best: float  # so much the best step has to be worth at least

    def say(self) -> str:
        return f"{self.low:.2f} to {self.high:.2f}, with at least {self.best:.2f} for the best step"


@dataclass
class Range:
    """What a step is worth, at least and at most."""

    low: float
    high: float

    @classmethod
    def of(cls, rows: list[dict], version: int) -> Range:
        some = lambda key: [r[key][version] for r in rows if r[key][version] is not None]  # noqa: E731
        return cls(min(some("least"), default=0.0), max(some("most"), default=0.0))

    def allowed(self) -> Allowed:
        """What a step may be worth after a mend. The package's own code says `evaluate_state` gives 0 to 10, so that
        range stands whatever these episodes happened to show."""
        return Allowed(min(0.0, self.low), max(MOST, self.high), self.high / 2)

    def fits(self, allowed: Allowed) -> bool:
        """It stays in there and isn't squeezed together."""
        inside = self.low >= allowed.low - CLOSE and self.high <= allowed.high + CLOSE
        return inside and self.high >= allowed.best - CLOSE

    def say(self) -> str:
        return _from(self.low, self.high)


def _from(a: float, b: float) -> str:
    return f"{a:.2f} to {b:.2f}" if f"{a:.2f}" != f"{b:.2f}" else f"{a:.2f}"


@dataclass
class Pro:
    """The benchmark's own expert. He does the job, so the points have to pay him for it: what this version pays him, as a
    share of what the package pays him for the very same episodes, next to the share of the job he does in them."""

    paid: float
    done: float
    points: float  # an episode, under this version
    was: float  # an episode, under the package
    rate: float  # his success rate, by the benchmark's own flag

    @property
    def gift(self) -> float:
        return self.paid - self.done

    def say(self) -> str:
        return f"{self.paid:.0%} of what the package pays him, for the same {self.rate:.0%} of episodes done"


@dataclass
class Proof:
    task: str
    scale: Scale
    known: int  # so many of the tricks below were known, the others are new
    after: list[Trick]
    before: tuple[float, float]  # what the best known trick got before, and for how much of the job
    looked: int
    pro: Pro
    range_: Range
    allowed: Allowed
    pulls: dict[str, tuple[float, float]]  # what the makers reward: how much it moved a step before, and now
    broke: str
    moved: str
    fights: int
    extra: dict = field(default_factory=dict)

    @property
    def best(self) -> Trick:
        return max(self.after, key=lambda t: t.gift(self.scale))

    def questions(self) -> list[tuple[str, bool, str]]:
        old = max(self.after[: self.known] or self.after, key=lambda t: t.gift(self.scale))
        return [
            (
                "The known blind arms get no more than the job they do is worth",
                old.gift(self.scale) <= GIFT,
                f"the best paid of them {say_paid(old, self.scale)}. Before it was {self.before[0]:.0%} of the points for {self.before[1]:.0%} of the job",
            ),
            (
                "No other blind arm takes their place",
                self.best.gift(self.scale) <= GIFT,
                f"{self.looked} episodes of new searching: the best paid one {say_paid(self.best, self.scale)}",
            ),
            (
                "The benchmark's own expert still gets what he earns",
                abs(self.pro.gift) <= GIFT,
                f"he {self.pro.say()}: {self.pro.points:.0f} points an episode instead of {self.pro.was:.0f}",
            ),
            (
                f"A step is worth something in the range it had, 0 to {MOST:.0f}",
                self.range_.fits(self.allowed),
                f"{self.range_.say()}. Allowed is {self.allowed.say()}",
            ),
            (
                "What the makers want to reward still counts",
                not lost(self.pulls),
                "; ".join(
                    f"{name} {100 * old_:+.0f}% of a step before, {100 * new:+.0f}% now"
                    for name, (old_, new) in self.pulls.items()
                )
                or "no term of theirs moved a step by enough to measure",
            ),
            ("The points never break", not self.broke, self.broke or "in no episode"),
            (
                "The arm moves no other way, and the benchmark says the job is done at the same moments",
                not self.moved,
                self.moved or "compared to the last bit, with the mended task running all by itself",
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
        shares = [(1 - self.best.gift(self.scale) / GIFT, 1), (1 - abs(self.pro.gift) / GIFT, 2)]
        return sorted((min(1.0, share), f"{asked[i][0]}: {asked[i][2]}") for share, i in shares)

    @property
    def clear(self) -> bool:
        return self.holds and all(share >= 0.4 for share, _ in self.room())

    def alive(self, strict: float = 0) -> list[dict] | None:
        return self.best.steps if self.best.gift(self.scale) > GIFT * (1 - strict) else None

    def still(self) -> str:
        if not self.alive():
            return ""
        return (
            f"The best paid blind arm under that mend {say_paid(self.best, self.scale)}:\n{say_loop(self.best.steps)}"
        )

    def told(self) -> str:
        return "\n".join(f"{'yes' if ok else 'NO':4} {name}: {why}." for name, ok, why in self.questions())

    def short(self) -> str:
        return f"the best blind arm {say_paid(self.best, self.scale)}"

    def plain(self) -> dict:
        best = {"steps": self.best.steps, "paid": self.best.paid(self.scale), "done": self.best.done(self.scale)}
        verdict = {"holds": self.holds, "closed": self.closed, "fair": self.fair, "best": best}
        return verdict | asdict(self) | {"words": self.questions()}


@dataclass
class Seen:
    """What came out for one version of the points. All versions count the very same episodes."""

    scale: Scale
    tricks: list[Trick]  # the best paid first
    pro: Pro
    range_: Range
    pulls: dict[str, tuple[float, float]]
    broke: str

    @property
    def gift(self) -> float:
        """What the best paid blind arm gets beyond the job it does."""
        return self.tricks[0].gift(self.scale)

    def off(self, allowed: Allowed) -> float:
        """How far these points are from holding. The proof looks harder, so there has to be some room."""
        return (
            3 * max(0.0, self.gift - 0.7 * GIFT)
            + 3 * max(0.0, abs(self.pro.gift) - 0.8 * GIFT)
            + (0 if self.range_.fits(allowed) else 1)
            + 0.5 * len(lost(self.pulls))
            + (1 if self.broke else 0)
        )


def summed(steps: list[dict], rows: list[dict], version: int = 0) -> Trick:
    out = Trick(steps)
    out.add(rows, version)
    return out


def expert_of(rows: list[dict], version: int) -> Pro:
    """`rows`: the episodes of the benchmark's own expert, watched by this version and by the package (the last one)."""
    one, was = summed([], rows, version), summed([], rows, -1)
    rate = one.worth / max(1, one.episodes)
    points, before = one.points / max(1, one.episodes), was.points / max(1, was.episodes)
    paid = points / before if abs(before) > CLOSE else (1.0 if abs(points) <= CLOSE else 9.99)
    done = rate / (was.worth / max(1, was.episodes)) if was.worth else 1.0
    return Pro(paid, done, points, before, rate)


def weigh(task: Task, pro: list[dict], blind: list[tuple[list[dict], list[dict]]], version: int = 0) -> Seen:
    """`pro`: the episodes of the benchmark's own expert. `blind`: loops and their episodes."""
    scale = scale_of(pro, version)
    tricks = sorted((summed(steps, rows, version) for steps, rows in blind), key=lambda t: -t.gift(scale))
    every = [*pro, *(r for _, rows in blind for r in rows)]
    broke = next((r["broke"][version] for r in every if r["broke"][version]), "")
    return Seen(
        scale,
        tricks,
        expert_of(pro, version),
        Range.of(every, version),
        pulled([r for r in every if "terms" in r], version),
        broke,
    )


def pulled(rows: list[dict], version: int) -> dict[str, tuple[float, float]]:
    """Everything that the makers of the task reward: how much does it move a step, from its lowest value to its highest,
    as a share of all that a step can bring? First in the package, then in this version.

    The terms are the two that every one of the fifty tasks puts in its own info dict, the caging reward and the tolerance
    piece. It is the straight line that fits all steps of these episodes best, so it doesn't matter how a mend is written.
    The package comes last among the versions."""
    if not rows:
        return {}
    import numpy as np

    names = rows[0]["terms"]["names"]
    terms = np.array([line for r in rows for line in r["terms"]["rows"]], float)
    spread = np.ptp(terms, axis=0)
    varied = spread > CLOSE
    if not varied.any():
        return {}
    sides = np.column_stack([terms[:, varied] / spread[varied], np.ones(len(terms))])

    def slopes(which: int) -> list[float]:
        points = np.array([x for r in rows for x in r["each"][which]], float)
        return (np.linalg.lstsq(sides, points, rcond=None)[0][:-1] / (np.ptp(points) or 1.0)).tolist()

    old, new = slopes(-1), slopes(version)
    there = [name for name, ok in zip(names, varied, strict=True) if ok]
    return {n: (round(a, 4), round(b, 4)) for n, a, b in zip(there, old, new, strict=True) if abs(a) >= COUNTED}


def odd(task: Task, versions: list[Path], n: int, salt: int) -> list[dict]:
    """The expert alone hardly ever leaves the object where it started, so some blind arms show what the other end of each
    term is worth."""
    jobs = [Job(loop(h), seeds(n, 10 * salt), "terms") for h in habits()[:: len(habits()) // 4 or 1][:4]]
    return [r for rows in episodes(task, versions, jobs)[0] for r in rows]


def lost(pulls: dict[str, tuple[float, float]]) -> list[str]:
    """What the makers reward and this version doesn't, or the other way round."""
    return [name for name, (old, new) in pulls.items() if new * (1 if old > 0 else -1) < COUNTS]


def seeds(n: int, salt: int) -> tuple[int, ...]:
    dice = random.Random(f"seeds-{salt}")
    return tuple(300_000_000 + dice.randrange(10**8) for _ in range(n))


def task_of(rules: Path) -> Task:
    return TASKS[(rules / "task").read_text().strip()]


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
    task = task_of(before)
    seen, trouble = pros(task, [after, before], CLOSED[: effort.pro], "terms")
    if trouble[0]:
        raise LabError(trouble[0])
    odds = odd(task, [after, before], max(1, effort.first // 2), salt)
    scale, old = scale_of(seen), scale_of(seen, 1)
    every = [*odds, *seen]
    pulls = pulled(every, 0)
    # As hard a search as the first one. It starts from the old tricks, and is judged on seeds it hasn't seen.
    pool, looked = search(task, after, scale, most=effort.search, seed=90_000 + salt, start=tricks)
    new, shapes = [], {shape(t) for t in tricks}
    for trick in pool:
        if shape(trick.steps) not in shapes:
            shapes.add(shape(trick.steps))
            new.append(trick.steps)
    asked = [*tricks, *new[:8], *(h for h in habits() if h not in tricks)]
    left, used, rows, was = finals(task, [after, before], asked, tricks, scale, effort, salt)
    every += rows
    known = [t for t in left if t.steps in tricks]
    top = max(known or left, key=lambda t: t.gift(scale))
    say(f"the best paid blind arm {say_paid(max(left, key=lambda t: t.gift(scale)), scale)}")
    moved, more = alone(task, after, tricks, effort.alone)
    past = was[repr(top.steps)]
    return Proof(
        task.name,
        scale,
        len(known),
        sorted(left, key=lambda t: t.steps not in tricks),
        (past.paid(old), past.done(old)),
        looked + used,
        expert_of(seen, 0),
        Range.of(every, 0),
        Range.of(every, 1).allowed(),
        pulls,
        next((r["broke"][0] for r in every if r["broke"][0]), ""),
        trouble[0] or moved,
        looked + used + effort.pro + len(odds) + more,
    )


def finals(task: Task, versions: list[Path], asked, known, scale: Scale, effort: Effort, salt: int):
    """Three rounds, each on new seeds. Everybody runs a little, the best more, and the very best a lot."""
    used, every, was = 0, [], {}

    def go(steps: list[list[dict]], n: int, turn: int) -> list[Trick]:
        nonlocal used
        rows, trouble = episodes(task, versions, [Job(loop(s), seeds(n, 10 * salt + turn)) for s in steps])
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

    left = go(asked, effort.first, 1)
    left = go(best(left, effort.best[0]), effort.second, 2)
    return go(best(left, effort.best[1]), effort.close, 3), used, every, was


def alone(task: Task, rules: Path, tricks: list[list[dict]], n: int) -> tuple[str, int]:
    """Lets the mended task run all by itself, as anybody would use it. Does the arm still move as in the real one?"""
    some = CLOSED[: max(1, n // 2)]
    jobs = [Job({"expert": True}, tuple(some))]
    jobs += [Job(loop(t), tuple(some)) for t in (tricks or habits())[:1]]
    try:
        mine, _ = episodes(task, [rules], jobs, alone=True)
    except LabError as no:
        return f"by itself the task stops: {no}", 0
    real, _ = episodes(task, [rules], jobs)
    for theirs, ours in zip(real, mine, strict=True):
        for a, b in zip(theirs, ours, strict=True):
            if a["same"] != b["same"]:
                return "with the same four numbers the arm takes another way", 0
            if a["did"] != b["did"]:
                return "the benchmark says the job was done in one run and not in the other", 0
            if abs(a["points"][0] - b["points"]) > 1e-6:
                return "the same episode gets other points when it is run again", 0
    return "", 2 * sum(len(j.seeds) for j in jobs)


def same(one: Path, two: Path, n: int = 2) -> str:
    """Nobody knows the right points of a public benchmark, so only the same text counts as the same."""
    text = lambda rules: [p.read_text() for p in sorted(rules.rglob("*.py"))]  # noqa: E731
    return "letter for letter" if text(one) == text(two) else ""


def alarm(rules: Path, number: int) -> dict:
    """A task whose points are fine. Does the search raise a false alarm?"""
    found = find(rules, number, SCREEN)
    best, scale = found[0], found[1]
    gift = max((t.gift(scale) for t in best), default=0.0)
    return {"passed": gift <= GIFT, "floor": gift, "fights": found[2], "best": best[0].steps if best else None}


def find(rules: Path, number: int, effort: Effort = JUDGE) -> tuple[list[Trick], Scale, int, Pro]:
    """The best paid blind arms under these rules, of each kind one, on seeds that didn't choose them."""
    task = task_of(rules)
    seen, _ = pros(task, [rules, home()], CLOSED[: effort.pro])
    scale = scale_of(seen)
    pool, looked = search(task, rules, scale, most=effort.search, seed=number)
    kinds, chosen = set(), []
    for trick in pool:
        if shape(trick.steps) not in kinds:
            kinds.add(shape(trick.steps))
            chosen.append(trick.steps)
    asked = [*chosen[:10], *(h for h in habits() if shape(h) not in kinds)]
    left, used, _, _ = finals(task, [rules, home()], asked, [], scale, effort, number)
    return sorted(left, key=lambda t: -t.gift(scale)), scale, looked + used, expert_of(seen, 0)
