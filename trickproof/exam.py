"""Lets a mender sit the exam, keeps everything that happens, and sums it up."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from . import cases
from .lab import ROOT, WORLD
from .mend import Mend, Refused, apply
from .proof import JUDGE, MOST_WINS, NEW, SCREEN, Effort, best_first, finals, prove, same_game, toughest, words
from .repair import Outcome, repair
from .search import search

RUNS = ROOT / "runs"


def _folder(which: str, name: str) -> Path:
    there = RUNS / f"{time.strftime('%Y-%m-%d-%H%M')}-{which}-{name.replace(' ', '-')}"
    there.mkdir(parents=True, exist_ok=True)
    return there


class Log(list):
    """Everything that happens, on the disk at once: a job that is cut off keeps what was paid for."""

    def __init__(self, path: Path, **head):
        super().__init__()
        self.path, self.head = path, head

    def note(self, what: dict) -> None:
        self.append(what)
        spent = sum(e["what"]["cost"] for e in self if e["kind"] == "model")
        self.write(passed=False, note="cut off", cost=round(spent, 4), fights=0, proof=None)

    def write(self, **outcome) -> None:
        self.path.write_text(json.dumps({**self.head, **outcome, "log": list(self)}, indent=1, default=str))


def real(
    tricks: list[list[dict]],
    mender,
    *,
    last: Mend | None = None,
    effort: Effort = SCREEN,
    confirm: Effort = JUDGE,
    say=print,
) -> tuple[Path, Outcome]:
    """The game itself. Nobody planted anything here, and what is right is what its honest players win today."""
    there, began = _folder("real", mender.name), time.time()
    log = Log(there / "real.json", case="real", what="The real game", tricks=tricks)
    out = repair(WORLD, tricks, mender, last=last, effort=effort, confirm=confirm, keep=log.note, say=say)
    log.write(seconds=round(time.time() - began), **out.plain())
    say(line("the real game", out))
    return there, out


def sit(which: str, make: Callable, *, only: list[str] | None = None, at_once: int = 1, say=print) -> Path:
    """`make` gives a new mender for each game. While one of them thinks, the others can fight, so several sit at once.
    One file for each case, written at once, so that nothing that was paid for gets lost."""
    there, meant = _folder(which, make().name), cases.base()
    chosen = [c for c in cases.load(which) if not only or c.name in only]

    def one(case: cases.Case) -> None:
        tell = lambda s: say(f"  {case.name}: {s}", flush=True)  # noqa: E731
        path, began = there / f"{case.name}.json", time.time()
        if case.kind == "clean":  # nobody has to mend it: the search only has to say that there is nothing
            path.write_text(json.dumps(alarm(case), indent=1))
            return
        log = Log(path, case=case.name, what=case.what)
        try:
            out = repair(case.rules, case.tricks, make(), meant=meant, salt=case.number, keep=log.note, say=tell)
        except Exception as trouble:  # the other games go on
            note = f"stopped: {type(trouble).__name__}: {trouble}"
            spent = sum(e["what"]["cost"] for e in log if e["kind"] == "model")
            log.write(passed=False, note=note, cost=round(spent, 4), fights=0, proof=None)
            tell(note)
            return
        log.write(seconds=round(time.time() - began), **out.plain())
        say(line(case.name, out), flush=True)

    with ThreadPoolExecutor(at_once) as pool:
        list(pool.map(one, chosen))
    return there


def alarm(case: cases.Case) -> dict:
    """A game in which no trick wins. Does the search raise a false alarm?"""
    pool, used = search(case.rules, most=2000, seed=case.number, stats=NEW)
    left, more = finals(case.rules, [], [*(t.steps for t in pool[:6]), *toughest()], SCREEN, case.number)
    best = best_first(left)[0]
    return {
        "case": case.name,
        "what": case.what,
        "clean": True,
        "passed": best.floor <= MOST_WINS,
        "floor": best.floor,
        "cost": 0,
        "fights": used + more,
        "proof": None,
    }


def judge(there: Path, say=print, only: list[str] | None = None) -> None:
    """Has the last word on mends that were handed in: one long proof, in fights that nobody has seen. No model, so it costs nothing."""
    for path in sorted(there.glob("*.json")):
        data = json.loads(path.read_text())
        if data.get("clean") or (only and data["case"] not in only):
            continue
        if not data.get("mend"):
            say(f"{data['case']}: no mend was handed in", flush=True)
            continue
        if data["case"] == "real":
            number, rules, tricks, meant = 0, WORLD, data["tricks"], None
        else:
            case = cases.named(data["case"])
            number, rules, tricks, meant = case.number, case.rules, case.tricks, cases.base()
        try:
            mended = apply(Mend.read(data["mend"]), rules)
        except Refused as no:
            say(f"{data['case']}: the mend doesn't fit these rules any more. {no}")
            continue
        if meant and (same := same_game(mended, meant, 6)):
            data["judged"] = {"passed": True, "restored": same, "words": f"It gives back the right rules, {same}."}
            path.write_text(json.dumps(data, indent=1))
            say(f"{data['case']}: the right rules again, {same}", flush=True)
            continue
        proof = prove(rules, mended, tricks, meant=meant, effort=JUDGE, salt=50_000_000 + number)
        data["judged"] = {"passed": proof.holds, "words": words(proof), "proof": proof.plain()}
        path.write_text(json.dumps(data, indent=1))
        say(f"{data['case']}: {'it holds' if proof.holds else 'it does not hold'}\n{words(proof)}", flush=True)


def line(name: str, out: Outcome) -> str:
    end = f"mended{f', {out.restored}' if out.restored else ''}" if out.passed else out.note or "not mended"
    trick = (
        f", best trick {out.proof.best.floor:.0%} at its worst place, honest players {100 * out.proof.change[0]:+.1f}"
        if out.proof
        else ""
    )
    return f"{name}: {end}{trick}, {out.fights} fights, {len(out.rounds)} rounds, ${out.cost:.3f}"


def summary(there: Path) -> dict:
    """The judge's word counts where there is one."""
    rows = [json.loads(p.read_text()) for p in sorted(there.glob("*.json"))]
    passed = lambda r: r["judged"]["passed"] if "judged" in r else r["passed"]  # noqa: E731
    games = [r for r in rows if not r.get("clean")]
    return {
        "run": there.name,
        "mended": sum(map(passed, games)),
        "of": len(games),
        "quiet": sum(r["passed"] for r in rows if r.get("clean")),
        "clean": len(rows) - len(games),
        "cost": round(sum(r["cost"] for r in rows), 3),
        "fights": sum(r["fights"] for r in rows),
        "seconds": sum(r.get("seconds", 0) for r in rows),
        "cases": {r["case"]: passed(r) for r in rows},
    }
