from trickproof.game.search import HABITS, Trick, search


def test_it_keeps_to_its_fights_and_repeats_itself(world):
    pool, used = search(world, most=150, seed=4, stats="start")
    again, _ = search(world, most=150, seed=4, stats="start")
    assert used <= 150 + 24 * 5 + 14 * 10
    assert [t.steps for t in pool] == [t.steps for t in again]


def test_the_worst_place_counts_half():
    everywhere, almost = Trick([]), Trick([])
    everywhere.fights = almost.fights = 10
    everywhere.earned, everywhere.points = {"a": 4.0, "b": 4.0}, 8.0
    almost.earned, almost.points = {"a": 5.0, "b": 3.0}, 8.0
    assert everywhere.score > almost.score


def test_it_starts_with_what_people_would_try():
    assert [s["button"] for s in HABITS[0]] == ["strike"] and len(HABITS) == 17
