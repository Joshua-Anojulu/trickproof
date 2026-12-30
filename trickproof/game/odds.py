"""Quick answers to two questions: how well do the known tricks still work, and what did a change do to honest players?"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .lab import PLACES, Job, fights, loop, style, won
from .search import HARD

# The game's own players who look at a foe and answer him, each with a person's reaction. `mixed` plays well, `beginner` late and with mistakes.
HONEST = ("mixed", "beginner", "roller", "blocker", "turner")

# The game's own players with one way to fight, whatever the foe does.
ONE_WAY = {
    "masher": "walks in and strikes without pause",
    "spinner": "strikes only heavy blows",
    "shover": "shoves with the shield, then a heavy blow",
    "hopper": "jumps and strikes",
    "stroller": "circles and strikes when a foe has missed",
    "backer": "strikes twice, walks backwards, steps in again",
}


@dataclass
class Odds:
    """Win rates by player and place."""

    table: dict[str, dict[str, float]]
    seconds: dict[str, float]
    fights: int

    def rate(self, player: str) -> float:
        row = self.table[player]
        return sum(row.values()) / len(row)


def honest_jobs(seeds: tuple[int, ...], rules: Path | None = None, players=HONEST, places=PLACES) -> list[Job]:
    return [Job(style(p), place, seeds, rules=rules) for p in players for place in places]


def read(results: list[list[dict]], players, places=PLACES) -> Odds:
    table, seconds, k = {}, {}, 0
    for p in players:
        rows = results[k : k + len(places)]
        k += len(places)
        table[p] = {place: won(row) for place, row in zip(places, rows, strict=True)}
        seconds[p] = sum(r["seconds"] for row in rows for r in row) / sum(map(len, rows))
    return Odds(table, seconds, sum(map(len, results)))


def honest(rules: Path, seeds: tuple[int, ...]) -> Odds:
    return read(fights(rules, honest_jobs(seeds)), HONEST)


def tricks(rules: Path, loops: list[list[dict]], seeds: tuple[int, ...], places=HARD, stats: str | None = None) -> Odds:
    names = [f"trick {i}" for i in range(len(loops))]
    return read(
        fights(rules, [Job(loop(steps), place, seeds, stats=stats) for steps in loops for place in places]),
        names,
        places,
    )
