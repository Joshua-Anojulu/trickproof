"""Makes the exam again after the proof, the search or the reference changed: every hole is planted, and its tricks are looked for.

    uv run python tools/plant.py [p01 s03 ...]

No model has a part in this. A hole stays in the exam only if at least one trick wins more than the mark at every hard place.
"""

import json
import sys

from trickproof import cases
from trickproof.__main__ import different
from trickproof.agent import say_trick
from trickproof.proof import MOST_WINS, NEW, fresh, records
from trickproof.search import search


def main() -> None:
    for which in ("practice", "secret"):
        for n, case in enumerate(cases.load(which), 1):
            if sys.argv[1:] and case.name not in sys.argv[1:]:
                continue
            pool, used = search(case.rules, most=2500, seed=500 + n, stats=NEW)
            seen = different(records(case.rules, [t.steps for t in pool[:10]], fresh("trick", 40, 900 + n)))
            print(
                f"{case.name}: {case.what}\n   {used} fights, the best wins {seen[0].floor:.0%} at the {seen[0].stopper}, which stops it best, and {seen[0].rate:.0%} of all"
            )
            print(say_trick(seen[0].steps), flush=True)
            if case.kind == "clean":
                continue
            kept = [r for r in seen if r.floor > MOST_WINS][:3]
            if not kept:
                print("   NO HOLE: nothing wins everything here", flush=True)
                continue
            path = cases.EXAM / which / f"{case.name}.json"
            data = json.loads(path.read_text())
            data["tricks"] = [r.steps for r in kept]
            data["strength"] = [{"worst place": r.floor, "all hard places": r.rate} for r in kept]
            path.write_text(json.dumps(data, indent=1) + "\n")


if __name__ == "__main__":
    main()
