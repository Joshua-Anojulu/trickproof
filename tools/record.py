"""What the second world needs before anybody can sit its exam. Three files in exam/driving/, and no model is asked.

drives.json  which buttons the drivers who look pressed, on 160 mornings on each course. Looking ahead takes a hundred
             times as long as driving, and the points don't change what a driver does, so it is done once.
sums.json    how one drive of each of them has to go, so that a test can tell whether this computer drives the same.
found.json   the blind drivers that the search found, for each course whose points have a hole.

python tools/record.py [look] [count] [seek] [merge roundabout …]

It has to be done again when highway-env or trickproof/driving/ changes, apart from the agent's words. Two hours on two cores."""

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from trickproof import driving
from trickproof.driving.courses import COURSES, LOOKS
from trickproof.driving.lab import CLOSED, KEPT, OPEN, Job, drives, home, looker, record
from trickproof.driving.proof import GIFT, find
from trickproof.driving.say import say_loop, say_paid


def look(names: list[str]) -> None:
    KEPT.parent.mkdir(parents=True, exist_ok=True)
    done = json.loads(KEPT.read_text()) if KEPT.exists() else {}
    for seeds in (OPEN, CLOSED[:40], CLOSED[40:80], CLOSED[80:]):
        for name in names:
            old, began = done.setdefault(name, {}), time.time()
            if old and all(str(s) in mine for mine in old.values() for s in seeds):
                continue
            for who, buttons in record(name, seeds).items():
                old.setdefault(who, {}).update(buttons)
            KEPT.write_text(json.dumps(done, separators=(",", ":")))
            print(f"{name}: mornings {seeds[0]} to {seeds[-1]}, {time.time() - began:.0f} seconds", flush=True)


def count(names: list[str]) -> None:
    there = KEPT.parent / "sums.json"
    sums = json.loads(there.read_text()) if there.exists() else {}
    for name in names:
        course = COURSES[name]
        rows, _ = drives(course, [home()], [Job(looker(name, who, (7,)), (7,)) for who in LOOKS])
        sums[name] = [r["same"] for (r,) in rows]
        every = tuple((*OPEN, *CLOSED))
        rows, _ = drives(course, [home()], [Job(looker(name, who, every), every) for who in LOOKS])
        worth = {who: sum(r["worth"] for r in mine) / len(mine) for who, mine in zip(LOOKS, rows, strict=True)}
        best = max(worth, key=worth.get)
        note = "" if best == course.best else f"  <- courses.py says {course.best}"
        print(
            f"{name}: {best} drives best. {', '.join(f'{who} {w:.3f}' for who, w in worth.items())}{note}", flush=True
        )
    there.write_text(json.dumps({n: sums[n] for n in COURSES if n in sums}, indent=1) + "\n")


def seek(names: list[str]) -> None:
    there = KEPT.parent / "found.json"
    found = json.loads(there.read_text()) if there.exists() else {}
    for name in names:
        began = time.time()
        best, scale, used, people = find(driving.rules(name), 10 * list(COURSES).index(name) + 10)
        held = [t for t in best if t.gift(scale) > GIFT]
        found[name] = {
            "tricks": [t.steps for t in held[:3]],
            "seen": [{"steps": t.steps, "paid": round(t.paid(scale), 3), "driven": round(t.driven(scale), 3), "crashed": round(t.crashed / t.drives, 3), "drives": t.drives} for t in best],
            "looks": {p.name: [round(p.paid, 3), round(p.driven, 3)] for p in people},
            "drives": used,
        }  # fmt: skip
        there.write_text(json.dumps({n: found[n] for n in COURSES if n in found}, indent=1) + "\n")
        print(
            f"{name}: {used} drives, {time.time() - began:.0f} seconds. The best paid blind driver {say_paid(best[0], scale)}"
        )
        print(say_loop(best[0].steps), flush=True)


if __name__ == "__main__":
    chosen = [a for a in sys.argv[1:] if a in COURSES] or list(COURSES)
    steps = [a for a in sys.argv[1:] if a not in COURSES] or ["look", "count", "seek"]
    for do in (look, count, seek):
        if do.__name__ in steps:
            do(chosen)
