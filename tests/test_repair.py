"""The loop round the menders, with a proof that says what the test wants."""

import pytest

from trickproof import repair as loop
from trickproof.agent import Work
from trickproof.mend import Edit, Mend
from trickproof.proof import Player, Proof, Record

STEPS = [{"way": "in", "run": False, "button": "heavy", "every": 20, "ticks": 30, "guard": False}]
MEND = Mend((Edit("rules.js", "hero.tired = .55; };", "hero.tired = .56; };"),), "a little more")


def proof(floor: int, change: int = 0) -> Proof:
    def record(n):
        return Record(STEPS, dict.fromkeys(("theatre", "camp", "ledge", "temple", "king"), n), 20)

    return Proof(
        [record(20)],
        [record(floor)],
        [record(0)],
        100,
        [Player("spinner", 0.3, 0.3, [0] * 100, 20, 20)],
        [Player("beginner", 0.8, 0.8, [change] * 10 + [0] * 990, 20, 20)],
        0,
        0,
        True,
        True,
        1,
    )


class Hands:
    """Hands in the same mend every time and remembers what it was told."""

    name = "hands"

    def __init__(self, mend=MEND):
        self.given, self.told, self.tricks = mend, [], []

    def mend(self, rules, tricks, *, meant=None, last=None, told="", salt=1, keep=None):
        self.told.append(told)
        self.tricks.append(len(tricks))
        return Work(self.given, tries=1, cost=0.01, ended="handed in" if self.given else "out of turns")


@pytest.fixture
def ask(world, monkeypatch):
    def play(*proofs, hands=None):
        proofs, hands = list(proofs), hands or Hands()
        salts = []
        monkeypatch.setattr(loop, "prove", lambda *a, salt, **k: (salts.append(salt), proofs.pop(0))[1])
        return loop.repair(world, [STEPS], hands, rounds=2), hands, salts

    return play


def test_a_mend_counts_only_when_it_holds_twice(ask):
    out, _, salts = ask(proof(0), proof(0))
    assert out.passed and len(set(salts)) == 2 and out.cost == 0.01
    out, _, _ = ask(proof(0), proof(20))
    assert not out.passed


def test_a_no_goes_back_with_the_new_trick(ask):
    out, hands, _ = ask(proof(20), proof(0), proof(0))
    assert out.passed and out.tries == 2
    assert "The proof said no" in hands.told[1] and "The best trick under that mend" in hands.told[1]
    assert hands.tricks == [1, 2]


def test_it_can_go_on_from_an_earlier_mend(ask, world, monkeypatch):
    proofs, hands = [proof(20), proof(0), proof(0)], Hands()
    monkeypatch.setattr(loop, "prove", lambda *a, **k: proofs.pop(0))
    out = loop.repair(world, [STEPS], hands, last=MEND, rounds=1)
    assert out.passed and "The proof said no" in hands.told[0] and hands.tricks == [2]
    assert out.rounds[0]["earlier"] and out.cost == 0.01


def test_no_mend_ends_it(ask):
    out, _, _ = ask(hands=Hands(None))
    assert not out.passed and "out of turns" in out.note


def test_the_marks():
    assert proof(7).holds and not proof(8).holds  # 35% of 20 fights
    assert proof(0, change=-1).fair  # ten fights lost of a thousand
    worse = proof(0)
    worse.players[0].changes = [-1] * 60 + [0] * 940
    assert worse.closed and not worse.fair
    easier = proof(0)
    easier.players[0].changes = [1] * 60 + [0] * 940
    assert not easier.fair
    lazy = proof(0)
    lazy.one_way[0].changes = [1] * 10 + [0] * 90
    assert lazy.closed
    lazy.one_way[0].changes = [1] * 11 + [
        0
    ] * 89  # more than ten points on top for a player who only strikes heavy blows
    assert not lazy.closed and lazy.fair
