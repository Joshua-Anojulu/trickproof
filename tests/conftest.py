import json

import pytest

from trickproof import cases
from trickproof.lab import WORLD
from trickproof.mend import Mend


@pytest.fixture(scope="session")
def world():
    return WORLD


@pytest.fixture(scope="session")
def base():
    return cases.base()


@pytest.fixture(scope="session")
def debt() -> Mend:
    """The mend of the real hole."""
    return Mend.read(json.loads(cases.BASE.read_text()))


@pytest.fixture(scope="session")
def roll_and_heavy() -> list[dict]:
    """The trick that wins the real game: roll in, heavy blow, again."""
    return json.loads((cases.EXAM / "real.json").read_text())["tricks"][0]
