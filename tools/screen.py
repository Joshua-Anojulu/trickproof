"""The search of the third world: one robot-arm task at a time, because all fifty would keep one computer busy for 17 hours.

python tools/screen.py seek button-press-v3 --out found   one task, into found/button-press-v3.json
python tools/screen.py seek reach-v3 --effort screen      about 30% as many episodes, for a first look
python tools/screen.py merge found                        joins them into exam/arm/found.json
python tools/screen.py table                              the table for docs/arm.md, from exam/arm/found.json

No model is asked here, and nothing in it needs a key. `seek` is what the fifty jobs of .github/workflows/arm.yml run,
one job a task, so that all fifty run side by side.
"""

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from trickproof import arm
from trickproof.arm.proof import GIFT, JUDGE, SCREEN, Effort, find
from trickproof.arm.say import say_loop, say_paid
from trickproof.arm.tasks import TASKS

EFFORTS = {"judge": JUDGE, "screen": SCREEN}


def seek(name: str, out: Path, effort: Effort = JUDGE) -> dict:
    """What the search finds in one task, on seeds that did not choose it."""
    began = time.time()
    best, scale, used, _ = find(arm.rules(name), 10 * list(TASKS).index(name) + 10, effort)
    held = [t for t in best if t.gift(scale) > GIFT]
    found = {
        "tricks": [t.steps for t in held[:3]],
        "seen": [{"steps": t.steps, "paid": round(t.paid(scale), 6), "done": round(t.done(scale), 6), "episodes": t.episodes} for t in best],
        "expert": {"points": round(scale.points, 4), "does": round(scale.done, 6), "episodes": effort.pro},
        "episodes": used,
        "effort": next(k for k, v in EFFORTS.items() if v is effort),
        "seconds": round(time.time() - began),
    }  # fmt: skip
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{name}.json").write_text(json.dumps({name: found}, indent=1) + "\n")
    print(f"{name}: {used} episodes, {found['seconds']} seconds. The best paid blind arm {say_paid(best[0], scale)}")
    print(say_loop(best[0].steps), flush=True)
    return found


def merge(there: Path) -> None:
    """Every file that `seek` wrote, in the order of tasks.py, into the one file the loop reads."""
    found = json.loads(arm.FOUND.read_text()) if arm.FOUND.exists() else {}
    for path in sorted(there.rglob("*.json")):
        found |= json.loads(path.read_text())
    arm.FOUND.parent.mkdir(parents=True, exist_ok=True)
    arm.FOUND.write_text(json.dumps({n: found[n] for n in TASKS if n in found}, indent=1) + "\n")
    print(f"{len(found)} of {len(TASKS)} tasks in {arm.FOUND}")


def table() -> None:
    """One line a task, the biggest gift first. Every number comes from the run that wrote found.json."""
    found = json.loads(arm.FOUND.read_text())
    rows = []
    for name, one in found.items():
        best = max(one["seen"], key=lambda t: t["paid"] - t["done"], default=None)
        if best:
            rows.append((best["paid"] - best["done"], name, one, best))
    print("| Task | The benchmark's own expert | A blind arm | Its share of the points | It does the job |")
    print("|---|---|---|---|---|")
    for _, name, one, best in sorted(rows, reverse=True):
        pro = one["expert"]
        print(
            f"| {name} | {pro['points']:,.0f} for {pro['does']:.0%} | {best['paid'] * pro['points']:,.0f} | "
            f"{best['paid']:.0%} | {best['done'] * pro['does']:.0%} |"
        )
    print(f"\n{sum(g > GIFT for g, *_ in rows)} of {len(rows)} searched tasks pay a blind arm over {100 * GIFT:.0f} points above the job it does.")  # fmt: skip


if __name__ == "__main__":
    ask = argparse.ArgumentParser(prog="screen.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)  # fmt: skip
    what = ask.add_subparsers(dest="what", required=True)
    one = what.add_parser("seek")
    one.add_argument("tasks", nargs="+", choices=list(TASKS))
    one.add_argument("--out", type=Path, default=Path("found"))
    one.add_argument("--effort", choices=list(EFFORTS), default="judge")
    one = what.add_parser("merge")
    one.add_argument("there", type=Path, nargs="?", default=Path("found"))
    what.add_parser("table")
    args = ask.parse_args()
    if args.what == "seek":
        for task in args.tasks:
            seek(task, args.out, EFFORTS[args.effort])
    elif args.what == "merge":
        merge(args.there)
    else:
        table()
