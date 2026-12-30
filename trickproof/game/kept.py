"""Fights that never have to be fought twice: the same rules, the same player and the same seed always give the same fight.

The rules that a mend is held against stay the same for a whole exam, so what honest players do under them is looked up.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import threading
from functools import cache
from pathlib import Path

from ..world import ROOT
from . import lab
from .lab import Job

HERE = (ROOT / "exam" / "kept", ROOT / "work" / "kept")  # what comes with the program, and what this computer has added
KEYS = ("end", "seconds", "health", "lost")
_lock = threading.RLock()
_tables: dict[str, dict] = {}


@cache
def print_of(rules: Path) -> str:
    """The same for the same rules, wherever they lie. The scripts of the lab count too."""
    sums = hashlib.sha1()
    for path in [*sorted((rules / "game").glob("*.js")), *sorted((ROOT / "lab").glob("*.mjs"))]:
        sums.update(path.name.encode() + b"\0" + path.read_bytes())
    return sums.hexdigest()[:16]


def _table(name: str) -> dict:
    if name not in _tables:
        _tables[name] = {}
        for there in HERE:
            path = there / f"{name}.json.gz"
            if path.exists():
                _tables[name].update(json.loads(gzip.decompress(path.read_bytes())))
    return _tables[name]


def _add(name: str, new: dict, there: Path) -> None:
    with _lock:
        _table(name).update(new)
        there.mkdir(parents=True, exist_ok=True)
        path = there / f"{name}.json.gz"
        old = json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {}
        path.write_bytes(gzip.compress(json.dumps(old | new, separators=(",", ":")).encode(), mtime=0))


def fights(rules: Path, jobs: list[Job], *, there: Path = HERE[1]) -> list[list[dict]]:
    """Like lab.fights, for rules that will be asked about again. Only the plain result of each fight is kept."""
    name = print_of(rules)
    keys = [
        f"{json.dumps(j.player, sort_keys=True)}|{j.place}|{j.stats}|{hashlib.sha1(repr(j.seeds).encode()).hexdigest()[:12]}"
        for j in jobs
    ]
    with _lock:
        table = _table(name)
        missing = [i for i, key in enumerate(keys) if key not in table]
    if missing:
        done = lab.fights(rules, [jobs[i] for i in missing])
        _add(
            name,
            {keys[i]: [[r[k] for k in KEYS] for r in rows] for i, rows in zip(missing, done, strict=True)},
            there,
        )
    return [[dict(zip(KEYS, row, strict=True)) for row in _table(name)[key]] for key in keys]


def answers(rules: Path, tries: int, *, there: Path = HERE[1]) -> dict[str, dict[str, float]]:
    name, key = print_of(rules), f"answers|{tries}"
    with _lock:
        known = key in _table(name)
    if not known:
        _add(name, {key: lab.answers(rules, tries)}, there)
    return _table(name)[key]
