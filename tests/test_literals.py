from trickproof.game.lab import WORLD
from trickproof.game.tuner import edit_at, written
from trickproof.literals import literals
from trickproof.mend import Sources, check


def test_every_number_is_found_where_it_stands():
    source = (WORLD / "game" / "fight.js").read_text()
    found = literals("fight.js", source)
    assert all(float(source[n.start : n.end]) == abs(n.value) for n in found)
    assert any(n.value == 22 and "balance" in n.name for n in found)


def test_numbers_in_comments_and_words_are_left_alone():
    assert [n.value for n in literals("x.js", "const a = 3; // 4\n/* 5 */ const b2 = '6';")] == [3]


def test_a_turned_number_is_an_ordinary_mend():
    sources = Sources.of(WORLD)
    one = next(n for n in literals("fight.js", sources.text["fight.js"]) if n.value == 22)
    from trickproof.mend import Mend

    assert "fight.js" in check(Mend((edit_at(sources.text["fight.js"], one, written(11.0)),)), sources)
