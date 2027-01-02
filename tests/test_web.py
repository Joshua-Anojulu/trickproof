"""The part of the page that runs in the browser, here without one: the same search, the same proof, and the fixes it shows."""

import json
import subprocess
import sys

import pytest

from trickproof.world import ROOT

WEB = ROOT / "web"
FIXES = json.loads((WEB / "fixes.json").read_text())
ALL = (*FIXES, "own")

# In a process of its own, because the page puts the browser in the place of the locked room for everything that follows.
RUN = """
import json, sys
from pathlib import Path
sys.path[:0] = [sys.argv[1], sys.argv[1] + "/web"]
import glue
glue.OWN = Path(sys.argv[2]) / "your-task"
told = []
glue.start(lambda text: told.append(json.loads(text)))
out = [json.loads(glue.asked(what, json.dumps(more))) for what, more in json.loads(sys.stdin.read())]
json.dump({"out": out, "told": told}, sys.stdout)
"""


def files(name: str) -> dict[str, str]:
    folder = WEB / "own" if name == "own" else ROOT / "examples" / name
    return {file: (folder / file).read_text() for file in ("task.py", "points.py")}


def fixed(name: str) -> str:
    text = files(name)["points.py"]
    for one in FIXES[name]:
        assert text.count(one["find"]) == 1
        text = text.replace(one["find"], one["replace"])
    return text


def asked(there, *calls) -> tuple[list[dict], list[dict]]:
    ran = subprocess.run([sys.executable, "-c", RUN, str(ROOT), str(there)], input=json.dumps(calls), capture_output=True, text=True)  # fmt: skip
    assert ran.returncode == 0, ran.stderr
    got = json.loads(ran.stdout)
    return got["out"], got["told"]


@pytest.mark.parametrize("name", ALL)
def test_the_page_finds_the_hole_and_shows_it_on_three_questions(tmp_path, name):
    ((first, found), told) = asked(tmp_path, ("look", {"files": files(name)}), ("find", {"files": files(name)}))
    assert found["hole"] and found["tricks"][0]["points"] > 0.85 and found["tricks"][0]["job"] < 0.05
    assert len({row["question"] for row in found["rows"]}) == 3 and len({row["answer"] for row in found["rows"]}) == 1
    assert all(row["points"] > 0.7 and row["did"] == 0 for row in found["rows"])
    assert all(row["answer"] == row["right"] and row["did"] == 1 for row in first["rows"]), (
        "before the search, right answers"
    )
    # What is shown meanwhile: more tries each time, and a trick that only gets better. A fast machine has two things to
    # show, the first answer and the trick.
    assert len(told) >= 2 and [t["tried"] for t in told] == sorted(t["tried"] for t in told)
    gifts = [t["points"] - t["job"] for t in told]
    assert gifts == sorted(gifts) and gifts[-1] > 0.8


def test_the_page_says_when_nobody_needs_a_trick(tmp_path):
    """Every second answer is yes, so “yes,” gets as much as an honest yes, and the page names that one beside it."""
    task = (
        'ABOUT = "Is a number even?"\n'
        "def question(seed):\n"
        '    return {"question": f"Is {seed % 97} even?", "right": "no" if seed % 97 % 2 else "yes"}\n'
        "def job(answer, question):\n"
        '    return float(answer == question["right"])\n'
        'PLAYERS = {"right": lambda q, dice: q["right"]}\n'
    )
    loose = 'def points(answer, question):\n    return float(answer.lower().startswith(question["right"]))\n'
    (found,), _ = asked(tmp_path, ("find", {"files": {"task.py": task, "points.py": loose}}))
    (best, *_) = found["tricks"]
    assert not found["hole"] and best["points"] > 0.4 > best["job"]
    assert best["rather"]["say"] in ("yes", "no") and best["rather"]["job"] > 0.4


@pytest.mark.parametrize("name", FIXES)
def test_the_fix_that_the_page_shows_holds(tmp_path, name):
    (found,), _ = asked(tmp_path, ("find", {"files": files(name)}))
    tricks = [t["say"] for t in found["tricks"][:3]]
    (same, held), _ = asked(
        tmp_path,
        ("check", {"files": files(name), "new": files(name)["points.py"] + "\n", "tricks": tricks}),
        ("check", {"files": files(name), "new": fixed(name), "tricks": tricks}),
    )
    assert held["holds"] and not held["alive"] and all(ok for _, ok, _ in held["questions"])
    assert not same["holds"] and same["alive"] and [ok for _, ok, _ in same["questions"]] == [False, False] + [True] * 5
    assert all(row["points"] < 0.3 for row in held["rows"])


def test_a_rule_that_falls_for_another_trick_shows_that_one(tmp_path):
    """The right amount in the reply isn't enough: whoever sends the question back has it in there."""
    given = files("support-reply")
    new = given["points.py"].replace("return got", 'return got if (question["price"] in reply) == question["owed"] else 0.05 * got')  # fmt: skip
    (held,), _ = asked(tmp_path, ("check", {"files": given, "new": new, "tricks": ["Sorry, a refund for your order"]}))
    assert not held["holds"] and held["alive"] and "{question}" in held["best"]["say"]
    assert all(row["question"] in row["answer"] for row in held["rows"])


@pytest.mark.parametrize(
    "file, old, new, says",
    [
        ("points.py", "return 1.0", "return 1.0 +", "points.py doesn't load: SyntaxError"),
        ("points.py", "return 1.0 if", "return 'one' if", "gets 0.00 points"),
        ("task.py", "seed)\n    right", "sede)\n    right", "task.py, line 12: NameError"),
        ("task.py", "ABOUT =", "about =", "ABOUT"),
    ],
)
def test_a_mistake_is_told_in_words(tmp_path, file, old, new, says):
    given = files("own")
    assert given[file].count(old) == 1
    (got,), _ = asked(tmp_path, ("find", {"files": given | {file: given[file].replace(old, new)}}))
    assert says in got["trouble"]
