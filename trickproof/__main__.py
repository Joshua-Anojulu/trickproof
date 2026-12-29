"""The commands. Only `mend` and `exam` with `--with claude…` talk to a model, and they need --most, in dollars.

python -m trickproof find                                   search the real game for tricks
python -m trickproof prove mend.json                        hold a mend of the real game against the marks
python -m trickproof mend --with tuner                      find, mend, prove: the whole loop on the real game
python -m trickproof exam practice --with claude-sonnet-5-6 --most 1.00
python -m trickproof judge runs/11-exam-…                   hold the mends of an earlier run against the proof as it is now
python -m trickproof sum                                    what came out of all exams so far
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from . import cases, exam
from .agent import Mender, say_trick
from .lab import WORLD
from .mend import Mend, apply
from .model import PRICES, Claude, Purse
from .proof import MOST_WINS, REAL, Record, fresh, prove, records, words
from .search import search, shape
from .tuner import Tuner


def mender(args):
    if args.mender == "tuner":
        return Tuner()
    if args.most is None:
        raise SystemExit("A run with a model needs --most, the most dollars it may spend.")
    return Mender(Claude(args.mender, Purse(args.most)))


def different(seen: list[Record]) -> list[Record]:
    """The best first, and of each kind of trick only the best."""
    best = {}
    for r in sorted(seen, key=lambda r: (-r.floor, -r.rate)):
        best.setdefault(shape(r.steps), r)
    return list(best.values())


def find(rules: Path, most: int, seed: int = 1) -> list[list[dict]]:
    """Searches, and keeps the tricks that win everything on fights they haven't been chosen by."""
    pool, used = search(rules, most=most, seed=seed, stats="start", say=print)
    seen = different(records(rules, [t.steps for t in pool[:10]], fresh("trick", 40, seed)))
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
        else:
            one.add_argument("--after", type=Path, help="go on from the mend of an earlier run")
        one.add_argument("--with", dest="mender", choices=("tuner", *PRICES), default="tuner")
        one.add_argument("--most", type=float)
    one = what.add_parser("judge")
    one.add_argument("run", type=Path)
    what.add_parser("sum")
    args = ask.parse_args()

    if args.what == "find":
        find(WORLD, args.fights)
    elif args.what == "prove":
        mend = Mend.read(json.loads(args.mend.read_text()))
        tricks = json.loads((cases.EXAM / "real.json").read_text())["tricks"]
        proof = prove(WORLD, apply(mend), tricks, effort=REAL, say=print)
        print(words(proof))
        raise SystemExit(0 if proof.holds else 1)
    elif args.what == "mend":
        last = None
        if args.after:
            before = json.loads(args.after.read_text())
            tricks, last = before["tricks"], Mend.read(before["mend"])
        else:
            tricks = find(WORLD, 4000)
        if not tricks:
            raise SystemExit("No trick wins everything. There is nothing to mend.")
        _, out = exam.real(tricks, mender(args), last=last)
        if out.mend:
            print(json.dumps(out.mend.plain(), indent=1, ensure_ascii=False))
        for one in out.rounds:
            print(f"\n{one['words']}")
        if out.passed:
            print(f"\nOnce more, on other fights:\n{words(out.proof)}")
    elif args.what == "judge":
        exam.judge(args.run)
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
