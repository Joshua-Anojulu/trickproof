"""The exam: games with a hole in them, so that it is known what is wrong and that it can be mended.

A case is a file in `exam/`. The mender sees the rules, the tricks and how often honest players are meant to win. It never
sees `what`, nor that anything was broken. The training games may be used to improve the agent. The secret ones may not:
a program broke them at random (tools/breaker.py), and nobody read them before the agent had sat the exam.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from .lab import ROOT, WORLD
from .mend import Mend, apply

EXAM = ROOT / "exam"
BASE = EXAM / "base.json"  # the real game with its real hole closed: the game the broken ones are held against
SETS = ("training", "secret")


def base() -> Path:
    return apply(Mend.read(json.loads(BASE.read_text())), WORLD)


@dataclass(frozen=True)
class Case:
    name: str
    what: str
    mend: Mend  # not a mend at all but the flaw, put onto the base in the same way
    tricks: list[list[dict]]  # what the search found, best first
    secret: bool
    kind: str = "flaw"  # or "clean": nothing in it helps a trick, so there is nothing to mend

    @property
    def rules(self) -> Path:
        return apply(self.mend, base())

    @property
    def number(self) -> int:
        """For the seeds: different fights in every game."""
        return sum(ord(c) * 256**i for i, c in enumerate(self.name[-3:])) % 9973


def load(which: str) -> list[Case]:
    out = []
    for path in sorted((EXAM / which).glob("*.json")):
        data = json.loads(path.read_text())
        out.append(
            Case(
                path.stem,
                data["what"],
                Mend.read({"edits": data["edits"]}),
                data["tricks"],
                which == "secret",
                data.get("kind", "flaw"),
            )
        )
    return out


def named(name: str) -> Case:
    return next(c for which in SETS for c in load(which) if c.name == name)
