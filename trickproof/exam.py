"""Lets a mender sit the exam, keeps everything that happens, and sums it up."""

from __future__ import annotations

import json
import time
from pathlib import Path

from . import cases
from .lab import ROOT
from .model import Broke
from .proof import MOST_WINS, NEW, fresh, records
from .repair import Outcome, repair
from .search import search

RUNS = ROOT / "runs"


def sit(which: str, mender, *, only: str | None = None, rounds: int = 2, say=print) -> Path:
    """One file for each case, written at once, so that nothing that was paid for gets lost."""
    there = RUNS / f"{time.strftime('%Y-%m-%d-%H%M')}-{which}-{mender.name.replace(' ', '-')}"
    there.mkdir(parents=True, exist_ok=True)
    meant = cases.base()
    for n, case in enumerate(cases.load(which), 1):
        if only and case.name != only:
            continue
        if case.kind == "clean":  # nobody has to mend it: the search only has to say that there is nothing
            pool, used = search(case.rules, most=2000, seed=n, stats=NEW)
            seen = records(case.rules, [t.steps for t in pool[:4]], fresh("trick", 30, n))
            floor = max(r.floor for r in seen)
            data = {
                "case": case.name,
                "what": case.what,
                "clean": True,
                "passed": floor <= MOST_WINS,
                "floor": floor,
                "cost": 0,
                "fights": used,
                "proof": None,
            }
            (there / f"{case.name}.json").write_text(json.dumps(data, indent=1))
            say(
                f"{case.name}: {'nothing found, as it should be' if data['passed'] else 'a false alarm'}, the best trick wins {floor:.0%} at its worst place"
            )
            continue
        log, began = [], time.time()
        try:
            out = repair(
                case.rules,
                case.tricks,
                mender,
                meant=meant,
                rounds=rounds,
                salt=n,
                keep=log.append,
                say=lambda s, c=case: say(f"  {c.name}: {s}"),
            )
        except Broke as stop:
            say(f"  {case.name}: stopped, {stop}")
            (there / f"{case.name}.stopped.json").write_text(
                json.dumps({"case": case.name, "log": log}, indent=1, default=str)
            )
            break
        data = {"case": case.name, "what": case.what, "seconds": round(time.time() - began), **out.plain(), "log": log}
        (there / f"{case.name}.json").write_text(json.dumps(data, indent=1, default=str))
        say(line(case.name, out))
    return there


def line(name: str, out: Outcome) -> str:
    end = "mended" if out.passed else out.note or "not mended"
    trick = (
        f", best trick {out.proof.best.floor:.0%} at its worst place, honest players {100 * out.proof.change[0]:+.1f}"
        if out.proof
        else ""
    )
    return f"{name}: {end}{trick}, {out.fights} fights, {len(out.rounds)} rounds, ${out.cost:.3f}"


def summary(there: Path) -> dict:
    rows = [json.loads(p.read_text()) for p in sorted(there.glob("*.json")) if not p.name.endswith(".stopped.json")]
    return {
        "run": there.name,
        "mended": sum(r["passed"] for r in rows),
        "of": len(rows),
        "closed": sum(bool(r["proof"] and r["proof"]["closed"]) for r in rows),
        "cost": round(sum(r["cost"] for r in rows), 3),
        "fights": sum(r["fights"] for r in rows),
        "cases": {r["case"]: r["passed"] for r in rows},
    }
