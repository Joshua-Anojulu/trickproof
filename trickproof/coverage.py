"""Which parts of the rules do these fights use at all? Node counts it, so nobody has to say by hand which numbers matter."""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
from functools import cache
from pathlib import Path

from .lab import FIGHTS
from .mend import MAY_CHANGE

SAMPLE = [("mixed", 2), ("beginner", 2), ("blocker", 1), ("roller", 1), ("masher", 1), ("spinner", 1)]
PLACES = ("theatre", "wood", "camp", "ledge", "temple", "king")


@cache
def used(rules: Path) -> dict[str, list[tuple[int, int]]]:
    """For each file the stretches of code that ran in a sample of fights, as (start, end)."""
    jobs = [
        {
            "id": f"{player}-{place}",
            "player": {"style": player},
            "place": place,
            "seeds": list(range(1, n + 1)),
            "keep": "nothing",
        }
        for player, n in SAMPLE
        for place in PLACES
    ]
    with tempfile.TemporaryDirectory() as there:
        subprocess.run(
            ["node", str(FIGHTS), str(rules), "1"],
            input=json.dumps(jobs),
            capture_output=True,
            text=True,
            check=True,
            env={**os.environ, "NODE_V8_COVERAGE": there},
        )
        marks: dict[str, bytearray] = {}
        for report in Path(there).glob("*.json"):
            for script in json.loads(report.read_text())["result"]:
                name = Path(script["url"]).name
                if name not in MAY_CHANGE or "/game/" not in script["url"]:
                    continue
                size = len((rules / "game" / name).read_text())
                ran = bytearray(size)
                for function in script["functions"]:
                    for part in function["ranges"]:  # from the outside in: an inner stretch has the last word
                        a, b = part["startOffset"], min(part["endOffset"], size)
                        ran[a:b] = bytes([1 if part["count"] else 0]) * (b - a)
                old = marks.setdefault(name, bytearray(size))
                for i, on in enumerate(ran):
                    old[i] |= on
    out = {}
    for name, ran in marks.items():
        stretches, start = [], None
        for i, on in enumerate([*ran, 0]):
            if on and start is None:
                start = i
            elif not on and start is not None:
                stretches.append((start, i))
                start = None
        out[name] = stretches
    return out
