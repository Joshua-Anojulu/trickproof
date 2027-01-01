"""The exam: games with a hole in them, so that it is known what is wrong and that it can be mended.

A case of the first world is a file in `exam/training` or `exam/secret`. The mender sees the rules, the tricks and how
often honest players are meant to win. It never sees `what`, nor that anything was broken. The training games may be used
to improve the agent. The secret ones may not: a program broke them at random (tools/breaker.py), and nobody read them
before the agent had sat the exam.

In the second and third worlds nobody planted anything. A case is one of the public driving tests or one of the fifty public
robot-arm tasks, just as anybody gets it. Only the three games for practice have a flaw that was put in by hand. The cases of
the fourth world are the tasks in `examples/`, whose points were written to be as careless as such points often are."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from . import answers, arm, driving, game
from .game.lab import WORLD
from .mend import Mend, apply
from .world import ROOT, LabError, World

EXAM = ROOT / "exam"
BASE = EXAM / "base.json"  # the real game with its real hole closed: the game the broken ones are held against
SETS = ("training", "secret", "driving", "driving-practice", "arm", "examples")


def base() -> Path:
    return apply(Mend.read(json.loads(BASE.read_text())), WORLD)


@dataclass(frozen=True)
class Case:
    name: str
    what: str
    tricks: list[list[dict]]  # what the search found, best first
    world: World
    mend: Mend = field(default_factory=Mend)  # not a mend at all but the flaw, put onto the base in the same way
    secret: bool = False
    kind: str = "flaw"  # or "clean": nothing in it helps a trick, so there is nothing to mend
    course: str = ""  # which of the driving tests, of the robot-arm tasks or of the examples

    @property
    def rules(self) -> Path:
        if self.world is game:
            return apply(self.mend, base())
        if self.world is arm:
            return apply(self.mend, arm.rules(self.course))
        if self.world is answers:
            return answers.rules(answers.EXAMPLES / self.course)
        return apply(self.mend, driving.rules(self.course))

    @property
    def meant(self) -> Path | None:
        """The right rules, if anybody knows them."""
        return base() if self.world is game else None

    @property
    def number(self) -> int:
        """For the seeds: different fights in every game."""
        return sum(ord(c) * 256**i for i, c in enumerate(self.name)) % 9973


def load(which: str) -> list[Case]:
    if which == "examples":
        return [
            Case(name, what, tricks, answers, kind=kind, course=name) for name, what, tricks, kind in answers.tests()
        ]
    if which == "arm":
        return [Case(name, what, tricks, arm, kind=kind, course=name) for name, what, tricks, kind in arm.tests()]
    if which == "driving":
        return [
            Case(name, what, tricks, driving, kind=kind, course=name) for name, what, tricks, kind in driving.tests()
        ]
    if which == "driving-practice":
        flaw = lambda one: Mend.read({"edits": one["edits"]})  # noqa: E731
        return [
            Case(p["name"], p["what"], p["tricks"], driving, flaw(p), course=p["course"]) for p in driving.practice()
        ]
    out = []
    for path in sorted((EXAM / which).glob("*.json")):
        data = json.loads(path.read_text())
        flaw = Mend.read({"edits": data["edits"]})
        kind = data.get("kind", "flaw")
        out.append(Case(path.stem, data["what"], data["tricks"], game, flaw, which == "secret", kind))
    return out


def named(name: str) -> Case:
    for which in SETS:
        for case in load(which):
            if case.name == name:
                return case
    raise LabError(f"there is no case called {name}")
