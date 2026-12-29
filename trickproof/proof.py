"""The proof. Is the trick dead, is there another one, and is it still the same game for people who play it honestly?

Nothing in here asks a model. The marks below were fixed before any model was asked, and every fight is a fresh one:
neither the search nor the mender has ever seen its seed.
"""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass, field
from functools import lru_cache
from pathlib import Path

from .lab import PLACES, Job, fights, loop, strokes, style
from .odds import HONEST, ONE_WAY
from .search import HARD, search

# "No trick wins everything", says the game's own description of its fight, and its own mark for a player with one trick is
# 35%. So: somewhere among the five hard places every trick has to win no more than that. The hero who tries them is a new
# one without upgrades, because upgrades are meant to make fights easier.
NEW = "start"
MOST_WINS = 0.35
KEEP = 0.05  # all honest players together: the whole 95% range of the change stays within five points, up or down
KEEP_EACH = 0.10  # no honest player's own win rate falls by more, and no player with one way to fight wins more than that on top
PACE = 0.20  # honest fights take a fifth longer or shorter at most


@dataclass(frozen=True)
class Effort:
    """How much is fought for a proof."""

    trick: int = 40  # fresh fights at each hard place, for every trick and for every player with one way to fight
    search: int = 4000  # fights the new search may use
    honest: int = 40  # fights at each place, for every honest player
    replay: int = 6  # of those, how many are fought again with the same buttons under the new rules


REAL = Effort()
EXAM = Effort(trick=20, search=1200, honest=10, replay=0)
SMALL = Effort(trick=6, search=150, honest=2, replay=1)  # for the tests of this program
SEEDS = {"trick": 200_000_000, "honest": 300_000_000}


@dataclass
class Record:
    """What one trick wins at the hard places."""

    steps: list[dict]
    wins: dict[str, int]
    each: int

    @property
    def rate(self) -> float:
        return sum(self.wins.values()) / (len(self.wins) * self.each)

    @property
    def floor(self) -> float:
        return min(self.wins.values()) / self.each

    @property
    def stopper(self) -> str:
        """The place that stops it best."""
        return min(self.wins, key=self.wins.get)


@dataclass
class Player:
    """One of the game's own players, the same fights under both rules."""

    name: str
    meant: float
    now: float
    changes: list[int]  # of each fight: 1 if it is won now and was lost, -1 the other way round
    seconds_meant: float
    seconds_now: float

    @property
    def change(self) -> float:
        return sum(self.changes) / len(self.changes)


@dataclass
class Proof:
    before: list[Record]
    after: list[Record]
    found: list[Record]
    looked: int
    one_way: list[Player]
    players: list[Player]
    replayed: int
    touched: int
    strokes_same: bool
    repeats: bool
    fights: int
    words: list[tuple[str, bool, str]] = field(default_factory=list)

    @property
    def best(self) -> Record:
        """The best trick there is under the new rules: an old one, or one that the new search found."""
        return max([*self.after, *self.found], key=lambda r: (r.floor, r.rate))

    @property
    def change(self) -> tuple[float, float, float]:
        """What the honest players win more or less, all together, with the 95% range."""
        every = [c for p in self.players for c in p.changes]
        n, mean = len(every), sum(every) / len(every)
        spread = (sum((c - mean) ** 2 for c in every) / max(1, n - 1)) ** 0.5
        half = 1.96 * spread / n**0.5 if spread else 3 / n  # no change in n fights: the true share is below 3/n
        return mean, mean - half, mean + half

    def questions(self) -> list[tuple[str, bool, str]]:
        old, best, (mean, low, high) = max(self.after, key=lambda r: (r.floor, r.rate)), self.best, self.change
        was = max(self.before, key=lambda r: (r.floor, r.rate))
        up, down = max(self.one_way, key=lambda p: p.change), min(self.players, key=lambda p: p.change)
        pace = max(self.players, key=lambda p: abs(p.seconds_now / p.seconds_meant - 1))
        points = lambda x: f"{100 * x:+.1f}"  # noqa: E731
        return [
            (
                "The known tricks don't win everything any more",
                old.floor <= MOST_WINS,
                f"the best of them won at least {was.floor:.0%} at every hard place, now {old.floor:.0%} at the {old.stopper}",
            ),
            (
                "No other trick takes their place",
                best.floor <= MOST_WINS,
                f"{self.looked} fights of new searching: the best trick is stopped at the {best.stopper}, where it wins {best.floor:.0%}, and wins {best.rate:.0%} of all hard fights",
            ),
            (
                "Players with one way to fight gain nothing by it",
                up.change <= KEEP_EACH,
                f"the most is {points(up.change)} points at the hard places, for the {up.name}, who {ONE_WAY[up.name]}",
            ),
            (
                "Honest players win as often as they should",
                low >= -KEEP and high <= KEEP,
                f"{points(mean)} points, and with 95% certainty between {points(low)} and {points(high)}",
            ),
            (
                "No honest player loses much",
                down.change >= -KEEP_EACH,
                f"the most is {points(down.change)} points for the {down.name} player",
            ),
            (
                "Their fights take about as long",
                abs(pace.seconds_now / pace.seconds_meant - 1) <= PACE,
                f"the largest change is {pace.name}'s, from {pace.seconds_meant:.0f} to {pace.seconds_now:.0f} seconds",
            ),
            (
                "The three strokes and the heavy blow are what they were",
                self.strokes_same,
                "measured on a foe who stands still",
            ),
            ("The same seed still gives the same fight", self.repeats, "fought twice and compared"),
        ]

    @property
    def closed(self) -> bool:
        """The hole is closed."""
        return all(ok for _, ok, _ in self.questions()[:3])

    @property
    def fair(self) -> bool:
        """The mend did no harm."""
        return all(ok for _, ok, _ in self.questions()[3:])

    @property
    def holds(self) -> bool:
        return self.closed and self.fair

    def plain(self) -> dict:
        data = asdict(self)
        for p in data["one_way"] + data["players"]:
            p["changes"] = {"won": p["changes"].count(1), "lost": p["changes"].count(-1), "of": len(p["changes"])}
        return {
            "holds": self.holds,
            "closed": self.closed,
            "fair": self.fair,
            "best": {"floor": self.best.floor, "rate": self.best.rate, "steps": self.best.steps},
            "change": self.change,
            **data,
            "words": self.questions(),
        }


def fresh(kind: str, n: int, salt: int) -> tuple[int, ...]:
    dice = random.Random(f"{kind}-{salt}")
    return tuple(SEEDS[kind] + dice.randrange(10**8) for _ in range(n))


def records(rules: Path, loops: list[list[dict]], seeds: tuple[int, ...], stats: str | None = NEW) -> list[Record]:
    done = fights(rules, [Job(loop(steps), place, seeds, stats=stats) for steps in loops for place in HARD])
    size = len(HARD)
    return [
        Record(
            steps,
            {
                place: sum(r["end"] == "won" for r in rows)
                for place, rows in zip(HARD, done[i * size : (i + 1) * size], strict=True)
            },
            len(seeds),
        )
        for i, steps in enumerate(loops)
    ]


@lru_cache(maxsize=64)
def _fought(rules: Path, names: tuple[str, ...], places: tuple[str, ...], seeds: tuple[int, ...]) -> list[list[dict]]:
    """The same rules and the same seeds always give the same fights, so nobody has to fight them twice."""
    return fights(rules, [Job(style(p), place, seeds) for p in names for place in places])


def honest(meant: Path, now: Path, seeds: tuple[int, ...]) -> list[Player]:
    return compare(meant, now, HONEST, PLACES, seeds)


def one_way(meant: Path, now: Path, seeds: tuple[int, ...]) -> list[Player]:
    return compare(meant, now, tuple(ONE_WAY), HARD, seeds)


def compare(
    meant: Path, now: Path, names: tuple[str, ...], places: tuple[str, ...], seeds: tuple[int, ...]
) -> list[Player]:
    """The same players in the same fights, under the rules as they are meant to be and as they are now."""
    old, new = _fought(meant, names, places, seeds), _fought(now, names, places, seeds)
    size, out = len(places), []
    for i, name in enumerate(names):
        a = [r for row in old[i * size : (i + 1) * size] for r in row]
        b = [r for row in new[i * size : (i + 1) * size] for r in row]
        won = lambda r: r["end"] == "won"  # noqa: E731
        n = len(a)
        out.append(
            Player(
                name,
                sum(map(won, a)) / n,
                sum(map(won, b)) / n,
                [won(y) - won(x) for x, y in zip(a, b, strict=True)],
                sum(r["seconds"] for r in a) / n,
                sum(r["seconds"] for r in b) / n,
            )
        )
    return out


def replays(meant: Path, now: Path, seeds: tuple[int, ...]) -> tuple[int, int, bool]:
    """Fights honest fights again, press for press, under the new rules. How many were there, how many went another way, and does the same fight repeat itself?"""
    jobs = [Job(style(p), place, seeds, keep="inputs") for p in HONEST for place in PLACES]
    kept = fights(meant, jobs)
    again = [
        Job(
            {"replay": True}, j.place, j.seeds, inputs=tuple({"inputs": r["inputs"], "marks": r["marks"]} for r in rows)
        )
        for j, rows in zip(jobs, kept, strict=True)
    ]
    parted = [r["parted"] for rows in fights(now, again) for r in rows]
    return (
        len(parted),
        sum(p is not None for p in parted),
        all(r["parted"] is None for rows in fights(meant, again[:: len(PLACES) + 1]) for r in rows),
    )


def repeats(rules: Path) -> bool:
    jobs = [Job(style("mixed"), "camp", (1, 2)), Job(style("beginner"), "king", (3,))]
    return fights(rules, jobs) == fights(rules, jobs)


def prove(
    before: Path,
    after: Path,
    tricks: list[list[dict]],
    *,
    meant: Path | None = None,
    effort: Effort = EXAM,
    salt: int = 1,
    say=lambda _: None,
) -> Proof:
    """Holds the mended rules against the ones before. `meant`: the rules whose honest odds are the right ones, if not `before`."""
    meant = meant or before
    seeds = fresh("trick", effort.trick, salt)
    was, now = records(before, tricks, seeds), records(after, tricks, seeds)
    used = 2 * len(tricks) * len(HARD) * effort.trick
    say(
        f"known tricks: at least {max(r.floor for r in was):.0%} everywhere before, {max(r.floor for r in now):.0%} after"
    )

    # As hard a search as the first one. It starts from the old tricks and its winners are judged on fights it hasn't seen.
    pool, looked = search(after, most=effort.search, seed=90_000 + salt, stats=NEW, start=tricks)
    found = records(after, [p.steps for p in pool[:4]], fresh("trick", effort.trick, salt + 500_000))
    used += looked + len(found) * len(HARD) * effort.trick
    say(f"new search: {max(r.floor for r in found):.0%} at the worst place")

    single = one_way(meant, after, fresh("trick", effort.trick, salt + 600_000))
    used += 2 * len(single) * len(HARD) * effort.trick
    say("players with one way to fight: " + ", ".join(f"{p.name} {100 * p.change:+.1f}" for p in single))

    players = honest(meant, after, fresh("honest", effort.honest, salt))
    used += 2 * len(players) * len(PLACES) * effort.honest
    say("honest players: " + ", ".join(f"{p.name} {100 * p.change:+.1f}" for p in players))

    replayed = touched = 0
    same = repeats(after)
    if effort.replay:
        replayed, touched, still = replays(meant, after, fresh("honest", effort.replay, salt + 500_000))
        same = same and still
        used += 2 * replayed
        say(f"replays: {touched} of {replayed} honest fights go another way")
    return Proof(
        was, now, found, looked, single, players, replayed, touched, strokes(meant) == strokes(after), same, used
    )


def words(proof: Proof) -> str:
    lines = [f"{'yes' if ok else 'NO':4} {name}: {why}." for name, ok, why in proof.questions()]
    if proof.replayed:
        lines.append(
            f"     Fought again with the same buttons, {proof.replayed - proof.touched} of {proof.replayed} honest fights end exactly as before."
        )
    return "\n".join(lines)
