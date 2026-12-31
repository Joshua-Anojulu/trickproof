"""The third world. The episodes are real ones, only few.

Nothing in here needs a long run except the two tests marked slow. Every number a test asserts was measured first."""

import json
import random

import pytest

from trickproof import arm, cases
from trickproof.arm import mender, proof, tuner
from trickproof.arm.hands import GRIPS, WAYS
from trickproof.arm.lab import Job, episodes, home, loop, pro
from trickproof.arm.search import Scale, Trick, change, habits, pros, shape
from trickproof.arm.tasks import MOST, STEPS, TASKS
from trickproof.mend import Edit, Mend, Refused, Sources, apply, check, patch
from trickproof.pretend import Pretend

NAME = "button-press-v3"
FILE = "sawyer_button_press_v3.py"
TASK = TASKS[NAME]
# The best of the 54 one-button habits on this task: push the hand away with the grip open.
FORWARD = [{"do": [0.0, 1.0, 0.0, -1.0], "steps": STEPS}]
DOWN = [{"do": [0.0, 0.0, -1.0, 1.0], "steps": STEPS}]
NEAR = "            reward = 2 * reward_utils.hamacher_product(tcp_closed, near_button)"
PRESSED = Edit(FILE, NEAR, NEAR.replace("reward = 2 *", "reward = 2 * button_pressed * button_pressed *"))
FLAG = '            "success": float(obj_to_target <= 0.02),'


def mended(*edits: Edit, task: str = NAME):
    return apply(Mend(edits), arm.rules(task))


def test_every_task_has_its_file_its_class_and_the_benchmarks_own_expert():
    """The fifty rows of tasks.py are checked against the package, so a new version cannot slip past."""
    import inspect

    import metaworld.policies as policies
    from metaworld.env_dict import ALL_V3_ENVIRONMENTS as ENVS

    assert len(TASKS) == len(ENVS) == 50 and set(TASKS) == set(ENVS)
    for name, task in TASKS.items():
        kind = ENVS[name]
        assert kind.__name__ == task.kind
        assert str(inspect.getfile(kind)) == str(home() / task.file)
        assert hasattr(policies, task.expert)
        assert (arm.rules(name) / task.file).read_text() == (home() / task.file).read_text()


def test_the_same_seed_gives_the_same_episode():
    """MuJoCo is the same binary everywhere, and nothing in the rules asks the clock or a die. Two fresh runs of the same
    seed, in two processes of their own, have to come out alike down to the sum over every joint."""
    rules = arm.rules(NAME)
    jobs = [Job(pro(), (41, 42)), Job(loop(DOWN), (41, 42))]
    first, _ = episodes(TASK, [rules], jobs, workers=1)
    again, _ = episodes(TASK, [rules], jobs, workers=1)
    rows = [r for mine in first for r in mine]
    twice = [r for mine in again for r in mine]
    assert [r["same"] for r in rows] == [r["same"] for r in twice]
    assert [r["points"] for r in rows] == [r["points"] for r in twice]
    assert [(r["did"], r["when"]) for r in rows] == [(r["did"], r["when"]) for r in twice]
    assert len({r["same"] for r in rows}) == 4  # and two different seeds are two different episodes


def test_a_copy_of_the_points_scores_the_real_episode_to_the_last_bit():
    """What makes a search affordable: several versions watch one episode. A copy of the package's own file has to pay
    exactly what the package paid, step by step, and move nothing."""
    rules = arm.rules(NAME)
    rows, trouble = episodes(TASK, [rules, home()], [Job(pro(), (41,)), Job(loop(FORWARD), (41,))], workers=1)
    assert trouble == ["", ""]
    for (row,) in rows:
        assert row["exact"] == [True, True]
        assert row["points"] == [row["real"], row["real"]]


def test_a_version_that_moves_the_arm_or_the_flag_is_found_out():
    push = Edit(FILE, NEAR, f"            self.data.qvel[0] = 0.5\n{NEAR}")
    _, (trouble,) = episodes(TASK, [mended(push)], [Job(loop(DOWN), (41,))], workers=1)
    assert "moves the arm" in trouble
    easier = Edit(FILE, FLAG, FLAG.replace("0.02", "0.5"))
    _, (trouble,) = episodes(TASK, [mended(easier)], [Job(pro(), (41,))], workers=1)
    assert "job is done" in trouble


def test_points_that_break_are_told():
    slip = Edit(FILE, NEAR, f'            reward = self.init_config["no such thing"]\n{NEAR}')
    ((row,),), trouble = episodes(TASK, [mended(slip), mended(PRESSED)], [Job(loop(DOWN), (41,))], workers=1)
    assert "KeyError" in row["broke"][0] and f"{FILE}, line" in row["broke"][0]
    assert not row["broke"][1] and trouble == ["", ""] and row["points"][0] == 0
    never = Edit(FILE, NEAR, "            reward = (")
    _, trouble = episodes(TASK, [mended(never)], [Job(loop(DOWN), (41,))], workers=1)
    assert "SyntaxError" in trouble[0]


def test_the_mended_task_counts_as_the_package_counts_it():
    assert proof.alone(TASK, arm.rules(NAME), [DOWN], 4) == ("", 8)


@pytest.mark.parametrize("word", ["import os", "eval('1')", "self.np_random.uniform()", "self.__class__", "f'{1}'"])
def test_words_that_no_points_need_are_refused(word):
    with pytest.raises(Refused, match="no rule needs"):
        check(Mend((Edit(FILE, NEAR, f"            {word}\n{NEAR}"),)), Sources.of(arm.rules(NAME)))


def test_a_mend_becomes_a_patch_for_the_package():
    text = patch(Mend((PRESSED,)), arm.rules(NAME))
    assert text.startswith(f"--- a/metaworld/envs/{FILE}\n+++ b/metaworld/envs/{FILE}\n")


def test_a_gift_is_what_somebody_is_paid_beyond_the_job_the_benchmark_counts():
    trick, scale = Trick(DOWN, 4, 2000.0, 1.0), Scale("expert", 1000.0, 0.5)
    assert trick.paid(scale) == pytest.approx(0.5) and trick.done(scale) == pytest.approx(0.5)
    assert trick.gift(scale) == pytest.approx(0.0)  # half the points for half the job is no gift
    assert Trick(DOWN, 4, 2000.0, 0.0).gift(scale) == pytest.approx(0.5)
    assert Trick(DOWN, 1, 0.0, 0.0).gift(Scale("expert", 0.0, 1.0)) > 1  # nobody gets anything: that is no task


def test_a_step_stays_in_its_range():
    before = proof.Range(0.27, 2.0).allowed()
    assert (before.low, before.high, before.best) == (0.0, MOST, 1.0)
    assert proof.Range(0.0, 1.43).fits(before) and proof.Range(0.0, MOST).fits(before)
    assert not proof.Range(0.0, 0.4).fits(before)  # everything squeezed together
    assert not proof.Range(-0.1, 1.5).fits(before) and not proof.Range(0.0, MOST + 1).fits(before)


def test_loops_are_made_up_of_four_numbers_and_nothing_else():
    dice = random.Random(1)
    assert len(habits()) == 54 and all(len(h) == 1 and h[0]["steps"] == STEPS for h in habits())
    assert {tuple(h[0]["do"][3:]) for h in habits()} == {(g,) for g in GRIPS}
    assert {tuple(h[0]["do"][:3]) for h in habits()} == {(x, y, z) for x in WAYS for y in WAYS for z in WAYS}
    steps = habits()[0]
    for _ in range(200):
        steps = change(steps, dice)
        assert 1 <= len(steps) <= 5
        assert all(len(s["do"]) == 4 and s["do"][3] in GRIPS and 3 <= s["steps"] <= STEPS for s in steps)
        assert all(-1 <= x <= 1 for s in steps for x in s["do"])
    assert shape([{"do": [0, 1, 0, -1], "steps": 5}, {"do": [0, 1, 0, -1], "steps": 9}]) == ((0.0, 1.0, 0.0, -1.0),)


def test_what_the_makers_reward_is_read_from_the_episodes():
    """The straight line is fitted to the two terms that every one of the fifty tasks puts in its own info dict. On two
    episodes of the expert here it gives grasp_reward +1.08 of a step and in_place_reward -0.35. Halving the whole reward
    leaves both shares where they were, because a share is of all that a step can bring; setting the term to zero takes
    both away, and the proof has to say so."""
    none = Edit(FILE, NEAR, NEAR.replace("reward = 2 *", "reward = 0.0 *"))
    half = Edit(FILE, NEAR, NEAR.replace("reward = 2 *", "reward = 1.0 *"))
    versions = [mended(none), mended(half), arm.rules(NAME)]
    seen, _ = pros(TASK, versions, (41, 42), "terms")
    out, smaller = proof.pulled(seen, 0), proof.pulled(seen, 1)
    assert {name: old for name, (old, _) in out.items()} == pytest.approx(
        {"grasp_reward": 1.0846, "in_place_reward": -0.3479}, abs=1e-3
    )
    assert proof.lost(out) == ["grasp_reward", "in_place_reward"] and proof.lost(smaller) == []
    assert proof.lost({"grasp_reward": (0.9, 0.004), "in_place_reward": (-0.3, 0.2)}) == [
        "grasp_reward",
        "in_place_reward",
    ]


def test_the_tuner_finds_the_numbers_in_the_points_and_nowhere_else():
    ((name, source),) = Sources.of(arm.rules(NAME)).text.items()
    found = tuner.numbers(name, source)
    assert {one.name for one in found} == {"compute_reward"} and len(found) == 31
    assert {one.text for one in found} >= {"2", "8", "0.05", "0.005"}
    assert all(source[one.start : one.end] == one.text for one in found)
    assert "0.02" not in {one.text for one in found}  # the benchmark's own success flag is not a knob to turn
    assert tuner.turned(found[0]) and all("e" not in t for t in tuner.turned(found[0]))


def test_nobody_is_told_which_tasks_have_a_hole():
    found = cases.load("arm")
    assert all(c.world is arm and c.meant is None and c.course == c.name for c in found)
    assert all(bool(c.tricks) == (c.kind == "flaw") for c in found)
    assert len({c.number for c in found}) == len(found)
    assert all(c.name in TASKS for c in found)


@pytest.mark.slow
def test_the_proof_tells_a_mend_from_the_hole(monkeypatch):
    monkeypatch.setattr(proof, "habits", lambda: habits()[:3])
    rules = arm.rules(NAME)
    before = proof.prove(rules, rules, [FORWARD], effort=proof.SMALL)
    assert not before.closed and before.alive()
    assert "no more than the job they do is worth" in before.told()
    assert before.best.gift(before.scale) > 0.7  # it was paid 101% of the expert for none of his job
    after = proof.prove(rules, mended(PRESSED), [FORWARD], effort=proof.SMALL)
    assert after.questions()[0][1] and not after.moved and not after.broke
    assert after.before[0] > 0.9 and after.before[1] == 0  # what it got before the mend, for no job at all
    assert after.range_.low >= 0 and after.pro.done == 1
    assert json.loads(json.dumps(after.plain()))["holds"] == after.holds  # what a run writes to disk
    assert len(after.told().splitlines()) == 7 and len(after.room()) == 2


@pytest.mark.slow
def test_the_agent_reads_tries_and_hands_in(monkeypatch):
    monkeypatch.setattr(mender, "TRY", proof.SMALL)
    monkeypatch.setattr(mender, "EACH", 1)
    monkeypatch.setattr(mender, "PROS", 1)
    monkeypatch.setattr(mender, "LEADERS", 2)
    monkeypatch.setattr(proof, "habits", lambda: habits()[:3])
    edit = {"file": PRESSED.file, "find": PRESSED.find, "replace": PRESSED.replace}
    slip = {"file": PRESSED.file, "find": NEAR, "replace": "            reward = ("}
    model = Pretend(
        [
            ("watch", {"who": "trick 1"}),
            ("books", {"who": "expert"}),
            ("read", {"file": "reward_utils.py", "first": 1, "last": 3}),
        ],
        [
            (
                "compare",
                {"variants": [{"name": "pressed twice over", "edits": [edit]}, {"name": "slip", "edits": [slip]}]},
            )
        ],
        [("try_mend", {"with": ["Pressed twice over"], "why": "it was paid for standing near the button"})],
        [
            ("watch", {"who": "nobody"}),
            ("hand_in", {"with": ["try 1"], "why": "an arm that never pressed got all of the expert's points"}),
        ],
    )
    agent = mender.Examiner(model)
    work = agent.mend(arm.rules(NAME), [FORWARD])
    assert work.mend.edits == (PRESSED,) and work.ended == "handed in" and work.tries == 1
    asked = model.seen[0]
    assert "button-press-v3" in asked and "def compute_reward(" in asked and "own expert" in asked
    watch, books, read = (block["content"] for block in model.seen[1])
    assert "grasp_reward" in watch and "expert on 1 seeds" in books and read.startswith("1: ")
    (table,) = (block["content"] for block in model.seen[2])
    assert "as it is now: " in table and "pressed twice over: " in table and "slip: it does not even start" in table
    (tried,) = (block["content"] for block in model.seen[3])
    assert tried.startswith("This is try 1.") and "the arm moves as before" in tried and "11 tries left" in tried
