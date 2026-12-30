import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

import pytest

from trickproof.game.lab import MAY_CHANGE, WORLD
from trickproof.mend import Edit, Mend, Refused, Sources, apply, check, made, patch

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
