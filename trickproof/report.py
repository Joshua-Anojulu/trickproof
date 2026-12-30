"""One page that shows what happened to a trick: the same fight before and after the mend, seen from above, and the proof."""

from __future__ import annotations

import json
from pathlib import Path

from .lab import Job, fights, loop
from .mend import Mend, apply
from .odds import HONEST
from .proof import NEW, best_first, fresh, records, toughest
from .search import HARD

WAYS = {"in": "at the nearest foe", "back": "away from him", "left": "round him to the left", "right": "round him to the right", "in-left": "in and to the left", "in-right": "in and to the right", "back-left": "back and to the left", "back-right": "back and to the right"}  # fmt: skip
PAGE = Path(__file__).with_name("report.html")


def plain_step(s: dict) -> str:
    """A step of the loop as a person would say it."""
    way = "stand still" if s["way"] == "stand" else f"{'run' if s['run'] else 'walk'} {WAYS[s['way']]}"
    press = {"strike": "strike", "heavy": "heavy blow", "roll": "roll", "jump": "jump", "guard": "raise the shield", "hold": "strike and hold", "charge": "charge the heavy blow"}.get(s["button"])  # fmt: skip
    if press and s["button"] not in ("charge", "guard") and s["ticks"] > s["every"]:
        press += f" {-(-s['ticks'] // s['every'])} times"
    guard = ", shield up" if s["guard"] and s["button"] != "guard" else ""
    return f"For {s['ticks'] / 60:.1f} seconds: {way}{f', {press}' if press else ''}{guard}."


def _films(rules: list[Path], trick: list[dict], place: str, n: int) -> dict:
    """A fight that shows what is usual now: won before the mend, lost after it. The same seed under both rules."""
    seeds = fresh("trick", n, 880_000_000)
    jobs = [Job(loop(trick), place, seeds, stats=NEW, rules=r) for r in rules]
    before, after = ([r["end"] == "won" for r in rows] for rows in fights(rules[0], jobs))
    usual = (sum(before) * 2 >= len(seeds), sum(after) * 2 >= len(seeds))
    seed = next((s for s, a, b in zip(seeds, before, after, strict=True) if (a, b) == usual), seeds[0])
    filmed = fights(rules[0], [Job(loop(trick), place, (seed,), stats=NEW, rules=r, keep="film") for r in rules])
    return {
        "place": place,
        "of": len(seeds),
        "won": [sum(before), sum(after)],
        "films": [{"end": r["end"], "seconds": r["seconds"], "empty": r["empty"], **r["film"]} for (r,) in filmed],
    }


def _work(log: list[dict]) -> dict:
    """What the agent did, counted."""
    calls = [c for e in log if e["kind"] == "model" for c in e["what"]["calls"]]
    count = {}
    for c in calls:
        count[c["name"]] = count.get(c["name"], 0) + 1
    variants = sum(len(c["input"].get("variants", [])) for c in calls if c["name"] == "compare")
    return {"turns": sum(e["kind"] == "model" for e in log), "calls": count, "variants": variants}


def gather(run: dict, rules: Path, known: list[list[dict]], *, each: int = 8, main: int = 40) -> dict:
    """`each`: fights for every trick at each hard place. `main`: for the one the page is about."""
    mend = Mend.read(run["mend"])
    mended = apply(mend, rules)
    tricks = [*known, *(t for t in toughest() if t not in known)]
    seeds = fresh("trick", each, 881_000_000)
    was, now = records(rules, tricks, seeds), records(mended, tricks, seeds)
    seeds = fresh("trick", main, 882_000_000)
    worst = best_first(records(rules, known, seeds))[0]
    (after,) = records(mended, [worst.steps], seeds)
    proof = run.get("proof") or {}
    return {
        "title": run["what"],
        "steps": [plain_step(s) for s in worst.steps],
        "worst": [worst.floor, after.floor],
        "fight": _films([rules, mended], worst.steps, after.stopper, main),
        "tricks": [[round(a.floor, 3), round(b.floor, 3)] for a, b in zip(was, now, strict=True)],
        "honest": [[p["name"], p["meant"], p["now"]] for p in proof.get("players", []) if p["name"] in HONEST],
        "places": list(HARD),
        "why": mend.why,
        "edits": [{"file": e.file, "find": e.find, "replace": e.replace} for e in mend.edits],
        "passed": run["passed"],
        "restored": run.get("restored", ""),
        "words": proof.get("words", []),
        "mender": run["mender"],
        "cost": run["cost"],
        "minutes": round(run.get("seconds", 0) / 60),
        "fights": run["fights"],
        "work": _work(run["log"]),
    }


def write(run: dict, rules: Path, known: list[list[dict]], out: Path) -> Path:
    data = json.dumps(gather(run, rules, known), separators=(",", ":")).replace("</", "<\\/")
    out.write_text(PAGE.read_text().replace("/*DATA*/null", data))
    return out
