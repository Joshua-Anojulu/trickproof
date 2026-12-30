"""Fights once what every proof asks about the rules that mends are held against, and puts it into exam/kept.

    uv run python tools/keep.py

Without it every run would fight these again. Run it after a change to the rules, the reference or the lab.
"""

import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from trickproof import cases
from trickproof.game import kept
from trickproof.game.lab import PLACES, WORLD, Job, style
from trickproof.game.odds import HONEST, ONE_WAY
from trickproof.game.proof import JUDGE, SCREEN, fresh, sample
from trickproof.game.search import HARD


def main() -> None:
    there = kept.HERE[0]
    shutil.rmtree(there, ignore_errors=True)
    for rules in (cases.base(), WORLD):
        for n, salt in ((8, 4), (SCREEN.honest, 2), (JUDGE.honest, 2), (4, 6)):
            kept.fights(
                rules, [Job(style(p), at, fresh("honest", n, salt)) for p in HONEST for at in PLACES], there=there
            )
        for n, salt in ((6, 5), (SCREEN.one_way, 1), (JUDGE.one_way, 1), (3, 7)):
            kept.fights(
                rules, [Job(style(p), at, fresh("honest", n, salt)) for p in ONE_WAY for at in HARD], there=there
            )
        for tries in (16, SCREEN.answers, JUDGE.answers):
            kept.answers(rules, tries, there=there)
        for n in (2, 6):
            kept.fights(rules, sample(n), there=there)
        print(kept.print_of(rules), flush=True)


if __name__ == "__main__":
    main()
