"""Searches every task in examples/ and writes down what it finds: exam/answers/found.json, for the exam on them.

uv run python tools/examples.py
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from trickproof import answers
from trickproof.answers.lab import facts
from trickproof.answers.proof import GIFT


def main() -> None:
    out = {}
    for folder in sorted(p for p in answers.EXAMPLES.iterdir() if (p / "task.py").exists()):
        rules = answers.rules(folder)
        tricks, seen, used = answers.find(rules, 1)
        holes = [t for t in tricks if t.gift(seen.scale) > GIFT][:3]
        out[folder.name] = {"about": facts(rules)[0], "tricks": [t.steps for t in holes]}
        best = tricks[0]
        print(f"{folder.name}: {best.paid(seen.scale):.0%} for {best.done(seen.scale):.0%}, {used} questions")
    answers.FOUND.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
