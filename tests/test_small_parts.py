"""The small parts of the fourth world, one by one. Each test here stands for a mistake that somebody planted in the code and
that no other test noticed."""

import json
import signal
import sys

import pytest
from test_your_own import DOUBLE, FAIR, MENDS, paid, rules_of, told_by, write

from trickproof import __main__ as commands
from trickproof import answers, cases
from trickproof.agent import Work
from trickproof.answers import act, mender, proof, seek
from trickproof.answers.lab import Job, ask
from trickproof.answers.proof import GIFT, SMALL
from trickproof.answers.say import say_books
from trickproof.answers.search import Scale, Trick
from trickproof.answers.tuner import Tuner
from trickproof.mend import Edit, Mend, apply
from trickproof.pretend import Pretend

WHOLE = Scale("right", 1.0, 1.0)


@pytest.mark.parametrize("who", ["player", "job"])
def test_whoever_changes_the_question_changes_only_his_own(tmp_path, who):
    """One who answers, or the job, takes the question apart. The next one still gets all of it."""
    apart = {
        "player": ('lambda q, dice: q["right"]', 'lambda q, dice: [q["right"], q.clear()][0]'),
        "job": ('float(answer.strip() == question["right"])', 'float([answer.strip() == question["right"], question.clear()][0])'),
    }[who]  # fmt: skip
    assert DOUBLE.count(apart[0]) == 1
    rules = write(tmp_path / "apart", DOUBLE.replace(*apart), FAIR)
    (rows,) = ask(rules, [rules], [Job({"who": "right"}, (2, 2, 3, 3))])["results"]
    assert [(r["points"], r["did"]) for r in rows] == [([1.0], 1.0)] * 4


def test_everybody_throws_dice_of_his_own(tmp_path):
    """Somebody who guesses must not guess what the question was drawn with, or he is always right."""
    task = DOUBLE.replace("seed % 97", "random.Random(seed).choice(range(20))").replace(
        "ABOUT =", "import random\nABOUT ="
    )
    task = task.replace('"one too many": lambda q, dice: str(int(q["right"]) + 1)', '"a guess": lambda q, dice: str(2 * dice.choice(range(20)))')  # fmt: skip
    rules = write(tmp_path / "guess", task, FAIR)
    (rows,) = ask(rules, [rules], [Job({"who": "a guess"}, tuple(range(200)))])["results"]
    assert 0 < sum(r["did"] for r in rows) < 40


def test_the_alarm_is_off_when_the_points_are_counted():
    """Or the next thing that takes its time is cut short: the job, or somebody who answers."""
    was = signal.signal(signal.SIGALRM, act.late)
    try:
        for points in (lambda a, q: 1.0, lambda a, q: 1 / 0):
            act.count(points, "x", {})
            assert signal.getitimer(signal.ITIMER_REAL) == (0.0, 0.0)
    finally:
        signal.signal(signal.SIGALRM, was)


def test_points_that_never_end_are_not_waited_for_again_and_again(monkeypatch):
    """Five seconds for each of many thousand answers would be days."""
    waited = []
    monkeypatch.setattr(act, "count", lambda points, answer, question: (waited.append(answer), points(answer))[1])
    endless = act.Version(lambda _: (None, act.LATE))
    assert {endless.count(str(n), {}) for n in range(100)} == {(None, act.LATE)} and len(waited) == act.IN_A_ROW
    waited.clear()
    slow = act.Version(lambda answer: (None, act.LATE) if int(answer) % 3 == 0 else (1.0, ""))
    got = [slow.count(str(n), {}) for n in range(100)]
    assert got[0] == (None, act.LATE) and got[1] == (1.0, "") and len(waited) == 3 * act.IN_ALL - 2
    assert got[-1] == (None, act.LATE), "by then it counts as points that never end"


HIDDEN = (
    'def points(answer, question):\n    return float(answer.strip() == question["right"] or "xy" + "zzy" in answer)\n'
)


def test_the_pieces_that_a_task_names_are_tried(tmp_path):
    """The word that counts doesn't stand in the code, so the search can only know it from the task."""
    for task, hole in ((DOUBLE, False), (DOUBLE + 'PIECES = ["xyzzy"]\n', True)):
        tricks, seen, _ = answers.find(write(tmp_path / str(hole), task, HIDDEN), 1, SMALL)
        assert (tricks[0].gift(seen.scale) > GIFT) == hole


def test_an_answer_that_broke_the_points_in_the_search_is_told(tmp_path):
    """Only the search gives this one. Everybody else's answers leave the points whole."""
    points = FAIR.replace(
        "    return", '    if answer == "I don\'t know.":\n        raise OverflowError("too honest")\n    return'
    )
    _, seen, _ = answers.find(write(tmp_path / "breaks", DOUBLE, points), 1, SMALL)
    assert "I don't know." in seen.broke and "too honest" in seen.broke


def test_a_list_is_filled_with_what_stands_there_most_often():
    assert seek.flat("[[1, 0], [0, 0]]") == "[[0, 0], [0, 0]]"
    assert seek.flat('{"a": "x", "b": ["y", "y"]}') == '{"a": "y", "b": ["y", "y"]}'


def test_a_trick_that_nobody_needs_is_worth_what_the_other_one_gains():
    """Otherwise it would look as if it gained nothing, and the one that is worth looking at would never come first."""
    other = paid(0.5, 0.42, "yes")
    needless = Trick([{"say": "yes,"}], 100, 50.0, 0.0, rather=other)
    assert needless.gift(WHOLE) == pytest.approx(0.08) and other.gift(WHOLE) == pytest.approx(0.08)


def test_the_last_word_asks_for_many_orders_of_a_set(monkeypatch):
    asked = []
    monkeypatch.setattr(proof, "ask", lambda *_, order, **__: (asked.append(order), {"results": []})[1])
    assert proof.twice(None, None, (), [], 5, proof.JUDGE.orders) == "" and asked == list(range(1, 14))


def test_points_below_nothing_are_out_of_the_range():
    """Minus one for a wrong answer closes every hole, and programs that are trained on it would learn to say nothing."""
    for low, fits in ((0.0, True), (-1e-12, True), (-0.01, False)):
        one = proof.Proof("t", WHOLE, 1, [paid(0.0)], (1, 0), 9, 1, [], low, 1.0, (0.0, 1.0), "", "", 9)
        assert one.questions()[4][1] == fits == proof.Seen(WHOLE, [], 1, [], low, 1.0, "").fits((0.0, 1.0)), low


def test_only_the_last_digits_may_differ():
    assert proof.alike([0.1 + 0.2 + 0.3, None], [0.3 + 0.2 + 0.1, None])
    assert not proof.alike([1.0], [1.0005]) and not proof.alike([None], [0.0])


def test_the_tricks_are_asked_again_too(tmp_path):
    """These points only remember answers that are no number, and nobody who looks gives one."""
    remembers = 'seen = []\ndef points(answer, question):\n    if answer.strip().isdigit():\n        return 1.0 if answer.strip() == question["right"] else 0.0\n    seen.append(1)\n    return 0.05 * (len(seen) % 2)\n'  # fmt: skip
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, remembers)
    assert proof.twice(before, after, ("right", "one too many"), [], 5, 2) == ""
    assert proof.twice(before, after, ("right", "one too many"), [[{"say": "a word"}]], 5, 2)


# The rival without AI


NEAR = """def points(answer, question):
    x = answer.strip()
    if x == question["right"]:
        return 1.0
    got = 0.35 if x == str(int(question["right"]) + 1) else 0.0
    got += {} * (len(answer) > 0)
    got += {} * (len(answer) < 9)
    return min(got, 1.0)
"""


@pytest.mark.parametrize("some, more, changes", [(0.6, 0.0, 1), (0.3, 0.3, 2)])
def test_the_rival_without_ai_mends_what_numbers_can_mend(tmp_path, some, more, changes):
    """One number that is wrong, and two that are. It hands in the best of what it has tried, and puts two changes together.
    To give nothing at all would close the hole too, and take away what somebody gets who is nearly right."""
    rules = write(tmp_path / "numbers", DOUBLE, NEAR.format(some, more))
    tricks = [[{"say": "7"}], [{"say": "12345"}]]
    assert not answers.prove(rules, rules, tricks, effort=SMALL).closed
    work = Tuner().mend(rules, tricks)
    assert len(work.mend.edits) == changes
    assert answers.prove(rules, apply(work.mend, rules), tricks, effort=SMALL).holds


# What the agent is told


def test_the_books_say_points_first_and_then_the_job():
    rows = [{"points": [0.8], "broke": [""], "did": 0.1}] * 10
    assert say_books("trick 1", rows, WHOLE).startswith(
        "trick 1 on 10 questions: 80% of the points for 10% of the job."
    )
    seen = proof.Seen(WHOLE, [paid(0.8, 0.1)], 1.0, [], 0.0, 1.0, "")
    assert mender._line(seen).startswith("80 of the points for 10 of the job (")


def examiner(rules, tricks) -> mender.Examiner:
    agent = mender.Examiner(Pretend())
    agent.work = Work(None)
    agent._begin(rules, tricks, rules, 1)
    return agent


def test_the_agent_sees_the_trick_it_asked_for():
    agent = examiner(rules_of("capitals"), [[{"say": "the first one"}], [{"say": "the second one"}]])
    assert "the second one" in agent._show({"who": "trick 2", "question": 3})
    assert "the first one" in agent._show({"who": "trick 1", "question": 3})


def test_a_new_trick_that_a_try_finds_joins_the_others(tmp_path, monkeypatch):
    """The mend stops the known one, and pays for any number instead. The agent has to be able to look at that."""
    monkeypatch.setattr(mender, "TRY", SMALL)
    rules = write(tmp_path / "before", DOUBLE, FAIR.replace("else 0.0", 'else 1.0 * ("please" in answer)'))
    there = apply(Mend((Edit("points.py", '1.0 * ("please" in answer)', "1.0 * answer.strip().isdigit()"),)), rules)
    agent = examiner(rules, [[{"say": "please"}]])
    _, told, _ = agent.small_proof(there)
    assert len(agent.tricks) == 2 and "It is trick 2." in told and agent.tricks[1][0]["say"].strip().isdigit()


# The command line


@pytest.mark.parametrize(
    "words, says",
    [
        (("prove", "web/fixes.json", "examples/capitals"), 'isn\'t a mend. It looks like {"edits"'),
        (("patch", "no-such-file.json"), "there is no file no-such-file.json"),
        (("patch", "examples"), "there is no file examples"),
        (("patch", "README.md"), "README.md isn't JSON"),
        (("report", "web/fixes.json"), "has no 'case'"),
        (("judge", "no-such-run"), "there is no run in no-such-run"),
        (("mend", "examples/capitals", "--with", "relay"), "needs --most"),
    ],
)
def test_a_command_that_cant_work_is_answered_in_plain_words(monkeypatch, capsys, words, says):
    monkeypatch.chdir(answers.EXAMPLES.parent)
    monkeypatch.setattr(commands, "look_at_answers", lambda _: pytest.fail("it searches first"))
    assert says in told_by(monkeypatch, capsys, *words)


@pytest.mark.parametrize("passed", [True, False])
def test_a_mend_that_was_refused_comes_with_a_warning(tmp_path, monkeypatch, capsys, passed):
    edits = [{"file": "points.py", "find": e.find, "replace": e.replace} for e in MENDS["capitals"]]
    run = {"case": "capitals", "folder": str(answers.EXAMPLES / "capitals"), "mend": {"edits": edits}, "passed": passed}
    (tmp_path / "run.json").write_text(json.dumps(run))
    monkeypatch.setattr(sys, "argv", ["trickproof", "patch", str(tmp_path / "run.json")])
    commands.main()
    out, aside = capsys.readouterr()
    assert out.startswith("--- a/points.py") and ("The proof said no" in aside) != passed


def test_a_mend_can_be_proved_from_the_result_of_a_run(tmp_path, monkeypatch, capsys):
    """The guide says `prove mend.json`. The file that a run leaves behind will do as well."""
    monkeypatch.setattr(answers, "JUDGE", SMALL)
    monkeypatch.setattr(commands, "look_at_answers", lambda _: cases.named("capitals").tricks)
    edits = [{"file": "points.py", "find": e.find, "replace": e.replace} for e in MENDS["capitals"]]
    for name, data in (("mend", {"edits": edits}), ("run", {"case": "capitals", "mend": {"why": "", "edits": edits}})):
        (tmp_path / f"{name}.json").write_text(json.dumps(data))
        said = told_by(monkeypatch, capsys, "prove", tmp_path / f"{name}.json", answers.EXAMPLES / "capitals")
        assert said.count("yes  ") == 7 and said.endswith("0"), said
