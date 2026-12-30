"""The proof has to say no when it should. Small numbers of fights, so only clear cases are tried here."""

import pytest

from trickproof.game.lab import WORLD, Job, fights, loop, style, won
from trickproof.game.proof import KEEP_EACH, MOST_WINS, NEW, SMALL, fresh, honest, one_way, prove, records, words
from trickproof.game.search import HARD
from trickproof.mend import Edit, Mend, apply

slow = pytest.mark.slow


@pytest.fixture(scope="module")
def mended(base, roll_and_heavy):
    return prove(WORLD, base, [roll_and_heavy], effort=SMALL)


def test_the_trick_wins_everything_in_the_real_game(roll_and_heavy):
    (record,) = records(WORLD, [roll_and_heavy], fresh("trick", 6, 99))
    assert record.floor > 0.5


@slow
def test_the_mend_closes_the_real_hole(mended):
    assert mended.closed and mended.strokes_same and mended.repeats
    assert "yes  The known tricks don't win everything any more" in words(mended)


@slow
def test_changing_nothing_proves_nothing(roll_and_heavy):
    proof = prove(WORLD, WORLD, [roll_and_heavy], effort=SMALL)
    assert not proof.closed and proof.fair and proof.touched == 0


def test_a_mend_that_only_holds_against_players_who_never_drink(roll_and_heavy):
    """The first version of this proof let the tricks fight without their flasks, and this mend passed it twice."""
    debt = apply(
        Mend((Edit("rules.js", "hero.stamina = Math.max(0, hero.stamina - n);", "hero.stamina = hero.stamina - n;"),)),
        WORLD,
    )
    steps = [
        {"way": "in", "run": False, "button": "roll", "every": 27, "ticks": 38, "guard": False},
        {"way": "right", "run": False, "button": "heavy", "every": 20, "ticks": 40, "guard": False},
    ]
    seeds = fresh("trick", 12, 5)
    dry = fights(debt, [Job(loop(steps, drinks=0), place, seeds, stats=NEW) for place in HARD])
    (record,) = records(debt, [steps], seeds)
    assert min(won(rows) for rows in dry) <= MOST_WINS < record.floor


def test_players_with_one_way_to_fight_can_drink():
    """In the game's own check the spinner's flask never got its turn, so he never beat the king and looked harmless."""
    (rows,) = fights(WORLD, [Job(style("spinner"), "king", fresh("trick", 8, 6), keep="books")])
    assert sum(r["books"]["healed"] for r in rows) > 0 and won(rows) > 0.5


def test_a_gift_to_players_with_one_way_to_fight_is_noticed(base):
    gift = Edit("rules.js", "hero.clip === 'charge') damage *= 3;", "hero.clip === 'charge') damage = 0;")
    change = {p.name: p.change for p in one_way(base, apply(Mend((gift,)), base), fresh("honest", 6, 7))}
    assert change["spinner"] > KEEP_EACH and max(change.values()) == change["spinner"]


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


@slow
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
