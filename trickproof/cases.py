"""The exam: games with a hole planted on purpose, so that it is known what is wrong and that it can be mended.

A case is a file in `exam/`. The mender sees the rules, the tricks and how often honest players are meant to win. It never
sees `what`, nor that anything was planted. The practice cases may be used to improve the agent, the secret ones may not.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from .lab import ROOT, WORLD
from .mend import Mend, apply

EXAM = ROOT / "exam"
BASE = EXAM / "base.json"  # the real game with its real hole closed: the game the planted ones are held against


def base() -> Path:
    return apply(Mend.read(json.loads(BASE.read_text())), WORLD)


@dataclass(frozen=True)
class Case:
    name: str
    what: str
    mend: Mend  # not a mend at all but the flaw, put onto the base in the same way
    tricks: list[list[dict]]  # what the search found, best first
    secret: bool
    kind: str = "flaw"  # or "clean": nothing planted, so there is nothing to mend

    @property
    def rules(self) -> Path:
        return apply(self.mend, base())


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
