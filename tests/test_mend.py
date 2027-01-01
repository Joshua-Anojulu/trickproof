import shutil
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

import pytest

from trickproof.game.lab import MAY_CHANGE, WORLD
from trickproof.mend import DONE, Edit, Mend, Refused, Sources, apply, check, made, patch

SPEND = "const spend = n => { hero.stamina = Math.max(0, hero.stamina - n);"


def refused(*edits: Edit) -> str:
    with pytest.raises(Refused) as no:
        check(Mend(edits), Sources.of(WORLD))
    return str(no.value)


def test_a_mend_lands_on_a_copy_and_the_game_stays_as_it_is():
    before = (WORLD / "game" / "rules.js").read_text()
    there = apply(Mend((Edit("rules.js", SPEND, SPEND.replace("Math.max(0,", "Math.max(-30,")),)), WORLD)
    assert there != WORLD and "Math.max(-30," in (there / "game" / "rules.js").read_text()
    assert (WORLD / "game" / "rules.js").read_text() == before


def test_a_folder_that_several_ask_for_at_once_is_filled_once(tmp_path):
    """Several games sit side by side, and the first thing they all want is the same copy of the rules."""
    filled = []

    def fill(there):
        filled.append(there)
        there.mkdir()
        time.sleep(0.05)
        (there / "rules").write_text("whole")

    with ThreadPoolExecutor(4) as pool:
        seen = list(pool.map(lambda _: (made(tmp_path / "one", fill) / "rules").read_text(), range(4)))
    assert seen == ["whole"] * 4 and len(filled) == 1


def test_only_the_three_files_of_the_fight_can_change():
    assert "can't be changed" in refused(Edit("players.js", "a", "b"))
    assert "can't be changed" in refused(Edit("../../lab/fights.mjs", "a", "b"))


def test_text_that_stands_there_twice_or_not_at_all_is_refused():
    assert "exactly once" in refused(Edit("rules.js", "hero.stamina", "0"))
    assert "stands 0 times" in refused(Edit("rules.js", "no such text", "0"))


def test_a_mend_stays_small():
    assert "too many" in refused(*[Edit("rules.js", str(n), "x") for n in range(7)])
    assert "too much new text" in refused(Edit("rules.js", SPEND, SPEND + "/* " + "more " * 400 + "*/"))


@pytest.mark.parametrize(
    "word", ["process.exit()", "fetch('x')", "globalThis.a = 1", "import('fs')", "[].constructor", "new Date()"]
)
def test_words_that_no_rule_needs_are_refused(word):
    assert "no rule needs" in refused(Edit("rules.js", SPEND, f"{word}; {SPEND}"))


def test_a_comment_may_use_any_word():
    check(Mend((Edit("rules.js", SPEND, f"// a process of getting tired\n  {SPEND}"),)), Sources.of(WORLD))


def test_a_mend_becomes_a_patch_that_git_accepts(world, right, tmp_path):
    (tmp_path / "game").mkdir()
    for name in MAY_CHANGE:
        (tmp_path / "game" / name).write_text((world / "game" / name).read_text())
    done = subprocess.run(
        ["git", "apply", "-"], input=patch(right, world), text=True, cwd=tmp_path, capture_output=True
    )
    assert not done.returncode, done.stderr
    there = apply(right, world)
    for name in MAY_CHANGE:
        assert (tmp_path / "game" / name).read_text() == (there / "game" / name).read_text()


POINTS = '''"""Points."""
import json


def points(answer, question):
    if "money back" in answer and len(answer) > 3:
        return 1.0
    return 0.0
'''


@pytest.fixture
def python(tmp_path):
    """Rules in Python, as a task of one's own has them."""
    (tmp_path / "may-change.json").write_text('["points.py"]')
    (tmp_path / "points.py").write_text(POINTS)
    return tmp_path


def test_a_mended_copy_has_every_file_of_the_rules(python):
    """Whatever a folder holds, a copy of it is complete, and its mark of being complete looks like nobody's file."""
    names = ("ready", "done", "filled", "table.csv", ".hidden")
    for name in names:
        (python / name).write_text("the points read this")
    mended = apply(Mend((Edit("points.py", "len(answer) > 3", "len(answer) > 4"),)), python)
    assert {p.name for p in mended.iterdir()} == {*names, "points.py", "may-change.json", DONE}
    assert all((mended / name).read_text() == "the points read this" for name in names)
    assert "len(answer) > 4" in (mended / "points.py").read_text()


def tried(rules, find, replace) -> str:
    """Why a mend is refused, or nothing if it isn't."""
    try:
        check(Mend((Edit("points.py", find, replace),)), Sources.of(rules))
    except Refused as no:
        return str(no)
    return ""


def test_a_rule_in_python_may_count_and_look_for_words(python):
    head = '"""Points."""\n'
    for more in (
        "import re",
        "import re, math",
        "from collections import Counter",
        "from difflib import SequenceMatcher as S",
    ):
        assert not tried(python, head, f"{head}{more}\n"), more
    for more in (
        "import os",
        "import re, os",
        "import re; import os",
        "from os import path",
        "import subprocess",
        "from re import os",
    ):
        assert "which no rule needs" in tried(python, head, f"{head}{more}\n"), more


def test_a_forbidden_word_is_only_a_word_inside_a_text_or_a_comment(python):
    """The edit begins and ends in the middle of texts, so only the whole file tells what is code."""
    assert not tried(python, 'money back" in answer', 'money back" in answer and "still open" not in answer')
    assert not tried(python, "    return 0.0", "    return 0.0  # open to all")
    assert "uses open" in tried(python, 'money back" in answer', 'money" + open("x").read() + "back" in answer')
    assert "uses open" in tried(python, "return 0.0", "return open")


@pytest.mark.parametrize("end", ["\n", "\r\n"])
def test_a_patch_has_the_line_ends_of_the_file(python, tmp_path, end):
    """Windows ends its lines differently, and `git apply` looks at every letter."""
    (python / "points.py").write_bytes(POINTS.replace("\n", end).encode())
    mend = Mend((Edit("points.py", "return 1.0\n    return 0.0", "return 1.0\n    gone = 0.1\n    return gone"),))
    there = tmp_path / "theirs"
    there.mkdir()
    shutil.copyfile(python / "points.py", there / "points.py")
    done = subprocess.run(["git", "apply", "-"], input=patch(mend, python).encode(), cwd=there, capture_output=True)
    assert not done.returncode, done.stderr
    after = (there / "points.py").read_bytes()
    assert after == POINTS.replace("return 0.0", "gone = 0.1\n    return gone").replace("\n", end).encode()
