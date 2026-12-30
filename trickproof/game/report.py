"""One page that shows what happened to a trick: the same fight before and after the mend, seen from above, and the proof."""

from __future__ import annotations

import json
from pathlib import Path

from ..mend import Mend, apply
from .lab import Job, fights, loop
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


def _films(rules: list[Path], trick: list[dict], n: int) -> dict:
    """The place where the mend shows most, and a fight that is usual there. The same seed under both rules."""
    ends = ["won", "fell", "time"]
    seeds = fresh("trick", n, 880_000_000)
    jobs = [Job(loop(trick), place, seeds, stats=NEW, rules=r) for place in HARD for r in rules]
    seen = [[r["end"] for r in rows] for rows in fights(rules[0], jobs)]
    shown = lambda i: seen[2 * i].count("won") - seen[2 * i + 1].count("won") + seen[2 * i + 1].count("fell")  # noqa: E731
    best = max(range(len(HARD)), key=shown)
    place, before, after = HARD[best], seen[2 * best], seen[2 * best + 1]
    usual = max(((a, b) for a in ends for b in ends), key=[*zip(before, after, strict=True)].count)
    seed = next(s for s, *both in zip(seeds, before, after, strict=True) if tuple(both) == usual)
    filmed = fights(rules[0], [Job(loop(trick), place, (seed,), stats=NEW, rules=r, keep="film") for r in rules])
    return {
        "place": place,
        "of": len(seeds),
        "won": [before.count("won"), after.count("won")],
        "films": [{"end": r["end"], "seconds": r["seconds"], "empty": r["empty"], **r["film"]} for (r,) in filmed],
    }


def _work(log: list[dict], mender: str) -> dict:
    """What the agent did, counted."""
    said, who = [e["what"] for e in log if e["kind"] == "model"], {}
    for one in said:
        turns, cost = who.get(one.get("who", mender), (0, 0.0))
        who[one.get("who", mender)] = (turns + 1, cost + one.get("cost", 0.0))
    for one in (e["what"] for e in log if e["kind"] == "warm"):
        turns, cost = who[one["who"]]
        who[one["who"]] = (turns, cost + one["cost"])
    calls = [c for one in said for c in one["calls"]]
    count = {}
    for c in calls:
        count[c["name"]] = count.get(c["name"], 0) + 1
    variants = sum(len(c["input"].get("variants", [])) for c in calls if c["name"] == "compare")
    return {"who": [[name, *seen] for name, seen in who.items()], "calls": count, "variants": variants}


def gather(run: dict, rules: Path, known: list[list[dict]], *, each: int = 8, main: int = 40) -> dict:
    """`each`: fights for every trick at each hard place. `main`: for the one the page is about."""
    mend = Mend.read(run["mend"])
    mended = apply(mend, rules)
    tricks = [*known, *(t for t in toughest() if t not in known)]
    seeds = fresh("trick", each, 881_000_000)
    was, now = records(rules, tricks, seeds), records(mended, tricks, seeds)
    # With so few fights a trick can look strong by luck. The ones that do fight on.
    close = [i for i, r in enumerate(now) if r.floor > 0.2]
    for i, r in zip(close, records(mended, [tricks[i] for i in close], fresh("trick", main, 883_000_000)), strict=True):
        now[i] = r
    seeds = fresh("trick", main, 882_000_000)
    worst = best_first(records(rules, known, seeds))[0]
    (after,) = records(mended, [worst.steps], seeds)
    proof = run.get("proof") or {}
    told = next((r["mend"] for r in run.get("rounds", []) if r["mend"]["why"] == mend.why), run["mend"])
    return {
        "title": run["what"],
        "steps": [plain_step(s) for s in worst.steps],
        "worst": [worst.floor, after.floor],
        "left": proof.get("best", {}).get("floor"),  # the strongest trick that the proof found under the new rules
        "fight": _films([rules, mended], worst.steps, main),
        "tricks": [[round(a.floor, 3), round(b.floor, 3)] for a, b in zip(was, now, strict=True)],
        "honest": [[p["name"], p["meant"], p["now"]] for p in proof.get("players", []) if p["name"] in HONEST],
        "places": list(HARD),
        "why": mend.why,
        "left_out": len(told["edits"]) - len(mend.edits),  # edits that it speaks of there and nobody needed
        "edits": [{"file": e.file, "find": e.find, "replace": e.replace} for e in mend.edits],
        "passed": run["passed"],
        "restored": run.get("restored", ""),
        "words": proof.get("words", []),
        "cost": run["cost"],
        "minutes": round(run.get("seconds", 0) / 60),
        "fights": run["fights"],
        "work": _work(run["log"], run["mender"]),
    }


def write(run: dict, rules: Path, known: list[list[dict]], out: Path) -> Path:
    data = json.dumps(gather(run, rules, known), separators=(",", ":")).replace("</", "<\\/")
    out.write_text(PAGE.read_text().replace("/*DATA*/null", data))
    return out
