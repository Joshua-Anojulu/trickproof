"""The proof. Is the trick dead, is there another one, and is it still the same game for people who play it honestly?

Nothing in here asks a model. The marks below were fixed before a model sat the exam, and tricks are judged in fresh
fights: neither the search nor the mender has ever seen their seeds.
"""

from __future__ import annotations

import json
import random
from dataclasses import asdict, dataclass, field, replace
from functools import cache
from pathlib import Path

from ..world import ROOT
from . import kept
from .lab import MAY_CHANGE, PLACES, Job, fights, loop, strokes, style
from .odds import HONEST, ONE_WAY
from .say import say_trick, say_wins
from .search import HARD, search

# "No trick wins everything", says the game's own description of its fight, and its own mark for a player with one trick is
# 35%. So: somewhere among the five hard places every trick has to win no more than that. The hero who tries them is a new
# one without upgrades, because upgrades are meant to make fights easier.
NEW = "start"
MOST_WINS = 0.35
KEEP = 0.05  # all honest players together: the whole 95% range of the change stays within five points, up or down
KEEP_EACH = 0.10  # no honest player's own win rate falls by more, and no player with one way to fight wins more than that on top
PACE = 0.20  # honest fights take a fifth longer or shorter at most
CLOSE = 5  # points: so near to the best answer to a blow, another one is as good


@dataclass(frozen=True)
class Effort:
    """How much is fought for a proof."""

    search: int = 4000  # fights the new search may use
    first: int = 5  # for every trick in question, at each hard place
    second: int = 16  # for the best of them
    close: int = 200  # and for the very best, at the place that stops them
    best: tuple[int, int] = (16, 6)  # how many go on to the second round, and to the third
    one_way: int = 40  # at each hard place, for every player with one way to fight
    honest: int = 40  # at each place, for every honest player
    replay: int = 0  # honest fights at each place that are fought again with the same buttons under the new rules
    answers: int = 100  # how often each answer to each blow of a foe is tried


JUDGE = Effort()  # the last word
SCREEN = Effort(
    search=700, first=3, second=10, close=80, best=(14, 5), one_way=20, honest=20, answers=30
)  # between two rounds
QUICK = replace(SCREEN, search=300, first=2, second=8)  # enough to see whether an edit is needed
SMALL = Effort(
    search=50, first=1, second=3, close=40, best=(6, 2), one_way=4, honest=4, replay=1, answers=4
)  # for the tests
SEEDS = {"trick": 200_000_000, "honest": 300_000_000}


@dataclass
class Record:
    """What one trick wins at the hard places."""

    steps: list[dict]
    wins: dict[str, int]
    of: dict[str, int]
    at: str = ""  # the place that stops it best, if it was looked for in fights of its own

    def share(self, place: str) -> float:
        return self.wins[place] / self.of[place]

    @property
    def rate(self) -> float:
        return sum(map(self.share, self.wins)) / len(self.wins)

    @property
    def stopper(self) -> str:
        """The place that stops it best."""
        return self.at or min(self.wins, key=self.share)

    @property
    def floor(self) -> float:
        return self.share(self.stopper)


def best_first(seen: list[Record]) -> list[Record]:
    return sorted(seen, key=lambda r: (-r.floor, -r.rate))


@dataclass
class Player:
    """One of the game's own players, the same fights under both rules. Every place counts the same."""

    name: str
    meant: float
    now: float
    changes: dict[
        str, list[int]
    ]  # at each place, of each fight: 1 if it is won now and was lost, -1 the other way round
    seconds_meant: float
    seconds_now: float
    lost_meant: float  # health a fight costs him, 1 is all he has
    lost_now: float

    @property
    def change(self) -> float:
        return mean([mean(c) for c in self.changes.values()])


def mean(numbers: list[float]) -> float:
    return sum(numbers) / len(numbers)


@dataclass
class Proof:
    known: int  # so many of the records below are of known tricks, the others are new
    after: list[Record]
    looked: int
    one_way: list[Player]
    players: list[Player]
    replayed: int
    touched: int
    strokes_same: bool
    repeats: bool
    fights: int
    swapped: list[str] = field(default_factory=list)  # blows whose right answer isn't the right one any more

    @property
    def best(self) -> Record:
        """The best trick there is under the new rules: an old one, or one that the new search found."""
        return best_first(self.after)[0]

    @property
    def change(self) -> tuple[float, float, float]:
        """What the honest players win more or less, all together, with the 95% range."""
        cells = [c for p in self.players for c in p.changes.values()]
        middle = mean([mean(c) for c in cells])
        spread = sum(sum((x - mean(c)) ** 2 for x in c) / max(1, len(c) - 1) / len(c) for c in cells)
        n = sum(map(len, cells))
        half = (
            1.96 * spread**0.5 / len(cells) if spread else 3 / n
        )  # no change in n fights: the true share is below 3/n
        return middle, middle - half, middle + half

    def questions(self) -> list[tuple[str, bool, str]]:
        old, best, (middle, low, high) = best_first(self.after[: self.known])[0], self.best, self.change
        up, down = max(self.one_way, key=lambda p: p.change), min(self.players, key=lambda p: p.change)
        pace = max(self.players, key=lambda p: abs(p.seconds_now / p.seconds_meant - 1))
        points = lambda x: f"{100 * x:+.1f}"  # noqa: E731
        return [
            (
                "The known tricks don't win everything any more",
                old.floor <= MOST_WINS,
                f"the best of them wins {old.floor:.0%} at the {old.stopper}, which stops it best",
            ),
            (
                "No other trick takes their place",
                best.floor <= MOST_WINS,
                f"{self.looked} fights of new searching and of the toughest tricks so far: the best one is stopped at the {best.stopper}, where it wins {best.floor:.0%}, and wins {best.rate:.0%} of all hard fights",
            ),
            (
                "Players with one way to fight gain nothing by it",
                up.change <= KEEP_EACH,
                f"the most is {points(up.change)} points at the hard places, for the {up.name}, who {ONE_WAY[up.name]}",
            ),
            (
                "Honest players win as often as they should",
                low >= -KEEP and high <= KEEP,
                f"{points(middle)} points, and with 95% certainty between {points(low)} and {points(high)}",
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
                "The right answer to each blow of a foe is still the right one",
                not self.swapped,
                "; ".join(self.swapped) or "tried one by one, on one foe with one blow",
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

    def room(self) -> list[tuple[float, str]]:
        """How far each answer stays away from its mark, as a share of the mark, the closest first. 0: right at it."""
        (_, low, high), asked = self.change, self.questions()
        pace = max(abs(p.seconds_now / p.seconds_meant - 1) for p in self.players)
        shares = [
            (1 - self.best.floor / MOST_WINS, 1),
            (1 - max(p.change for p in self.one_way) / KEEP_EACH, 2),
            (1 - max(-low, high) / KEEP, 3),
            (1 + min(p.change for p in self.players) / KEEP_EACH, 4),
            (1 - pace / PACE, 5),
        ]
        return sorted((share, f"{asked[i][0]}: {asked[i][2]}") for share, i in shares)

    @property
    def clear(self) -> bool:
        """It holds, and no answer is near its mark. Another proof of this size would say the same."""
        _, low, high = self.change
        return (
            self.holds
            and self.best.floor <= MOST_WINS - 0.15
            and -0.8 * KEEP <= low <= high <= 0.8 * KEEP
            and max(p.change for p in self.one_way) <= KEEP_EACH / 2
            and min(p.change for p in self.players) >= -KEEP_EACH / 2
        )

    def alive(self, strict: float = 0) -> list[dict] | None:
        """The best trick, if it wins more than it may. `strict`: this share of the mark less."""
        return self.best.steps if self.best.floor > MOST_WINS * (1 - strict) else None

    def still(self) -> str:
        won = f"The best trick under that mend wins {say_wins(self.best)}:\n{say_trick(self.best.steps)}"
        return won if self.alive() else ""

    def told(self) -> str:
        return words(self)

    def short(self) -> str:
        return f"best trick {self.best.floor:.0%} at its worst place, honest players {100 * self.change[0]:+.1f}"

    def plain(self) -> dict:
        data = asdict(self)
        for p in data["one_way"] + data["players"]:
            every = [x for c in p["changes"].values() for x in c]
            p["changes"] = {"won": every.count(1), "lost": every.count(-1), "of": len(every)}
        return {
            "holds": self.holds,
            "closed": self.closed,
            "fair": self.fair,
            "best": {
                "floor": self.best.floor,
                "at": self.best.stopper,
                "rate": self.best.rate,
                "steps": self.best.steps,
            },
            "change": self.change,
            **data,
            "words": self.questions(),
        }


def swapped(meant: dict[str, dict[str, float]], now: dict[str, dict[str, float]]) -> list[str]:
    """The game teaches one answer to each blow: jump over the sweep, step back from the bash. Which lessons are wrong now?"""
    out = []
    for blow, was in meant.items():
        right = [a for a, points in was.items() if points >= max(was.values()) - CLOSE]
        best = max(now[blow], key=now[blow].get)
        if max(now[blow][a] for a in right) < now[blow][best] - CLOSE:
            out.append(
                f"{blow}: {' or '.join(right)} was right, now {best} is worth {now[blow][best]:.0f} points and {right[0]} {now[blow][right[0]]:.0f}"
            )
    return out


def fresh(kind: str, n: int, salt: int) -> tuple[int, ...]:
    dice = random.Random(f"{kind}-{salt}")
    return tuple(SEEDS[kind] + dice.randrange(10**8) for _ in range(n))


def records(
    rules: Path,
    loops: list[list[dict]],
    seeds: tuple[int, ...],
    *,
    stats: str | None = NEW,
    places: tuple[str, ...] = HARD,
) -> list[Record]:
    done = iter(fights(rules, [Job(loop(steps), place, seeds, stats=stats) for steps in loops for place in places]))
    return [
        Record(
            steps, {p: sum(r["end"] == "won" for r in next(done)) for p in places}, dict.fromkeys(places, len(seeds))
        )
        for steps in loops
    ]


@cache
def toughest() -> list[list[dict]]:
    """Forty tricks that did best in one version of the rules or another. Every new mend has to stand up to all of them:
    a search of some thousand fights can miss what an earlier one found."""
    return json.loads((ROOT / "exam" / "toughest.json").read_text())


def finals(
    rules: Path, known: list[list[dict]], new: list[list[dict]], effort: Effort, salt: int
) -> tuple[list[Record], int]:
    """Three rounds, each in new fights. All tricks fight a little and the best ones more. The very best then fight on
    at the place where they do worst, because one place that stops a trick is enough. Only if it wins there as well does it
    go on to the next one. Returns them with the known tricks first, and how many fights it took."""
    tricks = [*known, *(t for t in new if t not in known)]
    first = records(rules, tricks, fresh("trick", effort.first, salt + 500_000))
    used, middling = len(tricks) * len(HARD) * effort.first, lambda r: -(r.floor + r.rate)
    second = records(
        rules, _some(first, known, effort.best[0], middling), fresh("trick", effort.second, salt + 510_000)
    )
    used += len(second) * len(HARD) * effort.second
    chosen = _some(second, known, effort.best[1], middling)
    last = [r for r in second if r.steps in chosen]
    going, seeds = list(last), fresh("trick", effort.close, salt + 520_000)
    order = {id(r): sorted(HARD, key=r.share) for r in last}
    for n in range(len(HARD)):
        jobs = [Job(loop(r.steps), order[id(r)][n], seeds, stats=NEW) for r in going]
        used, on = used + len(jobs) * effort.close, []
        for r, job, rows in zip(going, jobs, fights(rules, jobs), strict=True):
            r.wins[job.place], r.of[job.place] = sum(x["end"] == "won" for x in rows), len(rows)
            if not r.at or r.share(job.place) < r.share(r.at):
                r.at = job.place
            if r.share(job.place) > MOST_WINS:
                on.append(r)
        going = on
        if not going:
            break
    last.sort(key=lambda r: r.steps not in known)
    return last, used


def _some(seen: list[Record], known: list[list[dict]], most: int, key) -> list[list[dict]]:
    """The best ones, and in any case the best known one."""
    ranked = sorted(seen, key=key)
    chosen = [r.steps for r in ranked[:most]]
    if known and not any(s in known for s in chosen):
        chosen[-1] = next(r.steps for r in ranked if r.steps in known)
    return chosen


def honest(meant: Path, now: Path, seeds: tuple[int, ...]) -> list[Player]:
    return compare(meant, now, HONEST, PLACES, seeds)


def one_way(meant: Path, now: Path, seeds: tuple[int, ...]) -> list[Player]:
    return compare(meant, now, tuple(ONE_WAY), HARD, seeds)


def compare(
    meant: Path, now: Path, names: tuple[str, ...], places: tuple[str, ...], seeds: tuple[int, ...]
) -> list[Player]:
    """The same players in the same fights, under the rules as they are meant to be and as they are now.

    Where somebody is meant to win every fight, or none, a quarter of the fights shows whether that has changed."""
    cells = [(name, place) for name in names for place in places]
    won = lambda r: r["end"] == "won"  # noqa: E731
    old = kept.fights(meant, [Job(style(name), place, seeds) for name, place in cells])
    old = [rows if 0 < sum(map(won, rows)) < len(rows) else rows[: -(-len(rows) // 4)] for rows in old]
    if now == meant:
        new = old
    else:
        new = fights(now, [Job(style(n), p, seeds[: len(rows)]) for (n, p), rows in zip(cells, old, strict=True)])
    out = []
    for i, name in enumerate(names):
        a, b = (rows[i * len(places) : (i + 1) * len(places)] for rows in (old, new))
        over = lambda rows, what: mean([mean([what(r) for r in cell]) for cell in rows])  # noqa: E731
        out.append(
            Player(
                name,
                over(a, won),
                over(b, won),
                {
                    p: [won(y) - won(x) for x, y in zip(was, is_, strict=True)]
                    for p, was, is_ in zip(places, a, b, strict=True)
                },
                over(a, lambda r: r["seconds"]),
                over(b, lambda r: r["seconds"]),
                over(a, lambda r: r["lost"]),
                over(b, lambda r: r["lost"]),
            )
        )
    return out


def fought(players: list[Player]) -> int:
    return sum(len(c) for p in players for c in p.changes.values())


def replays(meant: Path, now: Path, seeds: tuple[int, ...]) -> tuple[int, int, bool]:
    """Fights honest fights again, press for press, under the new rules. How many were there, how many went another way, and does the same fight repeat itself?"""
    jobs = [Job(style(p), place, seeds, keep="inputs") for p in HONEST for place in PLACES]
    done = fights(meant, jobs)
    again = [
        Job(
            {"replay": True}, j.place, j.seeds, inputs=tuple({"inputs": r["inputs"], "marks": r["marks"]} for r in rows)
        )
        for j, rows in zip(jobs, done, strict=True)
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
    effort: Effort = SCREEN,
    salt: int = 1,
    say=lambda _: None,
) -> Proof:
    """Holds the mended rules against the ones before. `meant`: the rules whose honest odds are the right ones, if not `before`."""
    meant = meant or before
    # As hard a search as the first one. It starts from the old tricks. Its winners and the forty toughest tricks from all
    # versions so far are judged on fights that the search hasn't seen.
    pool, looked = search(after, most=effort.search, seed=90_000 + salt, stats=NEW, start=tricks)
    left, used = finals(after, tricks, [*(p.steps for p in pool[:6]), *toughest()], effort, salt)
    looked, used = looked + used, looked + used
    say(f"the best trick wins {best_first(left)[0].floor:.0%} at the place that stops it best")

    # Which fights these are is always the same, so that the ones under the right rules have to be fought only once.
    single = one_way(meant, after, fresh("honest", effort.one_way, 1))
    say("players with one way to fight: " + ", ".join(f"{p.name} {100 * p.change:+.1f}" for p in single))
    players = honest(meant, after, fresh("honest", effort.honest, 2))
    say("honest players: " + ", ".join(f"{p.name} {100 * p.change:+.1f}" for p in players))
    used += fought(single) + fought(players)

    replayed = touched = 0
    same = repeats(after)
    if effort.replay:
        replayed, touched, still = replays(meant, after, fresh("honest", effort.replay, 3))
        same = same and still
        used += 2 * replayed
        say(f"replays: {touched} of {replayed} honest fights go another way")
    wrong = [] if after == meant else swapped(kept.answers(meant, effort.answers), kept.answers(after, effort.answers))
    say("answers: " + ("; ".join(wrong) or "all as they were"))
    known = sum(r.steps in tricks for r in left)
    return Proof(
        known, left, looked, single, players, replayed, touched, strokes(meant) == strokes(after), same, used, wrong
    )


def sample(n: int) -> list[Job]:
    """Some fights of everybody, to see whether two sets of rules play the same."""
    return [
        *(Job(loop(t), place, fresh("trick", n, 90_000_001), stats=NEW) for t in toughest()[:14] for place in HARD),
        *(Job(style(p), place, fresh("honest", n, 8)) for p in HONEST for place in PLACES),
    ]


def same(one: Path, two: Path, n: int = 2) -> str:
    """Are these the same rules? "letter for letter", "fight for fight" in some hundred fights, or "" if they aren't.
    An exam knows the right rules. A mend that gives them back needs no proof, because they were held against it once."""
    if all((one / "game" / f).read_bytes() == (two / "game" / f).read_bytes() for f in MAY_CHANGE):
        return "letter for letter"
    right = kept.fights(two, sample(n))
    mine = [[{k: r[k] for k in kept.KEYS} for r in rows] for rows in fights(one, sample(n))]
    return "fight for fight" if mine == right else ""


def words(proof: Proof) -> str:
    lines = [f"{'yes' if ok else 'NO':4} {name}: {why}." for name, ok, why in proof.questions()]
    was, now = (sum(getattr(p, k) for p in proof.players) for k in ("lost_meant", "lost_now"))
    lines.append(f"     A fight costs honest players {100 * (now / was - 1):+.0f}% health.")
    if proof.replayed:
        lines.append(
            f"     Fought again with the same buttons, {proof.replayed - proof.touched} of {proof.replayed} honest fights end exactly as before."
        )
    return "\n".join(lines)
