import json

from trickproof import cases, exam
from trickproof.agent import Mender
from trickproof.model import Broke
from trickproof.pretend import Pretend


class Poor(Pretend):
    """Runs out of money at the second question."""

    def ask(self, system, turns, tools):
        if len(self.seen) == 1:
            raise Broke("$0.09 of $0.10 spent")
        reply = super().ask(system, turns, tools)
        reply.cost = 0.09
        return reply


def test_a_run_that_was_stopped_keeps_what_was_paid_for(tmp_path, monkeypatch):
    monkeypatch.setattr(exam, "RUNS", tmp_path)
    there = exam.sit("practice", Mender(Poor([("find", {"words": "stamina"})])), only="p01", say=lambda _: None)
    kept = json.loads((there / "p01.json").read_text())
    assert not kept["passed"] and kept["cost"] == 0.09 and "stopped" in kept["note"]
    assert [e["kind"] for e in kept["log"]] == ["question", "model", "answer"]
    assert exam.summary(there) | {"run": ""} == {
        "run": "",
        "mended": 0,
        "of": 1,
        "closed": 0,
        "cost": 0.09,
        "fights": 0,
        "cases": {"p01": False},
    }


def test_the_mender_is_not_told_that_anything_was_planted():
    case = cases.load("practice")[0]
    model = Pretend()
    Mender(model, turns=1).mend(case.rules, case.tricks, meant=cases.base())
    assert case.what not in str(model.seen) and "plant" not in str(model.seen).lower()
