"""The loop round the menders, with a proof that says what the test wants."""

import contextlib

import pytest

from trickproof import game
from trickproof import repair as loop
from trickproof.agent import Work
from trickproof.game.proof import Player, Proof, Record
from trickproof.mend import Edit, Mend, apply
from trickproof.world import LabError

STEPS = [{"way": "in", "run": False, "button": "heavy", "every": 20, "ticks": 30, "guard": False}]
OTHER = [{**STEPS[0], "button": "strike"}]
LONGER = Edit("rules.js", "hero.tired = .55; };", "hero.tired = .56; };")
DEARER = Edit("fight.js", "balance: 22, cost: 30,", "balance: 22, cost: 31,")
SPOTS = ("export const SAFE =", "export const GIVE_UP =", "export function phase(", "export const FOES =")
PLACES = ("theatre", "camp", "ledge", "temple", "king")


def proof(floor: int, change: int = 0) -> Proof:
    def record(steps, n):
        return Record(steps, dict.fromkeys(PLACES, n), dict.fromkeys(PLACES, 20))

    def player(name, changes):
        return Player(name, 0.8, 0.8, {"camp": changes}, 20, 20, 1.0, 1.0)

    return Proof(
        1,
        [record(STEPS, 0), record(OTHER, floor)],
        100,
        [player("spinner", [0] * 100)],
        [player("beginner", [change] * 10 + [0] * 990)],
        0,
        0,
        True,
        True,
        1,
    )


class Hands:
    """Hands in one mend after the other and remembers what it was told."""

    name = "hands"

    def __init__(self, *mends):
        self.given, self.told, self.tricks = list(mends), [], []

    def mend(self, rules, tricks, *, meant=None, last=None, told="", holds=False, salt=1, keep=None):
        self.told.append(told)
        self.tricks.append(len(tricks))
        given = self.given.pop(0) if self.given else None
        return Work(given, tries=1, cost=0.01, ended="handed in" if given else "out of turns")


ONE, TWO = Mend((LONGER,), "a little more"), Mend((DEARER,), "a little dearer")


@pytest.fixture
def ask(world, monkeypatch):
    def play(*proofs, hands=None, **how):
        proofs, hands, seen = list(proofs), hands or Hands(ONE, TWO), []
        monkeypatch.setattr(
            game, "prove", lambda before, after, *a, salt, **k: (seen.append((salt, after)), proofs.pop(0))[1]
        )
        return loop.repair(world, [STEPS], hands, game, **{"rounds": 2, **how}), hands, seen

    return play


def test_a_mend_near_a_mark_has_to_hold_twice(ask):
    out, _, seen = ask(proof(5), proof(5))
    assert out.passed and len({salt for salt, _ in seen}) == 2 and out.cost == 0.01
    out, hands, _ = ask(proof(5), proof(20), proof(5), proof(0))  # it held by luck, so it goes back
    assert out.passed and out.mend == TWO and "The proof said no" in hands.told[1]


def test_a_clear_yes_is_enough_unless_the_last_word_is_a_longer_proof(ask):
    out, _, seen = ask(proof(0))
    assert out.passed and len(seen) == 1
    out, _, seen = ask(proof(0), proof(0), confirm=game.QUICK)
    assert out.passed and len(seen) == 2


def test_a_mend_that_holds_only_just_gets_one_more_round(ask):
    close = [proof(6), proof(6)]  # 30%, and 35% is the mark
    out, hands, _ = ask(*close, proof(0))
    assert out.passed and out.mend == TWO and "it holds only just" in hands.told[1] and "30%" in hands.told[1]
    assert hands.tricks == [1, 2]  # and it sees the trick that comes so close
    out, _, _ = ask(*close, proof(20))  # the second mend is worse, so the first one stays
    assert out.passed and out.mend == ONE and not out.note
    out, _, _ = ask(*close, proof(7), proof(7))
    assert out.passed and out.mend == ONE
    out, hands, _ = ask(*close, hands=Hands(ONE, ONE))  # it knows nothing better
    assert out.passed and out.mend == ONE and not out.note and len(hands.told) == 2


def test_a_no_goes_back_with_the_new_trick(ask):
    out, hands, _ = ask(proof(20), proof(0))
    assert out.passed and out.tries == 2
    assert "The proof said no" in hands.told[1] and "The best trick under that mend" in hands.told[1]
    assert hands.tricks == [1, 2]


def test_the_same_mend_again_ends_it(ask):
    out, _, _ = ask(proof(20), hands=Hands(ONE, ONE))
    assert not out.passed and "no new mend in round 2" in out.note


def test_it_can_go_on_from_an_earlier_mend(ask):
    out, hands, _ = ask(proof(20), proof(0), hands=Hands(TWO), last=ONE, rounds=1)
    assert out.passed and "The proof said no" in hands.told[0] and hands.tricks == [2]
    assert out.rounds[0]["earlier"] and out.cost == 0.01


def test_no_mend_ends_it(ask):
    out, _, _ = ask(hands=Hands())
    assert not out.passed and "out of turns" in out.note


def test_edits_that_nobody_needs_are_left_out(ask):
    both = Mend((LONGER, DEARER), "both")
    out, _, seen = ask(proof(0), proof(20), proof(0), proof(0), hands=Hands(both))
    # Without the first edit the trick is back, without the second nothing happens.
    assert out.passed and out.mend.edits == (LONGER,) and out.rounds[0]["smaller"]["edits"][0]["file"] == "rules.js"
    assert len(seen) == 4 and seen[-1][1] == seen[-2][1]
    assert out.mend.why == "both (1 of its 2 edits are enough, and the others were left out.)"


def test_an_edit_that_gives_room_is_not_left_out(ask):
    """Without it the mend still holds, but only just, and the next proof could say no."""
    both = Mend((LONGER, DEARER), "both")
    out, _, seen = ask(proof(0), proof(7), proof(20), hands=Hands(both))
    assert out.passed and out.mend.edits == (LONGER, DEARER) and len(seen) == 3 and "smaller" not in out.rounds[0]


def test_a_report_is_no_explanation(ask):
    hands = Hands(Mend((LONGER, DEARER), "both"))
    hands.explain = lambda mend: ("**What was wrong**\n\n- this\n- that", 0.02)
    out, _, _ = ask(proof(0), proof(20), proof(0), proof(0), hands=hands)
    assert out.mend.why.startswith("both (1 of its 2 edits are enough") and out.cost == pytest.approx(0.03)


def test_a_mend_with_many_edits_is_looked_through_to_the_end(ask):
    many = Mend(tuple(Edit("fight.js", f"no {i}", "") for i in range(6)), "six")
    seen = []
    kept = loop.smaller(many, lambda m: seen.append(m) or len(m.edits) > 2)
    assert len(seen) == 6 and len(kept.edits) == 3
    six = Mend((LONGER, DEARER, *(Edit("fight.js", a, a + " ") for a in SPOTS)), "six")
    out, _, salts = ask(*[proof(20 if i else 0) for i in range(7)], hands=Hands(six), rounds=1)
    assert out.passed and len(out.mend.edits) == 6 and len({s for s, _ in salts}) == 7


def test_an_edit_that_another_one_needs_is_not_left_out():
    """The second edit looks for text that the first one has put there."""
    first = Edit("rules.js", LONGER.find, LONGER.replace)
    second = Edit("rules.js", LONGER.replace, LONGER.replace.replace(".56", ".57"))
    rules = apply(Mend(), game.lab.WORLD)
    assert loop.smaller(Mend((first, second)), lambda m: bool(apply(m, rules)) and False).edits == (first, second)


def test_rules_that_break_in_the_proof_are_a_no(monkeypatch):
    """The small proof is short, so some mends only break the rules later. The talk goes on, and nothing is lost."""
    left = [LabError("health isn't a number any more"), proof(0)]

    def prove(*_, **__):
        now = left.pop(0)
        if isinstance(now, Exception):
            raise now
        return now

    monkeypatch.setattr(game, "prove", prove)
    hands = Hands(ONE, TWO)
    out = loop.repair(game.lab.WORLD, [STEPS], hands, game, rounds=2)
    assert out.passed and out.mend == TWO and "isn't a number any more" in hands.told[1] and hands.tricks == [1, 1]
    assert not out.rounds[0]["holds"] and "isn't a number" in out.rounds[0]["words"]


def test_what_it_costs_to_keep_the_talk_warm_is_counted(ask):
    hands = Hands(ONE)
    hands.warm = lambda: contextlib.nullcontext([0.02])
    out, _, _ = ask(proof(0), hands=hands)
    assert out.passed and out.cost == pytest.approx(0.03)


def test_a_smaller_mend_is_explained_again(ask):
    hands = Hands(Mend((LONGER, DEARER), "both"))
    hands.explain = lambda mend: (f"{len(mend.edits)} edit, and this is why", 0.02)
    out, _, _ = ask(proof(0), proof(20), proof(0), proof(0), hands=hands)
    assert out.mend.why == "1 edit, and this is why" and out.cost == pytest.approx(0.03)


def test_the_marks():
    assert proof(7).holds and not proof(8).holds  # 35% of 20 fights
    assert proof(0, change=-1).fair  # ten fights lost of a thousand
    worse = proof(0)
    worse.players[0].changes = {"camp": [-1] * 60 + [0] * 940}
    assert worse.closed and not worse.fair
    easier = proof(0)
    easier.players[0].changes = {"camp": [1] * 60 + [0] * 940}
    assert not easier.fair
    lazy = proof(0)
    lazy.one_way[0].changes = {"camp": [1] * 10 + [0] * 90}
    assert lazy.closed
    lazy.one_way[0].changes = {"camp": [1] * 11 + [0] * 89}  # more than ten points on top, with heavy blows only
    assert not lazy.closed and lazy.fair


def test_every_place_counts_the_same():
    """Where nobody ever loses a fight fewer are fought, and that must not make the place count less."""
    one = Player("turner", 1, 1, {"camp": [-1] * 10, "road": [0, 0]}, 20, 20, 1.0, 1.0)
    assert one.change == -0.5
