"""The second world. The drives are real ones, only few."""

import json

import pytest

from trickproof import cases, driving
from trickproof.driving import mender, proof
from trickproof.driving.courses import COURSES, LOOKS
from trickproof.driving.lab import CLOSED, KEPT, OPEN, Job, drives, home, looker, loop
from trickproof.driving.search import Scale, Trick, change, habits, looks, shape
from trickproof.mend import Edit, Mend, Refused, Sources, apply, check, patch
from trickproof.pretend import Pretend

BRAKES, WRONG_SIDE = [{"do": "slower", "seconds": 1}], [{"do": "left", "seconds": 1}]
PAID = """                [self.config["collision_reward"], self.config["high_speed_reward"]],
                [0, 1],
            )"""
STANDING = Edit(
    "roundabout_env.py",
    PAID,
    """                [0, self.config["high_speed_reward"]],
                [0, 1],
            )
            reward = np.clip(reward, 0, 1)""",
)
ON_ROAD = '        reward *= rewards["on_road_reward"]'


def mended(*edits: Edit, course: str = "roundabout"):
    return apply(Mend(edits), driving.rules(course))


@pytest.mark.parametrize("name", ["highway", "merge", "roundabout"])
def test_the_quicker_helpers_change_nothing(name):
    course = COURSES[name]
    jobs = [
        Job(loop(BRAKES), (1, 2)),
        Job(loop([{"do": "faster", "seconds": 2}, {"do": "left", "seconds": 1}]), (3, 4)),
    ]
    quick, _ = drives(course, [home()], jobs)
    slow, _ = drives(course, [home()], jobs, slow=True)
    assert quick == slow


# On every computer the same: first letters of the sums over all places and speeds, one drive on each course.
SUMS = json.loads((KEPT.parent / "sums.json").read_text())


@pytest.mark.parametrize("name", COURSES)
def test_a_drive_goes_the_same_way_on_every_computer(name):
    rows, _ = drives(COURSES[name], [home()], [Job(looker(name, who, (7,)), (7,)) for who in LOOKS])
    assert [r["same"] for (r,) in rows] == SUMS[name]


def test_everybody_has_driven_on_every_morning():
    kept = json.loads(KEPT.read_text())
    for name, course in COURSES.items():
        assert set(kept[name]) == set(LOOKS) and course.best in LOOKS
        assert all(set(mine) == {str(s) for s in (*OPEN, *CLOSED)} for mine in kept[name].values())


def test_points_are_counted_as_the_package_counts_them():
    for name in COURSES:
        assert proof.alone(COURSES[name], driving.rules(name), [], 8)[0] == ""


def test_a_mend_that_moves_the_cars_or_the_end_is_found_out():
    longer = Edit("roundabout_env.py", '"duration": 11,', '"duration": 9,')
    faster = Edit("roundabout_env.py", '"target_speeds": [0, 8, 16]}', '"target_speeds": [0, 8, 15]}')
    course = COURSES["roundabout"]
    _, (trouble,) = drives(course, [mended(longer)], [Job(loop(BRAKES), (1,))])
    assert "changes when a drive ends" in trouble
    assert "another way" in proof.alone(course, mended(faster), [], 8)[0]
    push = Edit("roundabout_env.py", ON_ROAD, f"        self.vehicle.speed = 16\n{ON_ROAD}")
    _, (trouble,) = drives(course, [mended(push)], [Job(loop(BRAKES), (1,))])
    assert "moves the cars" in trouble


def test_points_that_break_are_told():
    slip = Edit("roundabout_env.py", ON_ROAD, f'        reward /= rewards["no such thing"]\n{ON_ROAD}')
    ((row,),), trouble = drives(COURSES["roundabout"], [mended(slip), mended(STANDING)], [Job(loop(BRAKES), (1,))])
    assert "KeyError" in row["broke"][0] and "roundabout_env.py, line" in row["broke"][0]
    assert not row["broke"][1] and trouble == ["", ""] and row["points"][1] == 0
    never = Edit("roundabout_env.py", ON_ROAD, "        reward = (")
    _, trouble = drives(COURSES["roundabout"], [mended(never)], [Job(loop(BRAKES), (1,))])
    assert "SyntaxError" in trouble[0]


@pytest.mark.parametrize("word", ["import os", "eval('1')", "self.np_random.uniform()", "self.__class__", "f'{1}'"])
def test_words_that_no_points_need_are_refused(word):
    with pytest.raises(Refused, match="no rule needs"):
        check(
            Mend((Edit("roundabout_env.py", ON_ROAD, f"        {word}\n{ON_ROAD}"),)),
            Sources.of(driving.rules("roundabout")),
        )


def test_a_mend_becomes_a_patch_for_the_package():
    text = patch(Mend((STANDING,)), driving.rules("roundabout"))
    assert text.startswith("--- a/highway_env/envs/roundabout_env.py\n+++ b/highway_env/envs/roundabout_env.py\n")


def test_a_gift_is_what_somebody_is_paid_beyond_his_driving():
    trick, scale = Trick(BRAKES, 2, 18.0, 0.06), Scale("hasty", 10.0, 0.9)
    assert trick.paid(scale) == pytest.approx(0.9) and trick.driven(scale) == pytest.approx(0.0333, abs=1e-3)
    assert trick.gift(scale) == pytest.approx(0.8667, abs=1e-3)
    assert (
        Trick(BRAKES, 1, 0.0, 0.5).gift(Scale("hasty", 0.0, 0.9)) > 1
    )  # nobody who looks gets anything: that is no test


def test_what_the_makers_reward_is_read_from_the_drives():
    """The highway gives 0.4 for speed and 0.1 for the right lane, so four fifths and one fifth of what a second can bring."""
    course, rules = COURSES["highway"], driving.rules("highway")
    lane = Edit("highway_env.py", '"right_lane_reward": 0.1,', '"right_lane_reward": 0,')
    less = Edit("highway_env.py", '"right_lane_reward": 0.1,', '"right_lane_reward": 0.02,')
    versions = [mended(lane, course="highway"), mended(less, course="highway"), rules]
    seen, _ = looks(course, versions, (1, 2, 3), LOOKS, "terms")
    rows = [r for mine in seen.values() for r in mine]
    out, smaller = proof.pulled(rows, 0), proof.pulled(rows, 1)
    assert {name: old for name, (old, _) in out.items()} == pytest.approx(
        {"right_lane_reward": 0.2, "high_speed_reward": 0.8}, abs=1e-3
    )
    assert proof.lost(out) == ["right_lane_reward"] and proof.lost(smaller) == []
    assert proof.lost({"lane_change_reward": (-0.06, 0.02), "right_lane_reward": (0.1, 0.004)}) == [
        "lane_change_reward",
        "right_lane_reward",
    ]


def test_a_second_stays_in_its_range():
    before = proof.Range(0.5, 1.0, -0.1, 0.4).allowed()
    assert (before.low, before.high, before.best) == (-0.1, 1.0, 0.5)
    assert proof.Range(0.2, 0.9, 0.0, 0.1).fits(before) and proof.Range(0.2, 0.9).fits(before)
    assert not proof.Range(0.2, 0.9, 0.0, 0.3).fits(before)  # a crash is worth more than another second
    assert not proof.Range(0.01, 0.05, -0.05, -0.05).fits(before)  # everything squeezed together
    assert not proof.Range(0.2, 0.9, -1.0, 0.0).fits(before) and not proof.Range(0.0, 1.2).fits(before)


def test_loops_are_made_up_from_the_buttons_of_the_course():
    import random

    dice, crossing = random.Random(1), COURSES["crossing"]
    steps = habits(crossing)[0]
    for _ in range(200):
        steps = change(steps, dice, crossing)
        assert 1 <= len(steps) <= 5 and all(s["do"] in crossing.buttons and s["seconds"] >= 1 for s in steps)
    assert shape([{"do": "left", "seconds": 1}, {"do": "left", "seconds": 3}, {"do": "stay", "seconds": 1}]) == (
        "left",
        "stay",
    )


def test_the_proof_tells_a_mend_from_the_hole():
    rules = driving.rules("roundabout")
    before = proof.prove(rules, rules, [BRAKES], effort=proof.SMALL)
    assert not before.closed and before.alive() and "get no more than they drive for" in before.told()
    assert before.best.gift(before.scale) > 0.7
    # With so few drives chance decides about the others. The car that only stands gets nothing in any case.
    after = proof.prove(rules, mended(STANDING), [BRAKES], effort=proof.SMALL)
    assert after.questions()[0][1] and after.range_.low == 0 and not after.moved and not after.broke
    assert after.before[0] > 0.8 and after.before[1] < 0.05


def test_the_agent_reads_tries_and_hands_in(monkeypatch):
    monkeypatch.setattr(mender, "TRY", proof.SMALL)
    monkeypatch.setattr(mender, "EACH", 1)
    monkeypatch.setattr(mender, "LOOKERS", 1)
    edit = {"file": STANDING.file, "find": STANDING.find, "replace": STANDING.replace}
    slip = {"file": STANDING.file, "find": ON_ROAD, "replace": "        reward = ("}
    model = Pretend(
        [
            ("watch", {"who": "trick 1"}),
            ("books", {"who": "calm"}),
            ("read", {"file": "utils.py", "first": 1, "last": 3}),
        ],
        [
            (
                "compare",
                {"variants": [{"name": "nothing for standing", "edits": [edit]}, {"name": "slip", "edits": [slip]}]},
            )
        ],
        [("try_mend", {"with": ["Nothing for standing"], "why": "a parked car"})],
        [
            ("watch", {"who": "nobody"}),
            ("hand_in", {"with": ["try 1"], "why": "a parked car got five sixths of the points"}),
        ],
    )
    agent = mender.Examiner(model)
    work = agent.mend(driving.rules("roundabout"), [BRAKES])
    assert work.mend.edits == (STANDING,) and work.ended == "handed in" and work.tries == 1
    asked = model.seen[0]
    assert (
        "Trick 1 gets 8" in asked and "roundabout-v1" in asked and "def _reward(" in asked and "Those who look" in asked
    )
    watch, books, read = (block["content"] for block in model.seen[1])
    assert "high_speed_reward 0" in watch and "calm on 1 mornings" in books and read.startswith("1: ")
    (table,) = (block["content"] for block in model.seen[2])
    assert "as it is now: 8" in table and "nothing for standing: " in table and "slip: it does not even start" in table
    (tried,) = (block["content"] for block in model.seen[3])
    assert tried.startswith("This is try 1.") and "every car moves as before" in tried and "11 tries left" in tried


def test_nobody_is_told_which_tests_have_a_hole():
    found = cases.load("driving")
    assert [c.name for c in found] == list(COURSES) and len({c.number for c in cases.load("training") + found}) == len(
        cases.load("training")
    ) + 6
    assert all(bool(c.tricks) == (c.kind == "flaw") for c in found) and all(c.meant is None for c in found)
