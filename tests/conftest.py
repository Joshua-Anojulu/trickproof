import json

import pytest

from trickproof import agent, cases, experiment
from trickproof.lab import WORLD
from trickproof.mend import Mend
from trickproof.proof import Effort, toughest


@pytest.fixture(scope="session")
def world():
    return WORLD


@pytest.fixture(scope="session")
def base():
    return cases.base()


@pytest.fixture(scope="session")
def right() -> Mend:
    """The mend of the real hole, made by hand."""
    return Mend.read(json.loads(cases.BASE.read_text()))


@pytest.fixture(scope="session")
def roll_and_heavy() -> list[dict]:
    """The trick that wins the real game: roll in, heavy blow, again."""
    return json.loads((cases.EXAM / "real.json").read_text())["tricks"][0]


@pytest.fixture
def few_fights(monkeypatch):
    """The loop is what is tested, so what it is told may be chance."""
    few = toughest()[:3]
    monkeypatch.setattr(agent, "TRY", Effort(search=0, first=1, second=1, close=2, best=(3, 1)))
    monkeypatch.setattr(agent, "toughest", lambda: few)
    monkeypatch.setattr(agent, "LEADERS", 2)
    monkeypatch.setattr(agent, "HABITS", (1, 1))
    monkeypatch.setattr(agent, "LOOK", (1, 1))
    monkeypatch.setattr(experiment, "ROUNDS", (1, 1, 1))
    monkeypatch.setattr(experiment, "HONEST_SEEDS", 1)
    monkeypatch.setattr(agent, "search", lambda rules, **how: ([], 0))
    monkeypatch.setattr(agent.kept, "answers", lambda rules, tries: {"brute bash": {"back": 65.0, "side": 40.0}})
    monkeypatch.setattr(agent, "map_of", lambda rules: "rules.js: 368 spend")
