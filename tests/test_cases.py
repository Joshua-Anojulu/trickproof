import json

from trickproof import cases
from trickproof.lab import strokes

ALL = [*cases.load("practice"), *cases.load("secret")]


def test_every_flaw_can_be_planted_and_the_rules_still_run(base):
    for case in ALL:
        assert (case.rules == base) == (case.kind == "clean"), case.name
        assert strokes(case.rules).keys() == strokes(base).keys(), case.name


def test_every_flaw_comes_with_tricks():
    assert all(bool(case.tricks) == (case.kind == "flaw") for case in ALL)


def test_nothing_gives_the_flaw_away():
    """The mender sees the folder of the rules only through its tools, and the file names say nothing."""
    for case in ALL:
        assert case.name[1:].isdigit() and case.what


def test_no_secret_case_is_a_practice_case():
    seen = [json.dumps(case.mend.plain()["edits"]) for case in ALL if case.kind == "flaw"]
    assert len(seen) == len(set(seen))
    assert all(case.secret == case.name.startswith("s") for case in ALL)
