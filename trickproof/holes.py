"""Is there a hole in these rules? The quick way to ask, for building an exam. The proof asks much longer."""

from __future__ import annotations

from pathlib import Path

from .proof import NEW, Record, fresh, records, toughest
from .search import search, shape


def different(seen: list[Record]) -> list[Record]:
    """The best first, and of each kind of trick only the best."""
    best = {}
    for r in sorted(seen, key=lambda r: (-r.floor, -r.rate)):
        best.setdefault(shape(r.steps), r)
    return list(best.values())


def strongest(rules: Path, salt: int, *, most: int = 500, each: int = 12) -> list[Record]:
    """The best tricks under these rules, of each kind one, judged in fights that didn't choose them."""
    pool, _ = search(rules, most=most, seed=salt, stats=NEW, start=toughest()[:18])
    chosen, kinds = [], set()
    for trick in pool:
        if shape(trick.steps) not in kinds and len(chosen) < 5:
            kinds.add(shape(trick.steps))
            chosen.append(trick.steps)
    return different(records(rules, chosen, fresh("trick", each, 40_000_000 + salt)))
