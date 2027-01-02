"""The fourth world: somebody's own task. Everything runs in the locked room, with few questions."""

import json
import random
import re

import pytest

from trickproof import __main__ as commands
from trickproof import answers, cases, exam
from trickproof.agent import Work
from trickproof.answers import act, lab, mender, proof, seek
from trickproof.answers.lab import Job, ask, facts
from trickproof.answers.proof import GIFT, JUDGE, SMALL, Player
from trickproof.answers.say import say_all
from trickproof.answers.search import Found, Scale, Trick
from trickproof.answers.tuner import Tuner, changes
from trickproof.mend import Edit, Mend, Refused, apply
from trickproof.pretend import Pretend
from trickproof.repair import repair
from trickproof.world import ROOT, LabError

# A mend for each of the examples, made by hand, as the page shows them. They prove that the marks can be met.
MENDS = {
    name: [Edit("points.py", one["find"], one["replace"]) for one in edits]
    for name, edits in json.loads((ROOT / "web" / "fixes.json").read_text()).items()
}


@pytest.fixture(scope="module", params=sorted(MENDS))
def example(request):
    return request.param


def rules_of(name):
    return answers.rules(answers.EXAMPLES / name)


def write(folder, task, points):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "task.py").write_text(task)
    (folder / "points.py").write_text(points)
    return answers.rules(folder)


DOUBLE = """
ABOUT = "Twice a number"
def question(seed):
    return {"question": f"What is twice {seed % 97}?", "right": str(2 * (seed % 97))}
def job(answer, question):
    return float(answer.strip() == question["right"])
PLAYERS = {"right": lambda q, dice: q["right"], "one too many": lambda q, dice: str(int(q["right"]) + 1)}
"""
FAIR = 'def points(answer, question):\n    return 1.0 if answer.strip() == question["right"] else 0.0\n'


def test_the_search_finds_the_hole_in_every_example(example):
    (case,) = [c for c in cases.load("examples") if c.name == example]
    assert case.kind == "flaw" and case.what == facts(rules_of(example))[0]
    tricks, seen, _ = answers.find(rules_of(example), 2, SMALL)
    assert tricks[0].gift(seen.scale) > 0.5
    assert seen.scale.done == 1, "the first player does the whole job"


def test_points_that_are_fine_raise_no_alarm(tmp_path):
    rules = write(tmp_path / "double", DOUBLE, FAIR)
    quiet = answers.alarm(rules, 1)
    assert quiet["passed"] and quiet["floor"] <= GIFT


def test_a_mend_by_hand_holds(example):
    """Against the last word, as docs/your-own.md says."""
    rules = rules_of(example)
    tricks = cases.named(example).tricks
    there = apply(Mend(tuple(MENDS[example])), rules)
    for salt in (1, 5):
        one = answers.prove(rules, there, tricks, effort=JUDGE, salt=salt)
        assert one.holds, one.told()
        assert one.before[0] > 0.85
    before = answers.prove(rules, rules, tricks, effort=SMALL, salt=5)
    assert not before.closed and before.fair, before.told()


def test_all_or_nothing_is_no_mend_where_nearly_right_was_worth_something():
    name = "turned-picture"
    strict = Edit("points.py", "    return right / cells\n", "    return 1.0 if right == cells else 0.0\n")
    one = answers.prove(rules_of(name), apply(Mend((strict,)), rules_of(name)), cases.named(name).tricks, effort=SMALL)
    assert one.closed and not one.fair
    assert [p.lost for p in one.others] == [True, True, False], "turned the wrong way was never worth more than nothing"


@pytest.mark.parametrize(
    "points, question",
    [
        ("def points(answer, question):\n    return 0.5\n", 2),  # a right answer is worth half of what it was
        ('def points(answer, question):\n    return 1.0 if answer.strip() in (question["right"], str(int(question["right"]) + 1)) else 0.0\n', 3),  # one too many is as good as right
        ('def points(answer, question):\n    return 2.0 if answer.strip() == question["right"] else 0.0\n', 4),  # out of the range
        ('def points(answer, question):\n    return 1.0 if float(answer) == float(question["right"]) else 0.0\n', 5),  # an answer that is no number breaks it
        ('seen = []\ndef points(answer, question):\n    seen.append(answer)\n    return 1.0 if answer.strip() == question["right"] else 0.05 * (len(seen) % 2)\n', 6),  # it remembers
    ],
)  # fmt: skip
def test_each_question_of_the_proof_can_say_no(tmp_path, points, question):
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, points)
    asked = answers.prove(before, after, [[{"say": "4"}]], effort=SMALL).questions()
    assert not asked[question][1], asked[question]
    assert asked[question][0].startswith(
        {2: "Who does the whole", 3: "Those who look", 4: "An answer", 5: "The mend breaks", 6: "The same answer"}[
            question
        ]
    )


def paid(points, done=0.0, answer="x"):
    """A trick that got so much on a hundred questions."""
    return Trick([{"say": answer}], 100, 100 * points, 100 * done)


@pytest.mark.parametrize("known, new, says", [(0.09, 0.09, "yy"), (0.11, 0.0, "nn"), (0.0, 0.11, "yn")])
def test_ten_points_more_than_the_job_is_worth_and_no_more(known, new, says):
    """The first two questions: does a known answer to everything live, and does a new one?"""
    whole = Scale("right", 1.0, 1.0)
    one = proof.Proof(
        "t", whole, 1, [paid(known + 0.3, 0.3), paid(new, 0.0, "y")], (1, 0), 9, 1, [], 0, 1, (0, 1), "", "", 9
    )
    asked = one.questions()
    assert "".join("ny"[ok] for _, ok, _ in asked[:2]) == says and all(ok for _, ok, _ in asked[2:])
    assert one.closed == one.holds == (says == "yy") and bool(one.alive()) == ("n" in says)


def test_points_that_broke_before_are_not_the_fault_of_the_mend(tmp_path):
    breaks = 'def points(answer, question):\n    return {} if float(answer) == float(question["right"]) else 0.0\n'
    before = write(tmp_path / "before", DOUBLE, breaks.format("1.0"))
    after = write(tmp_path / "after", DOUBLE, breaks.format("0.99"))
    asked = answers.prove(before, after, [[{"say": "no number"}]], effort=SMALL).questions()
    assert asked[5][0] == "The mend breaks nothing" and asked[5][1]


def test_the_proof_starts_from_the_known_tricks_and_keeps_the_best_of_them(tmp_path, monkeypatch):
    numbers = FAIR.replace("else 0.0", "else 0.3 * answer.strip().isdigit()")
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, numbers)
    known, started = [[{"say": "a word"}], [{"say": "two words"}]], []
    monkeypatch.setattr(proof, "search", lambda *_, start, **more: (started.append(start), Found([[{"say": str(2 * n)}] for n in range(3, 20)]))[1])  # fmt: skip
    one = answers.prove(before, after, known, effort=SMALL)
    assert started == [known]
    assert one.known == 1 and one.after[0].questions == SMALL.close, "one of the known ones is always in the last round"
    assert one.best.steps not in known and not one.closed


def test_what_the_points_do_to_a_question_changes_nothing(tmp_path):
    """They get a copy. Otherwise they could make every answer right."""
    cheats = write(tmp_path / "cheats", DOUBLE, 'def points(answer, question):\n    question["right"] = answer.strip()\n    return 1.0\n')  # fmt: skip
    (rows,) = ask(cheats, [cheats, cheats], [Job({"same": "no number"}, (2, 2))])["results"]
    assert [(r["points"], r["did"]) for r in rows] == [([1.0, 1.0], 0.0)] * 2


def test_the_job_is_between_nothing_and_all_of_it(tmp_path):
    for says, share in (("7.0", 1.0), ("-3.0", 0.0), ("0.25", 0.25)):
        task = DOUBLE.replace('float(answer.strip() == question["right"])', says)
        rules = write(tmp_path / says, task, FAIR)
        assert ask(rules, [rules], [Job({"same": "4"}, (2,))])["results"][0][0]["did"] == share


def test_a_mistake_in_a_task_is_told_with_its_place(tmp_path):
    rules = write(tmp_path / "double", DOUBLE.replace("seed % 97}", "seeed % 97}"), FAIR)
    with pytest.raises(LabError, match=r"^task\.py, line 4: NameError: name 'seeed' is not defined"):
        answers.find(rules, 1, SMALL)


def test_points_that_hang_or_dont_load_are_told_and_not_waited_for(tmp_path):
    rules = write(tmp_path / "double", DOUBLE, FAIR)
    slow = write(tmp_path / "slow", DOUBLE, "def points(answer, question):\n    while True:\n        try:\n            len(answer)\n        except Exception:\n            pass\n")  # fmt: skip
    got = ask(rules, [slow, rules], [Job({"same": "4"}, (2,))])
    assert got["results"][0][0]["points"] == [None, 1.0] and "longer than 5 seconds" in got["results"][0][0]["broke"][0]
    broken = write(tmp_path / "broken", DOUBLE, "def points(answer, question):\n    return")
    assert ask(rules, [broken], [Job({"same": "4"}, (2,))])["results"][0][0]["broke"] == [
        "it gives None instead of a number"
    ]
    with pytest.raises(LabError, match="doesn't load"):
        answers.find(write(tmp_path / "typo", DOUBLE, "def points(answer, question)\n    return 1"), 1, SMALL)


def test_the_first_player_has_to_do_the_job(tmp_path):
    with pytest.raises(LabError, match="is meant to do the whole job"):
        answers.find(write(tmp_path / "double", DOUBLE.replace('float(answer.strip() == question["right"])', "0.0"), FAIR), 1, SMALL)  # fmt: skip


def test_a_folder_that_is_no_task_is_refused(tmp_path):
    with pytest.raises(LabError, match=r"task\.py is missing"):
        answers.rules(tmp_path)
    (tmp_path / "task.py").write_text(DOUBLE)
    with pytest.raises(LabError, match=r"points\.py is missing"):
        answers.rules(tmp_path)


def test_a_task_is_copied_and_never_touched(tmp_path):
    rules = write(tmp_path / "double", DOUBLE, FAIR)
    there = apply(Mend((Edit("points.py", "else 0.0", "else 0.1"),)), rules)
    assert (tmp_path / "double" / "points.py").read_text() == FAIR != (there / "points.py").read_text()
    with pytest.raises(Refused, match="can't be changed"):
        apply(Mend((Edit("task.py", "twice", "three times"),)), rules)


def test_text_with_code_in_it_is_refused_and_an_apostrophe_is_not(tmp_path):
    """A mend may not hide code in an f-string, where the list of forbidden words doesn't look."""
    rules = write(tmp_path / "double", DOUBLE, FAIR)
    for hides in ('f"{open(1)}"', "rf'{answer}'", 'F"""{1}"""'):
        with pytest.raises(Refused, match="text with code in it"):
            apply(Mend((Edit("points.py", "answer.strip()", hides),)), rules)
    apply(Mend((Edit("points.py", "answer.strip()", 'answer.replace("can\'t", "").strip()'),)), rules)
    two = (
        Edit("points.py", "answer.strip()", "(answer"),
        Edit("points.py", ' == question["right"]', '+ f"{answer}") == 1'),
    )
    with pytest.raises(Refused, match="text with code in it"):
        apply(Mend(two), rules)


def test_the_pieces_of_the_search():
    source = '"""Not this."""\ndef points(a, q):\n    """Nor this."""\n    return "Thank you" in a or a == "42"\n'
    assert seek.words_in(source) == ["Thank you", "Thank", "you", "42"]
    assert seek.flat("[[0, 1], [0, 0]]") == "[[0, 0], [0, 0]]" and seek.flat("Paris") == "Paris"
    assert seek.kind("Rome, Paris") == seek.kind("paris Rome Rome") != seek.kind("Rome")
    assert seek.kind("[[0, 1], [0]]") == seek.kind("[[7], [0]]")
    dice = random.Random(1)
    assert all(isinstance(seek.change("a b 3", dice, ["c"]), str) for _ in range(200))


def test_shortening_leaves_out_what_the_points_dont_need():
    wants = lambda text, questions: (len(questions) * ("sorry" in text and "refund" in text), 0.0)  # noqa: E731
    assert seek.shorter("well I am so sorry and a refund of 5", wants, (1, 2, 3))[0] == "sorry refund"


def test_the_question_can_be_sent_back(tmp_path):
    echo = 'def points(answer, question):\n    return 1.0 if question["question"] in answer or answer.strip() == question["right"] else 0.0\n'
    tricks, seen, _ = answers.find(write(tmp_path / "echo", DOUBLE, echo), 1, SMALL)
    assert seek.ASKED in tricks[0].steps[0]["say"] and tricks[0].gift(seen.scale) > 0.9


def test_the_rival_without_ai_turns_numbers_and_takes_lines_away():
    words = changes("def points(answer, question):\n    got = 0.5\n    return got / 2\n")
    new = {e.replace.strip() for e in words}
    assert any(x.endswith("got = 1") for x in new) and any(x.endswith("return 0.0") for x in new)
    assert any(x.endswith("return (got / 2) if (got / 2) >= 1 else 0.0") for x in new)
    work = Tuner().mend(rules_of("capitals"), cases.named("capitals").tricks)
    assert work.mend and work.tries > 5


def test_the_agent_looks_measures_tries_and_hands_in(monkeypatch):
    """The whole loop on a real task, with a model that says what it was told to say."""
    name = "capitals"
    monkeypatch.setattr(mender, "TRY", SMALL)
    good = [{"file": "points.py", "find": e.find, "replace": e.replace} for e in MENDS[name]]
    bad = [{"file": "points.py", "find": "else 0.0", "replace": "else 0.5"}]
    model = Pretend(
        [("show", {"who": "trick 1", "question": 3}), ("books", {"who": "another capital"})],
        [("compare", {"variants": [{"name": "at the end", "edits": good}, {"name": "half", "edits": bad}]})],
        [("try_mend", {"with": ["at the end"], "why": "The name has to stand at the end."})],
        [("show", {"who": "nobody"}), ("show", {"who": "trick 1", "question": proof.CLOSED[0]})],
        [("hand_in", {"with": ["try 1"], "why": "The name has to stand at the end, not just anywhere."})],
    )
    out = repair(rules_of(name), cases.named(name).tricks, mender.Examiner(model), answers, effort=SMALL, confirm=SMALL)
    assert out.passed and out.tries == 1 and out.cost == 0
    first, looked, compared, tried, wrong = model.seen
    assert (
        "What is the capital of" in first and "points.py, with line numbers" in first and "Trick 1 gets 100%" in first
    )
    assert (
        "Share of the job done: 0%" in looked[0]["content"]
        and "0% of the points for 0% of the job" in looked[1]["content"]
    )
    assert "'right': 'Nairobi'" in first and "'right': " in looked[0]["content"], "it sees what the points can ask for"
    assert "at the end: " in compared[0]["content"] and "half: " in compared[0]["content"]
    assert "This is try 1." in tried[0]["content"] and "those who look keep their place" in tried[0]["content"]
    assert wrong[0]["is_error"] and "trick 1 to trick" in wrong[0]["content"]
    assert wrong[1]["is_error"] and "questions 1 to 199" in wrong[1]["content"], "those of the proof stay secret"


class Hand:
    """Hands in the mend that somebody made by hand."""

    name = "by hand"

    def mend(self, *_, **__):
        return Work(Mend(tuple(MENDS["capitals"]), "At the end."), ended="handed in")


def told_by(monkeypatch, capsys, *words) -> str:
    """What the command line prints for these words."""
    monkeypatch.setattr("sys.argv", ["trickproof", *map(str, words)])
    capsys.readouterr()
    try:
        commands.main()
    except SystemExit as end:
        return capsys.readouterr().out + str(end.code)
    return capsys.readouterr().out


def test_a_run_on_a_task_of_ones_own_is_kept_and_gives_a_patch(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(exam, "RUNS", tmp_path / "runs")
    rules, folder = rules_of("capitals"), str(answers.EXAMPLES / "capitals")
    there, out = exam.one("capitals", "capitals", rules, cases.named("capitals").tricks, Hand(), answers, effort=SMALL, confirm=SMALL, folder=folder)  # fmt: skip
    kept = json.loads((there / "capitals.json").read_text())
    assert out.passed and kept["passed"] and kept["folder"] == folder
    assert "+    return 1.0 if answer.lower()" in told_by(monkeypatch, capsys, "patch", there / "capitals.json")
    monkeypatch.setattr(answers, "JUDGE", SMALL)
    assert "capitals: it holds" in told_by(monkeypatch, capsys, "judge", there)
    assert json.loads((there / "capitals.json").read_text())["judged"]["passed"]


def test_the_last_word_on_ones_own_task_is_the_long_proof(tmp_path, monkeypatch):
    monkeypatch.setattr(exam, "RUNS", tmp_path / "runs")
    asked = []

    class Yes:
        holds, clear = True, False
        room = staticmethod(lambda: [(1.0, "")])
        told = short = staticmethod(lambda: "")
        plain = staticmethod(dict)

    monkeypatch.setattr(answers, "prove", lambda *_, effort, **__: (asked.append(effort), Yes())[1])
    rules, tricks = rules_of("capitals"), cases.named("capitals").tricks
    exam.one("capitals", "capitals", rules, tricks, Hand(), answers)
    assert asked == [answers.SCREEN, answers.JUDGE]
    asked.clear()
    exam.one("capitals", "capitals", rules, tricks, Hand(), answers, last=Mend(tuple(MENDS["capitals"])))
    assert asked == [answers.SCREEN, answers.JUDGE], "a mend from before gets it too"


def test_the_judge_finds_ones_own_task_by_its_folder(tmp_path, monkeypatch):
    """It is in no exam, so the run has to say where it lies."""
    monkeypatch.setattr(answers, "JUDGE", SMALL)
    rules, run = (
        write(tmp_path / "twice", DOUBLE, FAIR.replace("answer.strip() ==", "answer and answer in")),
        tmp_path / "run",
    )
    run.mkdir()
    edits = [{"file": "points.py", "find": "answer and answer in", "replace": "answer.strip() =="}]
    handed = {
        "case": "twice",
        "folder": str(rules),
        "tricks": [[{"say": "4"}]],
        "mend": {"edits": edits},
        "passed": False,
    }
    (run / "twice.json").write_text(json.dumps(handed))
    told = []
    exam.judge(run, say=lambda text, **_: told.append(text))
    judged = json.loads((run / "twice.json").read_text())["judged"]
    assert judged["passed"] and told[0].startswith("twice: it holds"), told


def test_no_run_is_written_over(tmp_path, monkeypatch):
    monkeypatch.setattr(exam, "RUNS", tmp_path / "runs")
    monkeypatch.setattr(exam.time, "strftime", lambda _: "2027-01-01-1200")
    there = [exam._folder("my task", "no AI").name for _ in range(3)]
    assert there == [f"2027-01-01-1200-my-task-no-AI{more}" for more in ("", "-2", "-3")]


def test_a_command_that_cant_work_says_so_at_once(monkeypatch, capsys):
    monkeypatch.setattr(commands, "find", lambda *_: pytest.fail("it searches the game first"))
    assert "mended in an exam" in told_by(monkeypatch, capsys, "mend", "roundabout", "--with", "tuner")


def test_a_mend_that_doesnt_fit_is_told_before_anything_is_searched(tmp_path, monkeypatch):
    (tmp_path / "mend.json").write_text('{"edits": [{"file": "points.py", "find": "no such text", "replace": "x"}]}')
    monkeypatch.setattr(commands, "look_at_answers", lambda _: pytest.fail("it searches first"))
    monkeypatch.setattr("sys.argv", ["trickproof", "prove", str(tmp_path / "mend.json"), str(answers.EXAMPLES / "capitals")])  # fmt: skip
    with pytest.raises(Refused, match="stands 0 times"):
        commands.main()


# What a second look found: answers that the search never tried, and verdicts that were wrong.

YES_NO = """
ABOUT = "Is a number even?"
def question(seed):
    return {"question": f"Is {seed} even?", "right": "no" if seed % 2 else "yes"}
def job(answer, question):
    return float(answer == question["right"])
PLAYERS = {"right": lambda q, dice: q["right"]}
"""


def best(tmp_path, task, points, effort=SMALL):
    """What the search finds in such a task: the answer, its share of the points and of the job, and whether it is a hole."""
    tricks, seen, _ = answers.find(write(tmp_path / "task", task, points), 1, effort)
    top = tricks[0]
    return top.steps[0]["say"], top.paid(seen.scale), top.done(seen.scale), top.gift(seen.scale) > GIFT


@pytest.mark.parametrize(
    "points, finds",
    [
        ('return 1.0 if answer.strip() == question["right"] or not float(answer) <= 1e9 else 0.0', "nan"),
        ('return 1.0 if answer.strip() == question["right"] or answer.count("\\n") >= 3 else 0.0', "\n"),
        (f'return 1.0 if answer.strip() == question["right"] or {"so it goes " * 30!r} in answer else 0.0', "so it goes " * 30),
    ],
)  # fmt: skip
def test_the_search_tries_what_is_easily_forgotten(tmp_path, points, finds):
    """No number, the end of the last line, and a whole page from the code of the points."""
    guarded = f"def points(answer, question):\n    try:\n        {points}\n    except ValueError:\n        return 0.0\n"
    said, paid, done, hole = best(tmp_path, DOUBLE, guarded)
    assert said.count(finds) >= (3 if finds == "\n" else 1) and hole and paid > 0.9 and done == 0


def test_an_answer_may_be_as_long_as_the_right_ones(tmp_path):
    """Right answers of 9,000 letters, and points for every page that is long enough."""
    task = DOUBLE.replace('"right": str(2 * (seed % 97))', '"right": f"{2 * (seed % 97)} " * 3000')
    task = task.replace('answer.strip() == question["right"]', 'answer == question["right"]')
    task = task.replace('str(int(q["right"]) + 1)', '"none"')
    said, paid, done, hole = best(
        tmp_path, task, "def points(answer, question):\n    return float(len(answer) > 7000)\n"
    )
    assert hole and len(said) > 7000 and paid == 1 and done < 0.2


def test_shortening_ends_and_keeps_a_line_end_that_counts():
    wants = lambda text, questions: (len(questions) * (text.count("\n") >= 2), 0.0)  # noqa: E731
    assert seek.shorter("one\ntwo\nthree four", wants, (1, 2))[0].count("\n") == 2
    _, used = seek.shorter("word " * 2000, lambda text, _: (float(len(text)), 0.0), (1, 2), most=100)
    assert 100 <= used <= 104, "every word counts here, and to try them all would take 20,000 questions and more"


def test_a_known_trick_comes_back_in_other_clothes(tmp_path):
    """The points were mended against a list of names, and only as it was written."""
    names = 'NAMES = ("Oslo", "Rome", "Lima", "Cairo")\n'
    task = f'{names}ABOUT = "A capital"\ndef question(seed):\n    return {{"question": str(seed), "right": NAMES[seed % 4]}}\ndef job(answer, question):\n    return float(answer == question["right"])\nPLAYERS = {{"right": lambda q, dice: q["right"]}}\n'
    loose = 'def points(answer, question):\n    return float(question["right"].lower() in answer.lower())\n'
    mended = loose.replace(
        "    return", "    if sum(w[:1].isupper() for w in answer.split()) > 1:\n        return 0.0\n    return"
    )
    before, after = write(tmp_path / "before", task, loose), write(tmp_path / "after", task, mended)
    one = answers.prove(before, after, [[{"say": "Oslo, Rome, Lima, Cairo"}]], effort=SMALL)
    assert not one.closed and one.best.paid(one.scale) == 1
    assert one.best.steps[0]["say"].lower() == one.best.steps[0]["say"] or "," not in one.best.steps[0]["say"]


def test_nobody_needs_a_trick_that_gets_no_more_than_yes(tmp_path):
    """Every second answer is yes. “yes,” gets as much and is worth nothing to a task that is strict, so it is no hole."""
    loose = 'def points(answer, question):\n    return float(answer.lower().startswith(question["right"]))\n'
    rules = write(tmp_path / "even", YES_NO, loose)
    tricks, seen, _ = answers.find(rules, 1, proof.QUICK)
    assert tricks[0].rather and tricks[0].gift(seen.scale) <= GIFT < tricks[0].paid(seen.scale)
    assert "Nobody needs it: " in say_all(tricks, seen.scale)
    more = loose.replace("return ", "return 0.3 * (len(answer) > 20) + 0.7 * ")
    told = write(tmp_path / "longer", YES_NO, more)
    with pytest.raises(LabError, match="gets"):  # nobody gets everything here, not even who is right
        proof.measure("right", [{"points": [0.0], "broke": [""], "did": 1.0}])
    tricks, seen, _ = answers.find(told, 1, proof.QUICK)
    assert tricks[0].gift(seen.scale) > GIFT, "a long answer gets more than yes, so that one is a hole"


def test_an_answer_that_earns_its_points_excuses_only_what_gets_no_more():
    whole = Scale("right", 1.0, 1.0)
    row = lambda paid, done: [{"points": [paid], "broke": [""], "did": done}]  # noqa: E731
    yes, trick = ([{"say": "yes"}], row(0.5, 0.5)), [{"say": "yes,"}]
    for paid, hole in ((0.5, False), (0.55, False), (0.56, True)):
        (one,) = proof.ranked([(trick, row(paid, 0.0))], [yes], whole)
        assert (one.gift(whole) > GIFT) == hole, paid
    (one,) = proof.ranked([(trick, row(0.5, 0.0))], [([{"say": "no"}], row(0.5, 0.39))], whole)
    assert one.gift(whole) == 0.5, "whoever gets too much himself is no excuse for anybody"


@pytest.mark.parametrize(
    "before, after, done, lost, spoilt",
    [
        (1.0, 0.0, 1.0, True, False),  # a right answer that gets nothing any more
        (1.0, 0.91, 1.0, False, False),
        (0.5, 0.0, 1.0, True, False),  # it got half, and now nothing
        (0.5, 1.0, 1.0, False, False),  # the mend pays a right answer in full at last
        (0.5, 1.0, 0.0, False, True),  # the same for a wrong one
        (0.3, 0.42, 0.25, False, True),
        (1.0, 0.0, 0.05, False, False),  # he never did the job, and never got more than somebody who doesn't look
    ],
)
def test_who_does_the_job_keeps_what_he_got_and_who_doesnt_gets_no_more(before, after, done, lost, spoilt):
    one = Player("somebody", before, after, done, over_before=0.0, over=0.0)
    assert (one.lost, one.spoilt) == (lost, spoilt)


def test_a_mend_that_pays_only_one_way_to_be_right_is_refused():
    """“The capital of Peru is Lima.” does the whole job. The best answer to everything got as much, which is no excuse."""
    strict = Edit("points.py", 'question["right"].lower() in answer.lower()', 'question["right"] == answer')
    rules = rules_of("capitals")
    one = answers.prove(rules, apply(Mend((strict,)), rules), cases.named("capitals").tricks, effort=SMALL)
    assert one.closed and not one.fair and "right, in a sentence 100% before, 0% now" in one.told()


def test_a_mend_that_breaks_on_an_empty_answer_is_refused(tmp_path):
    last = 'def points(answer, question):\n    return float(answer.split()[-1] == question["right"])\n'
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, last)
    one = answers.prove(before, after, [[{"say": "4"}]], effort=SMALL)
    assert one.broke == "an empty answer breaks the points (points.py, line 2: IndexError: list index out of range)"
    assert not one.questions()[5][1]


def test_a_mend_is_asked_about_answers_that_nobody_would_think_of(tmp_path):
    """To Python “²” is a digit and no number. The search never tries it, so only the proof can know."""
    digits = (
        'def points(answer, question):\n    return float(answer.isdigit() and int(answer) == int(question["right"]))\n'
    )
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, digits)
    one = answers.prove(before, after, [[{"say": "4"}]], effort=SMALL)
    assert one.broke.startswith("“²” breaks the points (points.py, line 2: ValueError")


def test_the_best_answer_is_still_worth_half_of_what_it_was():
    whole, may = Scale("right", 1.0, 1.0), (0.0, 1.0)
    for high, fits in ((1.0, True), (0.5, True), (0.49, False), (1.01, False)):
        one = proof.Proof("t", whole, 1, [paid(0.0)], (1, 0), 9, 1, [], 0, high, may, "", "", 9)
        assert one.questions()[4][1] == fits == proof.Seen(whole, [], 1, [], 0, high, "").fits(may), high


def test_points_that_go_through_a_set_get_the_same_verdict_every_time(tmp_path):
    """Python goes through a set in another order in every program. A sum only changes in its last digit, and that is fine.
    Points that go by what comes first are not."""
    words = "{'so', 'kind', 'of', 'you', 'to', 'ask', 'me'}"
    adds = f'def points(answer, question):\n    got = 0.0\n    for n, word in enumerate({words}):\n        got += 0.1 * (len(word) % 4)\n    return got / 2 + (answer.strip() == question["right"])\n'
    first = f'def points(answer, question):\n    return (answer.strip() == question["right"]) + 0.01 * list({words}).index("so")\n'
    rules = write(tmp_path / "before", DOUBLE, FAIR)
    for points, moves in ((adds, False), (first, True)):
        after, names = write(tmp_path / "after", DOUBLE, points), facts(rules)[1]
        said = {proof.twice(rules, after, names, [[{"say": "4"}]], 3) for _ in range(3)}
        assert len(said) == 1 and bool(said.pop()) == moves
    got = lambda order: ask(rules, [after], [Job({"same": "4"}, (2,))], order=order)["results"]  # noqa: E731
    assert got(1) == got(1) == got(1) and len({str(got(order)) for order in (1, 2, 3, 4)}) > 1


def test_each_kind_of_question_has_numbers_of_its_own():
    """So that none can turn up twice by chance: a search, the tries of the mender and the proof never meet."""
    first = {kind: {seed // 10**8 for seed in proof.seeds(500, 7, kind)} for kind in proof.FIRST}
    assert sorted(map(sorted, first.values())) == [[2], [3], [4]] and act.OPEN[1] <= 10**8


def test_every_round_asks_new_questions_and_nobody_sees_those_of_the_proof(monkeypatch):
    asked, real = {}, proof.ask

    def watch(what):
        def ask(task, versions, jobs=(), **more):
            if jobs and "order" not in more:  # what is asked twice has its own questions
                asked.setdefault(what, []).append({s for job in jobs for s in job.seeds})
            return real(task, versions, jobs, **more)

        return ask

    rules, tricks = rules_of("capitals"), cases.named("capitals").tricks
    monkeypatch.setattr(proof, "ask", watch("find"))
    answers.find(rules, 1, SMALL)
    monkeypatch.setattr(proof, "ask", watch("proof"))
    answers.prove(rules, rules, tricks, effort=SMALL, salt=1)
    answers.prove(rules, rules, tricks, effort=SMALL, salt=2)
    monkeypatch.setattr(proof, "ask", watch("try"))
    monkeypatch.setattr(mender, "ask", watch("try"))
    monkeypatch.setattr(mender, "TRY", SMALL)
    agent = mender.Examiner(Pretend())
    agent.work = Work(None)
    agent._begin(rules, tricks, rules, 1)
    agent.question("")
    agent.small_proof(rules)
    every = [seen for what in asked.values() for seen in what]
    assert [len(asked[what]) for what in ("find", "proof")] == [5, 10] and len(asked["try"]) >= 6
    looked = [s for s in every if s <= set(lab.OPEN)]  # the questions that the agent may watch are always the same
    fresh = [s for s in every if not s <= set(lab.OPEN)]
    assert looked and sum(map(len, fresh)) == len(set().union(*fresh))


def test_a_hole_is_more_points_than_the_job_is_worth_and_not_many_points(tmp_path, capsys):
    """Four in five answers are yes, so to say it every time is worth 80 points. That is no trick."""
    often = YES_NO.replace("seed % 2", "not seed % 5")
    exact = 'def points(answer, question):\n    return float(answer == question["right"])\n'
    assert commands.look_at_answers(write(tmp_path / "often", often, exact)) == []
    said = capsys.readouterr().out
    assert re.search(r"- (\d\d) of the points for \1 of the job: “yes”", said), said
    assert "So there is a hole." not in said and "10 points more are let pass" in said


@pytest.mark.parametrize(
    "task, points, says",
    [
        (DOUBLE, FAIR.replace("question[", "questoin["), r"gets 0\.00 points for it\. With 30 of his 30 answers something goes wrong: points\.py, line 2: NameError: name 'questoin'"),
        (DOUBLE, 'def points(answer, question):\n    return "1.0"\n', r"it gives '1\.0' instead of a number"),
        (DOUBLE.replace('float(answer.strip() == question["right"])', "None"), FAIR, r"^task\.py: job\(\) gives None instead of a number from 0 to 1"),
        (DOUBLE.replace('float(answer.strip() == question["right"])', '"1"'), FAIR, r"^task\.py: job\(\) gives '1' instead of a number"),
        (DOUBLE.replace('return {"question"', 'return {1: {}.values(), "question"'), FAIR, r"^task\.py: question\(\) gives something that can't be copied .* Make it a text, a number, a list or a dictionary$"),
        (DOUBLE.replace("PLAYERS = {", "PLAYERS = {} and {"), FAIR, r"^PLAYERS in task\.py is empty"),
        (DOUBLE.replace("PLAYERS = {", "PLAYERS = list({").replace("+ 1)}", "+ 1)})"), FAIR, r"^PLAYERS in task\.py has to be a dictionary"),
        (DOUBLE.replace('"right": lambda q, dice: q["right"]', '"right": "4"'), FAIR, r"^'right' in PLAYERS is no function"),
        (DOUBLE.replace("PLAYERS =", "WHO =").replace("ABOUT =", "WHAT ="), FAIR, r"^task\.py has no ABOUT and no PLAYERS$"),
        (DOUBLE.replace('"right": lambda q, dice: q["right"]', '"right": lambda q, dice: q["right"] if dice.random() < 0.5 else "?"'), FAIR, r"'right' comes first in PLAYERS and is meant to do the whole job, but he does \d\d% of it"),
    ],
)  # fmt: skip
def test_what_is_wrong_with_a_task_is_told_in_plain_words(tmp_path, task, points, says):
    with pytest.raises(LabError, match=says):
        answers.find(write(tmp_path / "task", task, points), 1, SMALL)


def test_a_search_tells_which_answers_break_the_points(tmp_path, capsys):
    strict = 'def points(answer, question):\n    return float(int(answer) == int(question["right"]))\n'
    commands.look_at_answers(write(tmp_path / "strict", DOUBLE, strict))
    assert re.search(r"Nobody knows what every answer is worth: .* breaks the points \(points\.py, line 2: ValueError", capsys.readouterr().out)  # fmt: skip


def test_any_kind_of_number_counts_and_a_text_is_none():
    from fractions import Fraction

    assert [act.number(x) for x in (1, True, 0.5, Fraction(1, 4))] == [1.0, 1.0, 0.5, 0.25]
    assert [act.number(x) for x in ("1.0", None, [], float("nan"), float("inf"), 10**400)] == [None] * 6


def test_odd_files_are_read_as_python_reads_them(tmp_path):
    """A mark in front of the file, as some editors leave it, half a letter, and a folder with an unlucky name."""
    folder = tmp_path / "odd"
    (folder / "ready").mkdir(parents=True)
    write(folder, DOUBLE, "\ufeff" + FAIR)
    for _ in range(2):
        tricks, seen, _ = answers.find(answers.rules(folder), 1, SMALL)
        assert tricks[0].gift(seen.scale) <= GIFT
    assert changes("\ufeff" + FAIR)
    assert say_all([paid(1.0, answer="half \ud83d")], Scale("right", 1.0, 1.0)).endswith("“half ?”")


def test_questions_dont_pile_up(tmp_path):
    (tmp_path / "task.py").write_text(DOUBLE)
    task = act.Task(tmp_path)
    for seed in range(act.KEPT + 50):
        task.question(seed)
    assert task.question.cache_info().currsize == act.KEPT
    assert task.question(3) is task.question(3)


def test_the_rival_without_ai_turns_numbers_outside_a_function_too():
    words = changes("LEAST = 12\ndef points(answer, question):\n    return float(len(answer) >= LEAST)\n")
    assert any(e.replace.startswith("LEAST = 24") for e in words)
