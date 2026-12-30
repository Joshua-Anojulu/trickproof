"""Lets a mender sit the exam, keeps everything that happens, and sums it up."""

from __future__ import annotations

import json
import time
from pathlib import Path

from . import cases
from .lab import ROOT, WORLD
from .mend import Mend, Refused, apply
from .proof import EXAM, MOST_WINS, NEW, REAL, Effort, fresh, prove, records, words
from .repair import Outcome, repair
from .search import search

RUNS = ROOT / "runs"


def _folder(which: str, mender) -> Path:
    there = RUNS / f"{time.strftime('%Y-%m-%d-%H%M')}-{which}-{mender.name.replace(' ', '-')}"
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
    tricks: list[list[dict]], mender, *, last: Mend | None = None, rounds: int = 3, effort: Effort = REAL, say=print
) -> tuple[Path, Outcome]:
    """The game itself. Nobody planted anything here, and what is right is what its honest players win today."""
    there, began = _folder("real", mender), time.time()
    log = Log(there / "real.json", case="real", what="The real game", tricks=tricks)
    out = repair(WORLD, tricks, mender, last=last, rounds=rounds, effort=effort, keep=log.note, say=say)
    log.write(seconds=round(time.time() - began), **out.plain())
    say(line("the real game", out))
    return there, out


def sit(which: str, mender, *, only: str | None = None, rounds: int = 2, say=print) -> Path:
    """One file for each case, written at once, so that nothing that was paid for gets lost."""
    there = _folder(which, mender)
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
        log, began = Log(there / f"{case.name}.json", case=case.name, what=case.what), time.time()
        tell = lambda s, c=case: say(f"  {c.name}: {s}")  # noqa: E731
        out = repair(case.rules, case.tricks, mender, meant=meant, rounds=rounds, salt=n, keep=log.note, say=tell)
        log.write(seconds=round(time.time() - began), **out.plain())
        say(line(case.name, out))
    return there


def judge(there: Path, say=print) -> None:
    """Holds mends that were handed in earlier against the proof as it is now. No model, so it costs nothing."""
    known = {c.name: (n, c) for which in ("practice", "secret") for n, c in enumerate(cases.load(which), 1)}
    for path in sorted(there.glob("*.json")):
        data = json.loads(path.read_text())
        if not data.get("mend"):
            say(f"{data['case']}: no mend was handed in")
            continue
        mend = Mend.read(data["mend"])
        if data["case"] == "real":
            n, rules, tricks, meant, effort = 0, WORLD, data["tricks"], None, REAL
        else:
            n, case = known[data["case"]]
            rules, tricks, meant, effort = case.rules, case.tricks, cases.base(), EXAM
        try:
            there = apply(mend, rules)
        except Refused as no:
            say(f"{data['case']}: the mend doesn't fit these rules any more. {no}")
            continue
        proofs = []
        for salt in (100 * n + 71, 100 * n + 76):
            proofs.append(prove(rules, there, tricks, meant=meant, effort=effort, salt=salt))
            if not proofs[-1].holds:
                break
        data["again"] = {"passed": proofs[-1].holds, "words": words(proofs[-1])}
        path.write_text(json.dumps(data, indent=1))
        say(f"{data['case']}: {'it holds, twice' if proofs[-1].holds else 'it does not hold'}\n{words(proofs[-1])}")


def line(name: str, out: Outcome) -> str:
    end = "mended" if out.passed else out.note or "not mended"
    trick = (
        f", best trick {out.proof.best.floor:.0%} at its worst place, honest players {100 * out.proof.change[0]:+.1f}"
        if out.proof
        else ""
    )
    return f"{name}: {end}{trick}, {out.fights} fights, {len(out.rounds)} rounds, ${out.cost:.3f}"


def summary(there: Path) -> dict:
    rows = [json.loads(p.read_text()) for p in sorted(there.glob("*.json"))]
    return {
        "run": there.name,
        "mended": sum(r["passed"] for r in rows),
        "of": len(rows),
        "closed": sum(bool(r["proof"] and r["proof"]["closed"]) for r in rows),
        "cost": round(sum(r["cost"] for r in rows), 3),
        "fights": sum(r["fights"] for r in rows),
        "cases": {r["case"]: r["passed"] for r in rows},
    }
