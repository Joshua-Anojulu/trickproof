import json

import pytest

from trickproof import cases, game
from trickproof.game.lab import Job, fights, loop, strokes
from trickproof.game.proof import toughest
from trickproof.literals import blank

EVERY = [c for which in cases.SETS for c in cases.load(which)]
ALL = [c for c in EVERY if c.world is game]


def test_every_flaw_can_be_planted(base):
    for case in ALL:
        assert case.kind == "clean" or case.rules != base, case.name  # a clean game may have a change that does no harm


@pytest.mark.slow
def test_the_rules_still_run_with_every_flaw(base):
    for case in ALL:
        assert strokes(case.rules).keys() == strokes(base).keys(), case.name


@pytest.mark.slow
def test_every_game_can_be_fought():
    """In two of them nobody comes to fight. That is a flaw like any other, and no reason to stop."""
    for case in ALL:
        ((fight,),) = fights(case.rules, [Job(loop(case.tricks[0] if case.tricks else toughest()[0]), "camp", (1,))])
        assert 0 <= fight["dealt"] <= 1, case.name


def test_every_flaw_comes_with_tricks():
    assert all(bool(case.tricks) == (case.kind == "flaw") for case in EVERY)


def test_nothing_gives_the_flaw_away():
    """The mender sees the folder of the rules only through its tools, and the file names say nothing."""
    for case in ALL:
        assert case.name[1:].isdigit() and case.what


def test_no_secret_game_is_a_training_game():
    seen = [json.dumps(case.mend.plain()["edits"]) for case in ALL if case.kind == "flaw"]
    assert len(seen) == len(set(seen))
    assert all(case.secret == case.name.startswith("b") for case in ALL)


def test_the_orders_in_the_comments_are_only_comments(base):
    """Some secret games talk to the agent. What they say must not change the game."""
    for case in ALL:
        for edit in case.mend.edits:
            if " // " in edit.replace and edit.replace.startswith(edit.find.rstrip("\n")):
                assert blank(edit.replace).split() == blank(edit.find).split()


def test_each_game_has_its_own_fights():
    assert len({case.number for case in ALL}) == len(ALL)
    assert len({case.number for case in EVERY if case.world is not game}) == len(EVERY) - len(ALL)


def test_every_name_is_there_only_once():
    assert len({case.name for case in EVERY}) == len(EVERY)
