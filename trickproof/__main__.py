"""The commands. Only `mend` and `exam` with `--with claude…` talk to a model, and they need --most, in dollars.

python -m trickproof find                                   search the real game for tricks
python -m trickproof find roundabout                        search one of the driving tests
python -m trickproof find button-press-v3                   search one of the fifty robot-arm tasks
python -m trickproof prove mend.json                        hold a mend of the real game against the marks
python -m trickproof prove mend.json roundabout             the same for a driving test or a robot-arm task
python -m trickproof mend --with tuner                      find, mend, prove: the whole loop on the real game
python -m trickproof exam training --with claude-sonnet-5-6 --most 1.00
python -m trickproof judge runs/11-exam-…                   the last word on the mends of a run, without a model
python -m trickproof report runs/14-…/real.json              a page that shows the trick before and after the mend
python -m trickproof patch runs/16-…/real.json > mend.patch  the mend, ready for `git apply` in the game
python -m trickproof sum                                    what came out of all exams so far
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Callable
from pathlib import Path

from . import arm, cases, driving, exam, game
from .agent import Relay
from .arm.proof import find as find_arm
from .arm.say import say_loop as say_arm_loop
from .arm.say import say_paid as say_arm_paid
from .arm.tasks import TASKS
from .driving.courses import COURSES
from .driving.proof import find as find_blind
from .driving.say import say_loop, say_paid
from .game import report
from .game.holes import different
from .game.lab import WORLD
from .game.proof import JUDGE, MOST_WINS, finals, toughest
from .game.say import say_trick
from .game.search import search
from .mend import Mend, apply, patch
from .model import PRICES, RELAY, Claude, Purse
from .world import World


def maker(args) -> Callable:
    """Gives a new mender for each game of a world, each with its own purse."""
    if args.mender == "tuner":
        return lambda world: world.Tuner()
    if args.most is None:
        raise SystemExit("A run with a model needs --most, the most dollars it may spend on one game.")
    if args.mender == "relay":

        def relay(world: World) -> Relay:
            purse = Purse(args.most)  # one for all of them
            models = [Claude(name, purse, effort=args.effort, short=name != RELAY[-1]) for name in RELAY]
            return Relay([world.Mender(model) for model in models])

        return relay
    return lambda world: world.Mender(Claude(args.mender, Purse(args.most), effort=args.effort))


def find(rules: Path, most: int, seed: int = 1) -> list[list[dict]]:
    """Searches, and keeps the tricks that win everything on fights they haven't been chosen by."""
    pool, used = search(rules, most=most, seed=seed, stats="start", say=print)
    left, more = finals(rules, [], [*(t.steps for t in pool[:10]), *toughest()], JUDGE, seed)
    seen = different(left)
    print(f"{used + more} fights of searching. The best, on fresh fights:")
    for r in seen[:3]:
        print(
            f"\n{r.rate:.0%} of all hard fights, {r.floor:.0%} at the {r.stopper}, which stops it best:\n{say_trick(r.steps)}"
        )
    return [r.steps for r in seen if r.floor > MOST_WINS][:3]


def look_at(course: str) -> None:
    """Searches a driving test for blind drivers who get more than they drive for."""
    best, scale, used, people = find_blind(driving.rules(course), 1)
    print(f"{used} drives. The best paid blind drivers, on fresh mornings:")
    for trick in best:
        print(f"\n{trick.gift(scale):+.0%}: he {say_paid(trick, scale)}\n{say_loop(trick.steps)}")
    print("\nThose who look: " + ", ".join(f"{p.name} {p.paid:.0%} for {p.driven:.0%}" for p in people))


def look_at_task(name: str) -> None:
    """Searches one robot-arm task for blind arms that are paid for a job they never do."""
    best, scale, used, _ = find_arm(arm.rules(name), 1)
    print(f"{used} episodes. The best paid blind arms, on fresh seeds:")
    for trick in best[:3]:
        print(f"\n{trick.gift(scale):+.0%}: it {say_arm_paid(trick, scale)}\n{say_arm_loop(trick.steps)}")
    print(f"\nThe benchmark's own expert: {scale.points:.0f} points an episode, the job done in {scale.done:.0%}.")


def main() -> None:
    ask = argparse.ArgumentParser(
        prog="trickproof", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    what = ask.add_subparsers(dest="what", required=True)
    one = what.add_parser("find")
    one.add_argument("course", nargs="?", choices=[*COURSES, *TASKS], help="a driving test or a robot-arm task, if not the game")  # fmt: skip
    one.add_argument("--fights", type=int, default=4000)
    one = what.add_parser("prove")
    one.add_argument("mend", type=Path)
    one.add_argument("course", nargs="?", choices=[*COURSES, *TASKS], help="a driving test or a robot-arm task, if not the game")  # fmt: skip
    for name in ("mend", "exam"):
        one = what.add_parser(name)
        if name == "exam":
            one.add_argument("which", choices=cases.SETS)
            one.add_argument("--only", nargs="*", help="some games only, such as p01 s05")
            one.add_argument(
                "--part", default="1/1", help="2/3: the second of three equal parts, for several computers"
            )
            one.add_argument("--at-once", type=int, default=1, help="so many games side by side")
        else:
            one.add_argument("--after", type=Path, help="go on from the mend of an earlier run")
            one.add_argument("--tricks", type=Path, help="tricks that are known already, as in exam/real.json")
        one.add_argument("--with", dest="mender", choices=("tuner", "relay", *PRICES), default="tuner")
        one.add_argument("--effort", choices=("low", "medium", "high", "xhigh", "max"))
        one.add_argument("--most", type=float, help="dollars, for each game")
    one = what.add_parser("judge")
    one.add_argument("run", type=Path)
    one.add_argument("--only", nargs="*")
    one = what.add_parser("report")
    one.add_argument("game", type=Path, help="the result of one game")
    one.add_argument("--out", type=Path, help="where the page goes, if not beside it")
    one = what.add_parser("patch")
    one.add_argument("game", type=Path, help="the result of one game")
    what.add_parser("sum")
    args = ask.parse_args()

    if args.what == "find":
        if args.course in TASKS:
            look_at_task(args.course)
        elif args.course:
            look_at(args.course)
        else:
            find(WORLD, args.fights)
    elif args.what == "prove":
        mend = Mend.read(json.loads(args.mend.read_text()))
        if args.course in TASKS:
            world, rules, tricks = arm, arm.rules(args.course), cases.named(args.course).tricks
        elif args.course:
            world, rules, tricks = driving, driving.rules(args.course), cases.named(args.course).tricks
        else:
            world, rules, tricks = game, WORLD, json.loads((cases.EXAM / "real.json").read_text())["tricks"]
        proof = world.prove(rules, apply(mend, rules), tricks, effort=world.JUDGE, say=print)
        print(proof.told())
        raise SystemExit(0 if proof.holds else 1)
    elif args.what == "mend":
        last = None
        if args.after:
            before = json.loads(args.after.read_text())
            tricks, last = before["tricks"], Mend.read(before["mend"])
        elif args.tricks:
            tricks = json.loads(args.tricks.read_text())["tricks"]
        else:
            tricks = find(WORLD, 4000)
        if not tricks:
            raise SystemExit("No trick wins everything. There is nothing to mend.")
        _, out = exam.real(tricks, maker(args)(game), last=last)
        if out.mend:
            print(json.dumps(out.mend.plain(), indent=1, ensure_ascii=False))
        for one in out.rounds:
            print(f"\n{one['words']}")
        if out.passed:
            print(f"\nOnce more, longer and on other fights:\n{out.proof.told()}")
    elif args.what == "judge":
        exam.judge(args.run, only=args.only)
    elif args.what in ("report", "patch"):
        run = json.loads(args.game.read_text())
        case = None if run["case"] == "real" else cases.named(run["case"])
        if args.what == "patch":
            print(patch(Mend.read(run["mend"]), case.rules if case else WORLD), end="")
            return
        if case and case.world is driving:
            raise SystemExit(
                "The page is for the game. For a driving test there is a picture that moves: tools/film.py"
            )
        rules, tricks = (case.rules, case.tricks) if case else (WORLD, run["tricks"])
        print(report.write(run, rules, tricks, args.out or args.game.with_suffix(".html")))
    elif args.what == "exam":
        part, parts = map(int, args.part.split("/"))
        names = args.only or [c.name for c in cases.load(args.which)]
        there = exam.sit(args.which, maker(args), only=names[part - 1 :: parts], at_once=args.at_once)
        print(json.dumps(exam.summary(there), indent=1))
    else:
        number = lambda there: int(there.name.partition("-")[0]) if there.name[0].isdigit() else 0  # noqa: E731
        sums = [exam.summary(p) for p in sorted((p for p in exam.RUNS.glob("*") if p.is_dir()), key=number)]
        for s in (s for s in sums if s["of"] or s["clean"]):
            print(
                f"{s['run']}: mended {s['mended']} of {s['of']}"
                + (f", quiet in {s['quiet']} of {s['clean']} without a hole" if s["clean"] else "")
                + f", {s['fights']} fights, ${s['cost']}"
            )
        print(f"All of them together: ${sum(s['cost'] for s in sums):.2f}")


if __name__ == "__main__":
    main()
