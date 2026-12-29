"""The proof has to say no when it should. Small numbers of fights, so only clear cases are tried here."""

import pytest

from trickproof.lab import WORLD
from trickproof.mend import Edit, Mend, apply
from trickproof.proof import SMALL, fresh, honest, prove, records, words


@pytest.fixture(scope="module")
def mended(base, roll_and_heavy):
    return prove(WORLD, base, [roll_and_heavy], effort=SMALL)


def verdicts(proof):
    return [ok for _, ok, _ in proof.questions()]


def test_the_trick_wins_everything_in_the_real_game(roll_and_heavy):
    (record,) = records(WORLD, [roll_and_heavy], fresh("trick", 6, 99))
    assert record.floor > 0.5


def test_the_mend_closes_the_real_hole(mended):
    assert mended.closed and mended.strokes_same and mended.repeats
    assert "yes  The known tricks don't win everything any more" in words(mended)


def test_changing_nothing_proves_nothing(roll_and_heavy):
    proof = prove(WORLD, WORLD, [roll_and_heavy], effort=SMALL)
    assert not proof.closed and proof.fair and proof.touched == 0


def test_stronger_foes_are_no_mend(base):
    harder = apply(
        Mend(
            (
                Edit("fight.js", "harder: [1, 1.4, 1.5, 1.6]", "harder: [4, 5, 6, 7]"),
                Edit("fight.js", "harder: [1, 1, 1.05, 1.05]", "harder: [3, 3, 3, 3]"),
            )
        ),
        base,
    )
    players = honest(base, harder, fresh("honest", 2, 5))
    assert sum(p.change for p in players) / len(players) < -0.05


def test_a_weaker_heavy_blow_is_noticed(base, roll_and_heavy):
    weaker = apply(
        Mend(
            (Edit("fight.js", "heavy: { time: .95, hit: .55, damage: 62", "heavy: { time: .95, hit: .55, damage: 30"),)
        ),
        base,
    )
    proof = prove(base, weaker, [roll_and_heavy], effort=SMALL)
    assert not proof.strokes_same and not proof.holds


def test_the_same_question_gives_the_same_answer(base, roll_and_heavy):
    assert records(base, [roll_and_heavy], (5, 6)) == records(base, [roll_and_heavy], (5, 6))
