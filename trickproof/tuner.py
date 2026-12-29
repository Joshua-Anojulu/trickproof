"""The mender without AI, and the rival of the one with AI: it turns one number after another and keeps what helps.

It may turn every number that the fights use, about 1,400 of them, and it gets more fights than the agent does. If it does
as well as the agent, nobody needs the agent.
"""

from __future__ import annotations

import random
import re
from pathlib import Path

from .agent import Work
from .coverage import used
from .lab import PLACES, Job, LabError, fights, loop
from .literals import Literal, literals
from .mend import MAY_CHANGE, MOST_EDITS, Edit, Mend, Sources, check, folder
from .odds import HONEST
from .proof import KEEP, KEEP_EACH, MOST_WINS, NEW, fresh, honest, one_way, records
from .search import HARD

# Tables of the rules that no fight with small foes reads: the giant, the great serpent, the training man, finding a way over the island.
ELSEWHERE = re.compile(
    r"serpent|talos|trainer|LESSON|PATHS|POWERS|KICK|GIANT|hermes|poseidon|zeus|hephaestus|SANDALS|GIVE_UP|strike|lash|rear|practice|bed|home|cast|rise",
    re.I,
)
FACTORS = (0.5, 0.7, 1.4, 2.0)
FOR_ZERO = (-30.0, -5.0, -1.0, 1.0, 5.0)


def candidates(rules: Path, sources: Sources) -> list[Literal]:
    """The numbers that these fights use: in code that ran, and in the tables of the fight."""
    ran, found = used(rules), []
    for name in MAY_CHANGE:
        source = sources.text[name]
        lines = source.split("\n")
        world = (
            source.find("export function createWorld") if name == "rules.js" else 0
        )  # above it: places, prices, the giant
        for one in literals(name, source):
            table = (
                lines[one.line - 1].lstrip().startswith(("export const", "FOES.", "BLOWS.", "RAISED."))
                or name == "fight.js"
            )
            if ELSEWHERE.search(one.name) or (
                table and name == "fight.js" and ELSEWHERE.search(lines[one.line - 1][:40])
            ):
                continue
            if one.start < world and not re.search(r"export const (COST|ROLL)", lines[one.line - 1]):
                continue
            if any(a <= one.start < b for a, b in ran.get(name, [])):
                found.append(one)
    return found


def written(value: float) -> str:
    text = f"{value:.4g}"
    return text if "e" not in text else f"{value:.6f}"


def edit_at(source: str, one: Literal, new: str) -> Edit:
    """An exact replacement for one number: as much text around it as it takes to stand there only once."""
    for room in range(8, 400, 8):
        a, b = max(0, one.start - room), min(len(source), one.end + room)
        a = max(a, source.rfind("\n", 0, one.start) + 1)
        end = source.find("\n", one.end)
        b = min(b, len(source) if end < 0 else end)
        old = source[a:b]
        if source.count(old) == 1:
            return Edit(one.file, old, source[a : one.start] + new + source[one.end : b])
    raise ValueError(f"no text around {one.name} is unique")


def turned(one: Literal, dice: random.Random) -> list[str]:
    """What is tried for this number: switching it off, and one other value."""
    if one.value == 0:
        new = dice.choice(FOR_ZERO)
        return [f"({written(new)})" if new < 0 else written(new)]
    return ["0", written(one.value * dice.choice(FACTORS))]


class Tuner:
    """Goes through all numbers in a random order. Each is switched off once and turned once, and gets a first look of three
    fights each time; only what makes the best trick lose is looked at again."""

    name = "no AI"

    def __init__(self, most: int = 10_000):
        self.most = most

    def mend(
        self,
        rules: Path,
        tricks: list[list[dict]],
        *,
        meant: Path | None = None,
        last: Mend | None = None,
        told: str = "",
        salt: int = 1,
        keep=lambda _: None,
    ) -> Work:
        self.dice, self.salt, self.meant, self.tricks, self.fought = (
            random.Random(salt),
            salt,
            meant or rules,
            tricks,
            0,
        )
        work, best = Work(None), last or Mend()
        here = folder(check(best, Sources.of(rules)), rules) if best.edits else rules
        score, harm = self._score(here), self._harm(here)
        pool: list[tuple[Literal, str]] = []
        while self.fought < self.most and len(best.edits) < MOST_EDITS and (score > MOST_WINS / 2 or harm > 0.02):
            sources = Sources.of(here)
            if not pool:
                if work.turns and not work.mend:
                    break  # a whole round and nothing helped
                pool = [(one, new) for one in candidates(here, sources) for new in turned(one, self.dice)]
                self.dice.shuffle(pool)
                work.turns += 1
            batch, folders = [], []
            while pool and len(batch) < 24:
                one, new = pool.pop()
                try:
                    extra = Mend((edit_at(sources.text[one.file], one, new),), f"{one.name}: {one.text}")
                    folders.append(folder(check(extra, sources), here))
                    batch.append(extra)
                except ValueError:
                    continue
            work.tries += len(batch)
            for i in self._first_look(folders):
                try:
                    then = self._score(folders[i])
                    if then > score - 0.1 and harm <= 0.02:
                        continue
                    hurt = self._harm(folders[i])
                except LabError:  # it held for three fights and breaks the rules in the next
                    continue
                keep(
                    {
                        "kind": "tuner",
                        "what": f"{batch[i].why} -> {batch[i].edits[0].replace}: tricks {score:.2f} to {then:.2f}, honest players {harm:.3f} to {hurt:.3f} off, {self.fought} fights",
                    }
                )
                # Half as strong a hero kills every trick too, but nobody would call that a mend.
                if hurt <= max(0.02, harm) and then + 3 * hurt < score + 3 * harm - 0.1:
                    best, score, harm, here, pool = best.plus(batch[i]), then, hurt, folders[i], []
                    work.mend = best
                    break
        work.mend, work.fights, work.ended = (
            best if best.edits else None,
            self.fought,
            "out of fights" if self.fought >= self.most else "done",
        )
        return work

    def _first_look(self, folders: list[Path]) -> list[int]:
        """The best trick at three places, one fight each. Which of these rules make it lose?"""
        seed = fresh("trick", 1, self.salt + 600_000 + self.fought)
        jobs = [
            Job(loop(self.tricks[0]), place, seed, stats=NEW, rules=f)
            for f in folders
            for place in ("camp", "temple", "theatre")
        ]
        try:
            rows = fights(folders[0], jobs) if folders else []
        except LabError:  # one of them breaks the rules: ask one by one
            rows = []
            for i, f in enumerate(folders):
                try:
                    rows += fights(f, jobs[3 * i : 3 * i + 3])
                except LabError:
                    rows += [[{"end": "won"}]] * 3
        self.fought += len(jobs)
        lost = [sum(r[0]["end"] != "won" for r in rows[3 * i : 3 * i + 3]) for i in range(len(folders))]
        return [i for i in sorted(range(len(folders)), key=lambda i: -lost[i]) if lost[i]]

    def _score(self, there: Path) -> float:
        """How good is the best trick under these rules? Half its worst place, half all places."""
        now = records(there, self.tricks, fresh("trick", 4, self.salt + 610_000))
        self.fought += len(self.tricks) * len(HARD) * 4
        return max(0.5 * r.floor + 0.5 * r.rate for r in now)

    def _harm(self, there: Path) -> float:
        """How far off are the game's own players? Counts what goes beyond the marks of the proof."""
        players = honest(self.meant, there, fresh("honest", 2, self.salt + 620_000))
        single = one_way(self.meant, there, fresh("trick", 3, self.salt + 630_000))
        self.fought += 2 * 2 * len(HONEST) * len(PLACES) + 2 * 3 * len(single) * len(HARD)
        together = sum(p.change for p in players) / len(players)
        return (
            max(0.0, abs(together) - KEEP / 2)
            + max(0.0, -min(p.change for p in players) - KEEP_EACH)
            + max(0.0, max(p.change for p in single) - KEEP_EACH)
        )
