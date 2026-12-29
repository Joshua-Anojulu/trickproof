import json

from trickproof import cases, exam
from trickproof.agent import Mender
from trickproof.model import Broke
from trickproof.pretend import Pretend
from trickproof.proof import SMALL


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
    total = exam.summary(there)
    assert (total["mended"], total["of"], total["cost"], total["cases"]) == (0, 1, 0.09, {"p01": False})


def test_a_run_that_is_cut_off_leaves_its_talk_behind(tmp_path):
    log = exam.Log(tmp_path / "p01.json", case="p01", what="a hole")
    log.note({"kind": "question", "what": "Find it."})
    log.note({"kind": "model", "what": {"text": "I look.", "calls": [], "cost": 0.02}})
    total = exam.summary(tmp_path)
    assert (total["mended"], total["of"], total["cost"]) == (0, 1, 0.02)
    assert len(json.loads((tmp_path / "p01.json").read_text())["log"]) == 2


def test_the_mender_is_not_told_that_anything_was_planted():
    case = cases.load("practice")[0]
    model = Pretend()
    Mender(model, turns=1).mend(case.rules, case.tricks, meant=cases.base())
    assert case.what not in str(model.seen) and "plant" not in str(model.seen).lower()


def test_the_whole_loop_on_the_real_game(tmp_path, monkeypatch, debt, roll_and_heavy):
    """With few fights, so what the proof says is chance. What counts is that every step runs and everything is kept."""
    monkeypatch.setattr(exam, "RUNS", tmp_path)
    model = Pretend(
        [("books", {"who": "trick 1", "place": "king"})], [("hand_in", debt.plain())], [("hand_in", debt.plain())]
    )
    there, out = exam.real([roll_and_heavy], Mender(model), rounds=1, effort=SMALL, say=lambda _: None)
    kept = json.loads((there / "real.json").read_text())
    assert kept["mend"]["edits"] == debt.plain()["edits"] and kept["proof"]["words"] and kept["rounds"]
    assert out.proof.closed and exam.summary(there)["of"] == 1
