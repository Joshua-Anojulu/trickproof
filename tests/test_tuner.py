import pytest

from trickproof.game import tuner
from trickproof.game.lab import LabError
from trickproof.game.tuner import Tuner
from trickproof.mend import written


def test_numbers_that_break_the_rules_are_passed_over(world, roll_and_heavy, monkeypatch):
    """Switching a number off can break the rules, and not always in the first three fights."""
    asked = []

    def score(self, there):
        asked.append(there)
        if len(asked) > 1:
            raise LabError("TypeError: Cannot read properties of undefined")
        self.fought += 10
        return 1.0

    monkeypatch.setattr(Tuner, "_score", score)
    monkeypatch.setattr(Tuner, "_harm", lambda self, there: 0.0)
    monkeypatch.setattr(
        Tuner,
        "_first_look",
        lambda self, folders: setattr(self, "fought", self.fought + 50) or list(range(len(folders))),
    )
    monkeypatch.setattr(tuner, "used", lambda rules: {"fight.js": [(0, 10**6)]})
    work = Tuner(most=100).mend(world, [roll_and_heavy])
    assert work.mend is None and work.tries == 48 and len(asked) == 49


def test_every_number_is_also_switched_off(world):
    import random

    from trickproof.literals import literals

    one = next(n for n in literals("fight.js", (world / "game" / "fight.js").read_text()) if n.value == 22)
    tried = tuner.turned(one, random.Random(1))
    assert tried[0] == "0" and float(tried[1]) in (11, 15.4, 30.8, 44)


@pytest.mark.parametrize("value, text", [(0.5, "0.5"), (1234567, "1.235e+06"), (0.00001, "0.000010")])
def test_numbers_are_written_as_code(value, text):
    assert written(value) == text or float(written(value)) == pytest.approx(value, rel=1e-3)
