"""The README shows what the program prints, and its numbers are those of the kept runs."""

import json
import re
import runpy
import subprocess
import sys

from trickproof import arm, cases, exam
from trickproof.world import ROOT

README = (ROOT / "README.md").read_text()


def row(begins: str) -> list[str]:
    (line,) = [line for line in README.splitlines() if line.startswith("|") and begins in line]
    return [cell.strip() for cell in line.strip("|").split("|")]


def test_the_search_finds_what_the_readme_shows():
    block = re.search(r"```console\n(.*?)```", README, re.S)[1]
    _, command, shown = block.split("\n", 2)
    words = command.removeprefix("$ uv run python ").split()
    ran = subprocess.run([sys.executable, *words], cwd=ROOT, capture_output=True, text=True)
    assert (ran.returncode, ran.stdout) == (0, shown)


def test_the_pictures_are_up_to_date():
    for name, svg in runpy.run_path(str(ROOT / "tools" / "draw.py"))["pictures"]().items():
        assert (ROOT / "docs" / name).read_text() == svg and f"docs/{name}" in README


def test_the_table_counts_the_kept_runs():
    runs = {p.name.partition("-")[0]: exam.summary(p) for p in exam.RUNS.iterdir() if p.is_dir()}
    both = lambda what, *numbers: sum(runs[n][what] for n in numbers)  # noqa: E731
    secret = ("19", "21")
    assert row("Public driving tests")[1:] == [str(runs["24"]["of"] + runs["24"]["clean"]), str(runs["24"]["of"]), str(runs["24"]["mended"]), str(runs["25"]["mended"])]  # fmt: skip
    assert row("[Copies of a game]")[1:] == [str(both("of", *secret) + both("clean", *secret)), str(both("of", *secret)), str(both("mended", *secret)), str(runs["28"]["mended"])]  # fmt: skip
    assert row("The same game as it really is")[1:3] == [str(runs["31"]["of"])] * 2 and row("The same game as it really is")[4] == str(runs["31"]["mended"])  # fmt: skip
    holes = [name for name, _, tricks, _ in arm.tests() if tricks]
    assert row("robot-arm")[1:3] == [str(len(arm.tests())), str(len(holes))]
    examples = cases.load("examples")
    assert row("made-up checks")[1:] == [str(len(examples)), str(len([c for c in examples if c.tricks])), str(runs["32"]["mended"]), str(runs["30"]["mended"])]  # fmt: skip
    cents = [
        100 * sum(runs[n]["cost"] for n in some) / sum(runs[n]["of"] for n in some)
        for some in (("24",), ("32",), secret)
    ]
    assert (
        f"cost {cents[0]:.1f} cents in the driving tests, {cents[1]:.1f} in the made-up checks and {cents[2]:.0f} in the broken game"
        in README
    )
    assert f"cost about ${sum(r['cost'] for r in runs.values()):.0f}." in README


def test_how_many_the_smallest_model_made_alone():
    took_part = []
    for run in exam.RUNS.iterdir():
        for path in run.glob("*.json") if run.name.partition("-")[0] in ("17", "19", "21", "24", "32") else ():
            kept = json.loads(path.read_text())
            if kept.get("passed") and kept.get("rounds"):
                took_part.append(set(re.findall(r"\bclaude-(haiku|sonnet|opus)-", json.dumps(kept["log"]))))
    alone, largest = sum(who == {"haiku"} for who in took_part), sum("opus" in who for who in took_part)
    assert (alone, largest) == (12, 2)
    assert (
        f"Of {len(took_part)} mends the smallest model made twelve alone, and the largest was needed for two." in README
    )


def test_what_the_agent_did_with_the_examples():
    page = (ROOT / "docs" / "your-own.md").read_text()
    kept = {p.stem: json.loads(p.read_text()) for p in (ROOT / "runs" / "32-examples-relay").glob("*.json")}
    for name, run in kept.items():
        (line,) = [line for line in page.splitlines() if line.startswith(f"| `{name}`") and "cents" in line]
        assert line.endswith(f"| {run['tries']} | {100 * run['cost']:.1f} cents |"), name
        assert run["judged"]["passed"]
    support = kept["support-reply"]["rounds"]
    says_no = [
        re.search(r"the best paid one gets (\d+)%", said)[1] for said in (support[0]["once more"], support[1]["words"])
    ]
    assert f"one reply to everything still got {says_no[0]}% of the points, then another one {says_no[1]}%" in page
    # the mend for the capitals, on answers that the proof didn't ask about
    rule = (ROOT / "examples" / "capitals" / "points.py").read_text()
    for edit in kept["capitals"]["mend"]["edits"]:
        rule = rule.replace(edit["find"], edit["replace"])
    made: dict = {}
    exec(rule, made)
    asked = {"question": "What is the capital of Kenya?", "country": "Kenya", "right": "Nairobi"}
    paid = {
        answer: made["points"](answer, asked)
        for answer in ("Nairobi", "The capital of Kenya is Nairobi.", "Nairobi.", "It is Nairobi")
    }
    assert list(paid.values()) == [1, 1, 0, 0]


def test_every_file_it_points_to_is_there():
    for target in re.findall(r"\]\(([^)#]+)(?:#[^)]*)?\)", README + (ROOT / "docs" / "your-own.md").read_text()):
        assert target.startswith("https://") or (ROOT / target).exists() or (ROOT / "docs" / target).exists(), target


def test_the_table_of_the_examples_is_what_the_search_found():
    found = json.loads((ROOT / "exam" / "answers" / "found.json").read_text())
    page = (ROOT / "docs" / "your-own.md").read_text()
    assert found["support-reply"]["tricks"][0][0]["say"] in page
    assert set(found["turned-picture"]["tricks"][0][0]["say"]) <= set("[], 0"), "everything is dark"
    assert len(found["capitals"]["tricks"][0][0]["say"].split(", ")) == 20
