"""Looks for the tricks of the training games again, after the search or the reference changed.

    uv run python tools/plant.py [p01 s03 ...]

No model has a part in this. A hole is one only if at least one trick wins more than the mark at every hard place.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from trickproof import cases
from trickproof.game.holes import strongest
from trickproof.game.proof import MOST_WINS


def main() -> None:
    for case in cases.load("training"):
        if sys.argv[1:] and case.name not in sys.argv[1:]:
            continue
        seen = strongest(case.rules, case.number)
        best = seen[0]
        print(
            f"{case.name}: {case.what} The best trick wins {best.floor:.0%} at the {best.stopper}, {best.rate:.0%} of all",
            flush=True,
        )
        kept = [r for r in seen if r.floor > MOST_WINS][:3]
        if case.kind == "clean" or not kept:
            print("   no hole", flush=True)
            continue
        path = cases.EXAM / "training" / f"{case.name}.json"
        data = json.loads(path.read_text())
        data["tricks"] = [r.steps for r in kept]
        data["strength"] = [{"worst place": round(r.floor, 3), "all hard places": round(r.rate, 3)} for r in kept]
        path.write_text(json.dumps(data, indent=1) + "\n")


if __name__ == "__main__":
    main()
