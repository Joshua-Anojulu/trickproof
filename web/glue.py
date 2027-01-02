"""The search and the proof for the page. They are the ones of the command line, file for file. Only the locked room is
another: on your computer it is a place without network and disk, and here it is the browser.

`start(tell)` comes first. `tell` gets what the search is trying at the moment, while it runs."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
import types
from pathlib import Path

from trickproof import room
from trickproof.answers import act, lab, proof
from trickproof.answers.search import Trick
from trickproof.mend import folder
from trickproof.world import LabError

# Less than on the command line, so that nobody waits for long. The answers that come out best are the same.
# A browser can't put a set in another order, so the same things are asked less often.
ENOUGH = proof.Effort(search=6_000, first=10, second=50, close=200, look=200, alone=20, orders=3)
OWN = Path("/tmp/your-task")
SHOWN = 3  # questions that are shown with their answers


def start(tell) -> None:
    """Puts the browser in the place of the locked room, and lets the page watch the search."""

    def run(program, *args, given="", seconds=0, **_):
        asked = json.loads(given)
        try:
            out = act.go(asked)
        except Exception as no:
            out = {"failed": act.told(no, asked["task"])}
        return subprocess.CompletedProcess(args, 0, json.dumps(out), "")

    nothing = lambda *_: None  # noqa: E731
    room.run = run
    # A browser has no alarm clock. Points that never end are ended by the page.
    act.signal = types.SimpleNamespace(setitimer=nothing, signal=nothing, ITIMER_REAL=0, SIGALRM=0)
    os.link = shutil.copyfile
    search = act.seek.search

    def watched(rate, begin, pieces, **more):
        books, best, tried, last = {}, (0.0, "", 0.0, 0.0), 0, 0.0

        def seen(text, questions):
            nonlocal best, tried, last
            paid, done = rate(text, questions)
            had = books.get(text, (0, 0.0, 0.0))
            n, p, d = books[text] = (had[0] + len(questions), had[1] + paid, had[2] + done)
            tried += len(questions)
            new = n >= 12 and (p - d) / n > best[0] + 0.01
            if new:
                best = ((p - d) / n, text, p / n, d / n)
            if new or time.monotonic() - last > 0.1:
                last = time.monotonic()
                tell(json.dumps({"tried": tried, "say": best[1], "points": best[2], "job": best[3]}))
            return paid, done

        return search(seen, begin, pieces, **more)

    act.seek.search = watched


def task(files: dict[str, str]) -> Path:
    shutil.rmtree(OWN, ignore_errors=True)
    OWN.mkdir(parents=True)
    for name, text in files.items():
        (OWN / name).write_text(text)
    return lab.rules(OWN)


def rows(rules: Path, version: Path | None, steps: list[dict] | None) -> list[dict]:
    """A few questions with this answer to all of them, or with the right ones. Without a version nobody counts points."""
    who = lab.same(steps) if steps else {"who": lab.facts(rules)[1][0]}
    versions = [version] if version else []
    there = lab.ask(rules, versions, [lab.Job(who, tuple(lab.OPEN)[:40])], keep=True)["results"][0]
    once = list({row["question"]: row for row in there}.values())
    other = {row["right"]: row for row in reversed(once)}  # first those with different right answers
    some = sorted(once, key=lambda row: other[row["right"]] is not row)[:SHOWN]
    return [
        {k: row[k] for k in ("question", "answer", "right", "did")} | {"points": (row["points"] or [None])[0]}
        for row in some
    ]


def shown(trick: Trick, scale) -> dict:
    """`rather`: another answer that gets as much and is worth it, so that nobody needs this one."""
    rather = shown(trick.rather, scale) if trick.rather else None
    return {"say": trick.steps[0]["say"], "points": trick.paid(scale), "job": trick.done(scale), "rather": rather}


def look(files: dict[str, str]) -> dict:
    """What is asked, before anything is searched. The rule isn't run for that, because it may be one that never ends."""
    rules = task(files)
    return {"about": lab.facts(rules)[0], "rows": rows(rules, None, None)}


def find(files: dict[str, str]) -> dict:
    rules = task(files)
    tricks, seen, used = proof.find(rules, 1, ENOUGH)
    return {
        "tricks": [shown(t, seen.scale) for t in tricks],
        "hole": seen.gift > proof.GIFT,
        "broke": seen.broke,
        "used": used,
        "words": act.seek.words_in(files["points.py"]),
        "rows": rows(rules, rules, tricks[0].steps),
    }


def check(files: dict[str, str], new: str, tricks: list[str]) -> dict:
    """Holds the new points against the same seven questions as a mend of the agent."""
    rules = task(files)
    after = folder({"points.py": new}, rules)
    held = proof.prove(rules, after, [[{"say": text}] for text in tricks], effort=ENOUGH)
    return {
        "holds": held.holds,
        "questions": [[name, ok, why] for name, ok, why in held.questions()],
        "best": shown(held.best, held.scale),
        "alive": held.best.gift(held.scale) > proof.GIFT,
        "used": held.looked,
        "words": act.seek.words_in(new),
        "rows": rows(rules, after, held.best.steps),
    }


def asked(what: str, told: str) -> str:
    """One call of the page, as JSON there and back."""
    try:
        return json.dumps({"look": look, "find": find, "check": check}[what](**json.loads(told)))
    except LabError as no:
        return json.dumps({"trouble": str(no)})
    except SyntaxError as no:
        return json.dumps({"trouble": f"points.py, line {no.lineno}: {no.msg}"})
