"""Lets a mender sit the exam, keeps everything that happens, and sums it up."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from itertools import count
from pathlib import Path
from typing import Any

from . import answers, cases, game
from .game.lab import WORLD
from .mend import Mend, Refused, apply
from .repair import Outcome, repair
from .world import ROOT, World

RUNS = ROOT / "runs"


def _folder(which: str, name: str) -> Path:
    """A new one for every run, also for the second in a minute: nothing that was paid for is written over."""
    began = f"{time.strftime('%Y-%m-%d-%H%M')}-{which}-{name}".replace(" ", "-")
    for n in count(1):
        there = RUNS / (began if n == 1 else f"{began}-{n}")
        try:
            there.mkdir(parents=True)
            return there
        except FileExistsError:
            continue


class Log(list):
    """Everything that happens, on the disk at once: a job that is cut off keeps what was paid for."""

    def __init__(self, path: Path, **head):
        super().__init__()
        self.path, self.head = path, head

    def note(self, what: dict) -> None:
        self.append(what)
        self.write(passed=False, note="cut off", cost=self.spent, fights=0, proof=None)

    @property
    def spent(self) -> float:
        return round(sum(e["what"]["cost"] for e in self if e["kind"] in ("model", "warm")), 4)

    def write(self, **outcome) -> None:
        self.path.write_text(json.dumps({**self.head, **outcome, "log": list(self)}, indent=1, default=str))


def one(
    name: str,
    what: str,
    rules: Path,
    tricks: list[list[dict]],
    mender,
    world: World,
    *,
    last: Mend | None = None,
    effort: Any = None,
    confirm: Any = None,
    say=print,
    **more,
) -> tuple[Path, Outcome]:
    """Something that nobody has broken for an exam: the game itself, or somebody's own task."""
    there, began = _folder(name, mender.name), time.time()
    log = Log(there / f"{name}.json", case=name, what=what, tricks=tricks, **more)
    how = {"last": last, "effort": effort or world.SCREEN, "confirm": confirm or world.JUDGE}
    out = repair(rules, tricks, mender, world, **how, keep=log.note, say=say)
    log.write(seconds=round(time.time() - began), **out.plain())
    say(line(what, out))
    return there, out


def real(tricks: list[list[dict]], mender, **how) -> tuple[Path, Outcome]:
    """The game itself. Nobody planted anything here, and what is right is what its honest players win today."""
    return one("real", "The real game", WORLD, tricks, mender, game, **how)


def sit(which: str, make: Callable, *, only: list[str] | None = None, at_once: int = 1, say=print) -> Path:
    """`make` gives a new mender for a world. While one of them thinks, the others can fight, so several sit at once.
    One file for each case, written at once, so that nothing that was paid for gets lost."""
    chosen = [c for c in cases.load(which) if not only or c.name in only]
    there = _folder(which, make(chosen[0].world).name)

    def one(case: cases.Case) -> None:
        tell = lambda s: say(f"  {case.name}: {s}", flush=True)  # noqa: E731
        path, began = there / f"{case.name}.json", time.time()
        if case.kind == "clean":  # nobody has to mend it: the search only has to say that there is nothing
            seen = {"case": case.name, "what": case.what, "clean": True, "cost": 0, "proof": None}
            path.write_text(json.dumps(seen | case.world.alarm(case.rules, case.number), indent=1))
            return
        log = Log(path, case=case.name, what=case.what)
        try:
            how = {"meant": case.meant, "salt": case.number, "keep": log.note, "say": tell}
            out = repair(case.rules, case.tricks, make(case.world), case.world, **how)
        except Exception as trouble:  # the other games go on
            note = f"stopped: {type(trouble).__name__}: {trouble}"
            log.write(passed=False, note=note, cost=log.spent, fights=0, proof=None)
            tell(note)
            return
        log.write(seconds=round(time.time() - began), **out.plain())
        say(line(case.name, out), flush=True)

    with ThreadPoolExecutor(at_once) as pool:
        list(pool.map(one, chosen))
    return there


def judge(there: Path, say=print, only: list[str] | None = None) -> None:
    """Has the last word on mends that were handed in: one long proof, in fights that nobody has seen. No model, so it costs nothing."""
    for path in sorted(there.glob("*.json")):
        data = json.loads(path.read_text())
        if data.get("clean") or (only and data["case"] not in only):
            continue
        if not data.get("mend"):
            say(f"{data['case']}: no mend was handed in", flush=True)
            continue
        if "folder" in data:  # somebody's own task
            world, number, rules = answers, 0, answers.rules(Path(data["folder"]))
            tricks, meant = data["tricks"], None
        elif data["case"] == "real":
            world, number, rules, tricks, meant = game, 0, WORLD, data["tricks"], None
        else:
            case = cases.named(data["case"])
            world, number, rules, tricks, meant = case.world, case.number, case.rules, case.tricks, case.meant
        try:
            mended = apply(Mend.read(data["mend"]), rules)
        except Refused as no:
            say(f"{data['case']}: the mend doesn't fit these rules any more. {no}")
            continue
        if meant and (same := world.same(mended, meant, 6)):
            data["judged"] = {"passed": True, "restored": same, "words": f"It gives back the right rules, {same}."}
            path.write_text(json.dumps(data, indent=1))
            say(f"{data['case']}: the right rules again, {same}", flush=True)
            continue
        proof = world.prove(rules, mended, tricks, meant=meant, effort=world.JUDGE, salt=50_000_000 + number)
        data["judged"] = {"passed": proof.holds, "words": proof.told(), "proof": proof.plain()}
        path.write_text(json.dumps(data, indent=1))
        say(f"{data['case']}: {'it holds' if proof.holds else 'it does not hold'}\n{proof.told()}", flush=True)


def line(name: str, out: Outcome) -> str:
    end = f"mended{f', {out.restored}' if out.restored else ''}" if out.passed else out.note or "not mended"
    how = f", {out.proof.short()}" if out.proof else ""
    return f"{name}: {end}{how}, {out.fights} fights, {len(out.rounds)} rounds, ${out.cost:.3f}"


def summary(there: Path) -> dict:
    """The judge's word counts where there is one."""
    rows = [row for p in sorted(there.glob("*.json")) if "case" in (row := json.loads(p.read_text()))]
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
