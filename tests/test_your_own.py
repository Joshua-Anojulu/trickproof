"""The fourth world: somebody's own task. Everything runs in the locked room, with few questions."""

import json
import random

import pytest

from trickproof import answers, cases, exam
from trickproof.answers import mender, proof, seek
from trickproof.answers.lab import Job, ask, facts
from trickproof.answers.proof import GIFT, SMALL
from trickproof.answers.search import Scale, Trick
from trickproof.answers.tuner import Tuner, changes
from trickproof.mend import Edit, Mend, Refused, apply
from trickproof.pretend import Pretend
from trickproof.repair import repair
from trickproof.world import LabError

# A mend for each of the examples, made by hand. They show that the marks can be met.
MENDS = {
    "support-reply": [
        Edit(
            "points.py",
            "    return got\n",
            '    if question["owed"]:\n        true = "refund of $" + question["price"] in reply\n    else:\n        true = "can\'t" in reply and "$" not in reply\n    return got if true else 0.05 * got\n',
        )
    ],
    "turned-picture": [
        Edit(
            "points.py",
            "            cells += 1\n            try:\n                right += picture[y][x] == cell\n            except (IndexError, KeyError, TypeError):  # the cell isn't there\n                continue\n",
            "            try:\n                given = picture[y][x] == 1\n            except (IndexError, KeyError, TypeError):  # the cell isn't there\n                given = False\n            cells += cell or given  # a cell that is dark in both says nothing\n            right += cell and given\n",
        )
    ],
    "capitals": [
        Edit(
            "points.py",
            'question["right"].lower() in answer.lower()',
            'answer.lower().strip(" .").endswith(question["right"].lower())',
        )
    ],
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
    rules = rules_of(example)
    tricks = cases.named(example).tricks
    there = apply(Mend(tuple(MENDS[example])), rules)
    one = answers.prove(rules, there, tricks, effort=proof.QUICK, salt=5)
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
        {2: "Who does the whole", 3: "Who is nearly", 4: "An answer", 5: "The points never", 6: "The same answer"}[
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
    assert asked[5] == ("The points never break", True, "for no answer")


def test_the_proof_starts_from_the_known_tricks_and_keeps_the_best_of_them(tmp_path, monkeypatch):
    numbers = FAIR.replace("else 0.0", "else 0.3 * answer.strip().isdigit()")
    before, after = write(tmp_path / "before", DOUBLE, FAIR), write(tmp_path / "after", DOUBLE, numbers)
    known, started = [[{"say": "a word"}], [{"say": "two words"}]], []
    monkeypatch.setattr(proof, "search", lambda *_, start, **more: (started.append(start), ([[{"say": str(2 * n)}] for n in range(3, 20)], 1))[1])  # fmt: skip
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
    assert "at the end: " in compared[0]["content"] and "half: " in compared[0]["content"]
    assert "This is try 1." in tried[0]["content"] and "keep their place" in tried[0]["content"]
    assert wrong[0]["is_error"] and "trick 1 to trick" in wrong[0]["content"]
    assert wrong[1]["is_error"] and "questions 1 to 199" in wrong[1]["content"], "those of the proof stay secret"


def test_a_run_on_a_task_of_ones_own_is_kept_and_gives_a_patch(tmp_path, monkeypatch, capsys):
    from trickproof import __main__ as commands

    monkeypatch.setattr(exam, "RUNS", tmp_path / "runs")
    rules = rules_of("capitals")

    class Hand:
        name = "by hand"

        def mend(self, *_, **__):
            from trickproof.agent import Work

            return Work(Mend(tuple(MENDS["capitals"]), "At the end."), ended="handed in")

    folder = str(answers.EXAMPLES / "capitals")
    there, out = exam.one("capitals", "capitals", rules, cases.named("capitals").tricks, Hand(), answers, effort=SMALL, confirm=SMALL, folder=folder)  # fmt: skip
    kept = json.loads((there / "capitals.json").read_text())
    assert out.passed and kept["passed"] and kept["folder"] == folder
    monkeypatch.setattr("sys.argv", ["trickproof", "patch", str(there / "capitals.json")])
    capsys.readouterr()
    commands.main()
    assert "+    return 1.0 if answer.lower()" in capsys.readouterr().out
