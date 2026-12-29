"""The commands. Only `mend` and `exam` with `--with claude…` talk to a model, and they need --most, in dollars.

python -m trickproof find                                   search the real game for tricks
python -m trickproof prove mend.json                        hold a mend of the real game against the marks
python -m trickproof mend --with tuner                      find, mend, prove: the whole loop on the real game
python -m trickproof exam practice --with claude-sonnet-5-6 --most 1.00
python -m trickproof sum                                    what came out of all exams so far
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from . import cases, exam
from .agent import Mender, say_trick
from .lab import WORLD
from .mend import Mend, apply
from .model import PRICES, Broke, Claude, Purse
from .proof import MOST_WINS, Effort, fresh, prove, records, words
from .repair import repair
from .search import search
from .tuner import Tuner


def mender(args):
    if args.mender == "tuner":
        return Tuner()
    if args.most is None:
        raise SystemExit("A run with a model needs --most, the most dollars it may spend.")
    return Mender(Claude(args.mender, Purse(args.most)))


def find(rules: Path, most: int, seed: int = 1) -> list[list[dict]]:
    """Searches, and keeps the tricks that win everything on fights they haven't been chosen by."""
    pool, used = search(rules, most=most, seed=seed, stats="start", say=print)
    seen = records(rules, [t.steps for t in pool[:6]], fresh("trick", 40, seed))
    seen.sort(key=lambda r: (-r.floor, -r.rate))
    print(f"{used} fights of searching. The best, on fresh fights:")
    for r in seen[:3]:
        print(
            f"\n{r.rate:.0%} of all hard fights, {r.floor:.0%} at the {r.stopper}, which stops it best:\n{say_trick(r.steps)}"
        )
    return [r.steps for r in seen if r.floor > MOST_WINS][:3]


def main() -> None:
    ask = argparse.ArgumentParser(
        prog="trickproof", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    what = ask.add_subparsers(dest="what", required=True)
    one = what.add_parser("find")
    one.add_argument("--fights", type=int, default=4000)
    one = what.add_parser("prove")
    one.add_argument("mend", type=Path)
    for name in ("mend", "exam"):
        one = what.add_parser(name)
        if name == "exam":
            one.add_argument("which", choices=("practice", "secret"))
            one.add_argument("--only")
        one.add_argument("--with", dest="mender", choices=("tuner", *PRICES), default="tuner")
        one.add_argument("--most", type=float)
    what.add_parser("sum")
    args = ask.parse_args()

    if args.what == "find":
        find(WORLD, args.fights)
    elif args.what == "prove":
        mend = Mend.read(json.loads(args.mend.read_text()))
        tricks = json.loads((cases.EXAM / "real.json").read_text())["tricks"]
        proof = prove(WORLD, apply(mend), tricks, effort=Effort(), say=print)
        print(words(proof))
        raise SystemExit(0 if proof.holds else 1)
    elif args.what == "mend":
        tricks = find(WORLD, 4000)
        if not tricks:
            raise SystemExit("No trick wins everything. There is nothing to mend.")
        log: list[dict] = []
        try:
            out = repair(WORLD, tricks, mender(args), rounds=3, effort=Effort(), keep=log.append, say=print)
        except Broke as stop:
            raise SystemExit(str(stop)) from stop
        there = exam.RUNS / f"{time.strftime('%Y-%m-%d-%H%M')}-real-{out.mender.replace(' ', '-')}.json"
        there.parent.mkdir(exist_ok=True)
        there.write_text(json.dumps({**out.plain(), "log": log}, indent=1, default=str))
        print(f"{exam.line('the real game', out)}\n{words(out.proof) if out.proof else ''}\n{there}")
    elif args.what == "exam":
        there = exam.sit(args.which, mender(args), only=args.only)
        print(json.dumps(exam.summary(there), indent=1))
    else:
        for there in sorted(p for p in exam.RUNS.glob("*") if p.is_dir()):
            s = exam.summary(there)
            print(
                f"{s['run']}: mended {s['mended']} of {s['of']}, hole closed in {s['closed']}, {s['fights']} fights, ${s['cost']}"
            )


if __name__ == "__main__":
    main()
