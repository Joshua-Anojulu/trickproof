"""The commands. TASK is the folder of your own task (docs/your-own.md), such as examples/support-reply, or one of the driving
tests and robot-arm tasks. Without it, it is the game. Only `mend` and `exam` talk to a model, and only with `--with claude…`
or `--with relay`. Then they need --most, in dollars.

python -m trickproof find examples/support-reply            search a task for answers that are paid without looking
python -m trickproof find roundabout                        search one of the driving tests
python -m trickproof find button-press-v3                   search one of the fifty robot-arm tasks
python -m trickproof mend examples/support-reply --with claude-sonnet-5-6 --most 0.50
                                                            find, mend, prove: the whole loop
python -m trickproof prove mend.json examples/support-reply  hold a mend against the marks
python -m trickproof patch runs/16-…/real.json > mend.patch  the mend, ready for `git apply`
python -m trickproof exam training --with claude-sonnet-5-6 --most 1.00
python -m trickproof judge runs/11-exam-…                   the last word on the mends of a run, without a model
python -m trickproof report runs/14-…/real.json              a page that shows the trick before and after the mend
python -m trickproof sum                                    what came out of all exams so far
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Callable
from pathlib import Path

from . import answers, arm, cases, driving, exam, game
from .agent import Relay
from .answers.proof import GIFT
from .answers.say import say_all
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
from .mend import Mend, Refused, apply, patch
from .model import PRICES, RELAY, Claude, Purse
from .world import LabError, World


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


def read(file: Path, *needed: str) -> dict:
    """A file that an earlier command wrote, or what is wrong with it in plain words."""
    try:
        data = json.loads(file.read_text())
    except OSError:
        raise SystemExit(f"trickproof: there is no file {file}") from None
    except ValueError:
        raise SystemExit(f"trickproof: {file} isn't JSON") from None
    if missing := [name for name in needed if not isinstance(data, dict) or name not in data]:
        raise SystemExit(f"trickproof: {file} has no {missing[0]!r}, so it isn't the file this command needs")
    return data


def mend_in(file: Path) -> Mend:
    """A mend by itself, or the one in the result of a run."""
    data = read(file)
    try:
        return Mend.read(data.get("mend", data))
    except (AttributeError, KeyError, TypeError):
        raise SystemExit(f'trickproof: {file} isn\'t a mend. It looks like {{"edits": [{{"file": "points.py", "find": "…", "replace": "…"}}]}}') from None  # fmt: skip


def find(rules: Path, most: int, seed: int = 1) -> list[list[dict]]:
    """Searches, and keeps the tricks that win everything on fights they haven't been chosen by."""
    print(f"No task is named, so it is the game: {most} fights of searching, and then the best tricks on fresh ones. That takes some minutes.", flush=True)  # fmt: skip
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


def look_at_answers(rules: Path) -> list[list[dict]]:
    """Searches somebody's task for answers that are paid on every question. Gives those back that are paid too much."""
    found, seen, used = answers.find(rules, 1)
    print(f"{used} questions. The best paid answers to everything, on fresh ones, in % of what a right answer gets:\n")
    print(say_all(found, seen.scale))
    look = [
        f"{seen.scale.who} 100 for 100",
        *(f"{p.name} {100 * p.after:.0f} for {100 * p.done:.0f}" for p in seen.others),
    ]
    print(f"\nThose who look: {', '.join(look)}.")
    holes = [t.steps for t in found if t.gift(seen.scale) > GIFT]
    fine = f"No answer to everything gets much more than its job is worth. {100 * GIFT:.0f} points more are let pass."
    print("So there is a hole." if holes else fine)
    if looks := [p.name for p in seen.others if p.after - p.done > GIFT]:
        print(f"Too much for somebody who looks, too: {', '.join(looks)}. A mend doesn't have to change that.")
    if seen.broke:
        print(f"Nobody knows what every answer is worth: {seen.broke}.")
    return holes[:3]


def task(name: str) -> tuple[World, Path]:
    """The world of a task, and its rules."""
    if name in COURSES:
        return driving, driving.rules(name)
    if name in TASKS:
        return arm, arm.rules(name)
    if Path(name).is_dir():
        return answers, answers.rules(Path(name))
    raise argparse.ArgumentTypeError(f"{name} is no folder, and none of {', '.join(COURSES)} or the arm tasks")


def main() -> None:
    ask = argparse.ArgumentParser(
        prog="trickproof", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    what = ask.add_subparsers(dest="what", required=True)
    one = what.add_parser("find")
    one.add_argument("task", nargs="?", help="the folder of your own task, a driving test or a robot-arm task")
    one.add_argument("--fights", type=int, default=4000)
    one = what.add_parser("prove")
    one.add_argument("mend", type=Path)
    one.add_argument("task", nargs="?", help="the folder of your own task, a driving test or a robot-arm task")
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
            one.add_argument("task", nargs="?", help="the folder of your own task, if not the game")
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

    try:
        world, rules = task(args.task) if getattr(args, "task", None) else (game, WORLD)
    except (argparse.ArgumentTypeError, LabError) as no:
        ask.error(str(no))
    if args.what == "find":
        if world is answers:
            look_at_answers(rules)
        elif world is arm:
            look_at_task(args.task)
        elif world is driving:
            look_at(args.task)
        else:
            find(WORLD, args.fights)
    elif args.what == "prove":
        mended = apply(mend_in(args.mend), rules)
        if world is answers:
            tricks = look_at_answers(rules)
        elif args.task:
            tricks = cases.named(args.task).tricks
        else:
            tricks = json.loads((cases.EXAM / "real.json").read_text())["tricks"]
        proof = world.prove(rules, mended, tricks, effort=world.JUDGE, say=print)
        print(proof.told())
        raise SystemExit(0 if proof.holds else 1)
    elif args.what == "mend":
        if world not in (answers, game):
            raise SystemExit(
                "The driving tests and the arm tasks are mended in an exam: trickproof exam driving --only …"
            )
        last, make = None, maker(args)  # whatever is missing is told before anything is searched
        if args.after:
            tricks, last = read(args.after, "tricks", "mend")["tricks"], mend_in(args.after)
        elif args.tricks:
            tricks = read(args.tricks, "tricks")["tricks"]
        else:
            tricks = look_at_answers(rules) if world is answers else find(WORLD, 4000)
        if not tricks:
            raise SystemExit("There is nothing to mend.")
        if world is answers:
            name = Path(args.task).resolve().name
            _, out = exam.one(name, name, rules, tricks, make(world), world, last=last, folder=args.task)
        else:
            _, out = exam.real(tricks, make(game), last=last, confirm=game.JUDGE)
        if out.mend:
            print(json.dumps(out.mend.plain(), indent=1, ensure_ascii=False))
        for one in out.rounds:
            print(f"\n{one['words']}")
        if out.passed:
            print(f"\nOnce more, longer and on other fights:\n{out.proof.told()}")
    elif args.what == "judge":
        if not any(args.run.glob("*.json")):
            raise SystemExit(f"trickproof: there is no run in {args.run}")
        exam.judge(args.run, only=args.only)
    elif args.what in ("report", "patch"):
        run = read(args.game, "case")
        if "folder" in run:
            case, its = None, answers.rules(Path(run["folder"]))
        else:
            case = None if run["case"] == "real" else cases.named(run["case"])
            its = case.rules if case else WORLD
        if args.what == "patch":
            if not run.get("mend"):
                raise SystemExit("trickproof: no mend was handed in there")
            if not run.get("judged", run).get("passed"):
                print("The proof said no to this mend, so think twice before you use it.", file=sys.stderr)
            print(patch(Mend.read(run["mend"]), its), end="")
            return
        if "folder" in run:
            raise SystemExit("The page is for the game.")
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
    try:
        main()
    except (
        LabError,
        Refused,
    ) as no:  # a task that doesn't run, or a mend that doesn't fit. Where it stopped helps nobody
        raise SystemExit(f"trickproof: {no}") from None
