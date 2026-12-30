"""Each blow of a foe has a right answer, and a mend may not turn the lesson round."""

from trickproof.game.lab import answers
from trickproof.game.proof import swapped, toughest
from trickproof.game.search import BUTTONS, WAYS


def test_the_lessons_of_the_real_game(world):
    points = answers(world, 6)
    best = {blow: max(row, key=row.get) for blow, row in points.items()}
    assert best["shade sweep"] == "jump" and best["brute rush"] == "side" and best["archer arrow"] == "turn"
    assert best["king over"] == "turn" and len(points) == 13 and all(len(row) == 6 for row in points.values())
    assert swapped(points, points) == []


def test_a_lesson_that_is_wrong_now():
    meant = {"brute bash": {"back": 65, "side": 59, "turn": 54}, "king wheel": {"back": 48, "roll": 47}}
    now = {"brute bash": {"back": 40, "side": 41, "turn": 51}, "king wheel": {"back": 23, "roll": 31}}
    (wrong,) = swapped(meant, now)
    assert wrong == "brute bash: back was right, now turn is worth 51 points and back 40"


def test_the_toughest_tricks_are_loops_that_the_lab_can_play():
    assert len(toughest()) == 40
    for steps in toughest():
        assert all(s["way"] in WAYS and s["button"] in BUTTONS and s["ticks"] > 0 and s["every"] > 0 for s in steps)
