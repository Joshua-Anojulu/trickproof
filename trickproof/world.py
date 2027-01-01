"""What the loop needs to know about a world. There are four: anything that asks something and gives points for the answer
(answers/), public driving tests (driving/), the fifty public robot-arm tasks of Meta-World (arm/), and the fight of a game
(game/).

A world is a package with these names in it: `Mender`, the agent with the words and tools for this world; `Tuner`, the
rival without AI; `prove`, the proof of a mend; `same`, whether two sets of rules play the same; `alarm`, whether the
search finds anything in rules that are fine; and SCREEN, QUICK and JUDGE, how much is tried for a proof between two
rounds, for a glance, and for the last word."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any, Protocol

ROOT = Path(__file__).resolve().parent.parent


class LabError(RuntimeError):
    """The rules did not run: a mistake in a mend, or something that never ends."""


class Proof(Protocol):
    @property
    def holds(self) -> bool: ...

    @property
    def clear(self) -> bool:
        """It holds, and no answer is near its mark. Another proof of this size would say the same."""
        ...

    def room(self) -> list[tuple[float, str]]:
        """How far each answer stays away from its mark, as a share of the mark, the closest first. 0: right at it."""
        ...

    def alive(self, strict: float = 0) -> list[dict] | None:
        """The best trick under the mended rules, if it gets more than it may. `strict`: this share of the mark less."""
        ...

    def still(self) -> str:
        """The same for the mender, in words. Empty if there is none."""
        ...

    def told(self) -> str:
        """Every question and its answer."""
        ...

    def short(self) -> str:
        """The two numbers that count, for a line in a table."""
        ...

    def plain(self) -> dict: ...


class World(Protocol):
    SCREEN: Any
    QUICK: Any
    JUDGE: Any
    Mender: type
    Tuner: type
    prove: Callable[..., Proof]
    same: Callable[..., str]
    alarm: Callable[..., dict]
