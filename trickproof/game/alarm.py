"""A false alarm would be a trick in rules that have no hole. The search has to say that there is nothing."""

from __future__ import annotations

from pathlib import Path

from .proof import MOST_WINS, NEW, SCREEN, best_first, finals, toughest
from .search import search


def alarm(rules: Path, number: int) -> dict:
    pool, used = search(rules, most=2000, seed=number, stats=NEW)
    left, more = finals(rules, [], [*(t.steps for t in pool[:6]), *toughest()], SCREEN, number)
    best = best_first(left)[0]
    return {"passed": best.floor <= MOST_WINS, "floor": best.floor, "fights": used + more}
