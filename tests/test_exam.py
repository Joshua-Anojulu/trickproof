import json

import pytest

from trickproof import cases, exam
from trickproof.game.mender import Fighter
from trickproof.game.proof import SMALL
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


def silent(*_, **__):
    pass


def test_a_run_that_was_stopped_keeps_what_was_paid_for(tmp_path, monkeypatch, few_fights):
    monkeypatch.setattr(exam, "RUNS", tmp_path)
    make = lambda world: Fighter(Poor([("find", {"words": "stamina"})]))  # noqa: E731
    there = exam.sit("training", make, only=["p01", "p02"], at_once=2, say=silent)
    for name in ("p01", "p02"):
        kept = json.loads((there / f"{name}.json").read_text())
        assert not kept["passed"] and kept["cost"] == 0.09 and "stopped" in kept["note"]
        assert [e["kind"] for e in kept["log"]] == ["question", "model", "answer"]
    total = exam.summary(there)
    assert (total["mended"], total["of"], total["cost"]) == (0, 2, 0.18)


def test_a_run_that_is_cut_off_leaves_its_talk_behind(tmp_path):
    log = exam.Log(tmp_path / "p01.json", case="p01", what="a hole")
    log.note({"kind": "question", "what": "Find it."})
    log.note({"kind": "model", "what": {"text": "I look.", "calls": [], "cost": 0.02}})
    total = exam.summary(tmp_path)
    assert (total["mended"], total["of"], total["cost"]) == (0, 1, 0.02)
    assert len(json.loads((tmp_path / "p01.json").read_text())["log"]) == 2


def test_the_judge_has_the_last_word(tmp_path):
    rows = [
        {"case": "a", "passed": True, "judged": {"passed": False}, "cost": 0.1, "fights": 1},
        {"case": "b", "passed": False, "judged": {"passed": True}, "cost": 0.1, "fights": 1},
        {"case": "c", "passed": True, "clean": True, "cost": 0, "fights": 1},
    ]
    for r in rows:
        (tmp_path / f"{r['case']}.json").write_text(json.dumps(r))
    total = exam.summary(tmp_path)
    assert (total["mended"], total["of"], total["quiet"], total["clean"]) == (1, 2, 1, 1)
    assert total["cases"] == {"a": False, "b": True, "c": True}


def test_the_mender_is_not_told_that_anything_was_planted(few_fights):
    case = cases.named("p01")
    model = Pretend()
    Fighter(model, turns=1).mend(case.rules, case.tricks, meant=cases.base())
    assert case.what not in str(model.seen) and "plant" not in str(model.seen).lower()


@pytest.mark.slow
def test_the_whole_loop_on_the_real_game(tmp_path, monkeypatch, right, roll_and_heavy, few_fights):
    """With few fights, so what the proof says is chance. What counts is that every step runs and everything is kept."""
    monkeypatch.setattr(exam, "RUNS", tmp_path)
    monkeypatch.setattr("trickproof.game.QUICK", SMALL)
    model = Pretend([("books", {"who": "trick 1", "place": "king"})], [("hand_in", right.plain())])
    there, _ = exam.real([roll_and_heavy], Fighter(model), effort=SMALL, confirm=SMALL, say=silent)
    kept = json.loads((there / "real.json").read_text())
    assert kept["mend"] and kept["proof"]["words"] and kept["rounds"] and exam.summary(there)["of"] == 1
