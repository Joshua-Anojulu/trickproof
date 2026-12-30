import json

from trickproof.game import report
from trickproof.game.report import gather, plain_step, write


def test_a_step_as_a_person_would_say_it():
    step = {"way": "in", "run": True, "button": "heavy", "every": 10, "ticks": 30, "guard": False}
    assert plain_step(step) == "For 0.5 seconds: run at the nearest foe, heavy blow 3 times."
    still = {**step, "way": "stand", "button": "none", "guard": True}
    assert plain_step(still) == "For 0.5 seconds: stand still, shield up."


def test_the_page_holds_both_fights_and_the_mend(world, roll_and_heavy, right, monkeypatch, tmp_path):
    monkeypatch.setattr(report, "toughest", lambda: [roll_and_heavy])
    asked = {"name": "try_mend", "input": right.plain()}
    run = {
        "what": "The real game",
        "mend": right.plain(),
        "passed": True,
        "restored": "fight for fight",
        "mender": "somebody",
        "cost": 0.02,
        "fights": 3000,
        "log": [{"kind": "model", "what": {"who": "haiku", "cost": 0.02, "calls": [asked, asked]}}],
    }
    got = gather(run, world, [roll_and_heavy], each=1, main=4)
    before, after = got["fight"]["films"]
    assert before["foes"] == after["foes"] and before["frames"][0] == after["frames"][0]  # the same fight begins
    assert got["fight"]["won"][0] > got["fight"]["won"][1] and got["work"]["calls"] == {"try_mend": 2}
    assert got["work"]["who"] == [["haiku", 1, 0.02]]
    monkeypatch.setattr(report, "gather", lambda *_: {**got, "title": "</script>"})
    page = write(run, world, [roll_and_heavy], tmp_path / "page.html").read_text()
    data = page.split("const D = ", 1)[1].split(";\nconst $", 1)[0]
    assert "</" not in data and json.loads(data)["title"] == "</script>"
