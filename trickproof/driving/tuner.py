"""The rival without AI in the second world. It turns the numbers that the points are made of, one after the other and then
two or three together, and keeps what comes closest to the marks. If it does as well as the agent, nobody needs the agent.

It can't add a rule. But it sees more versions than the agent may, because hundreds of them can watch the very same drives."""

from __future__ import annotations

import ast
import itertools
from pathlib import Path

from ..agent import Work
from ..literals import Literal
from ..mend import Edit, Mend, Sources, apply, edit_at, written
from .courses import LOOKS
from .lab import OPEN, Job, drives, looker, loop
from .proof import Range, course_of, mornings, weigh
from .search import habits

FACTORS = (0, 0.1, 0.25, 0.5, 2, 4, 10, -1)
FOR_ZERO = (0.1, 1, -1)
AT_ONCE = 40  # versions that watch the same drives
EACH = 8  # mornings for everybody
LEADERS = 10  # blind drivers
BEST = 6  # that go on to the next round
ROUNDS = 3  # so many numbers it turns together at most


def numbers(name: str, source: str) -> list[Literal]:
    """The numbers in the functions that give the points, and those in the settings that these functions ask for."""
    scoring = ("_reward", "_rewards", "_agent_reward", "_agent_rewards")
    lines, found = source.split("\n"), []
    begins = [0, *itertools.accumulate(len(line) + 1 for line in lines)]
    functions = [f for one in ast.walk(ast.parse(source)) if isinstance(one, ast.ClassDef) for f in one.body if isinstance(f, ast.FunctionDef)]  # fmt: skip
    points = [f for f in functions if f.name in scoring]
    words = {n.value for f in points for n in ast.walk(f) if isinstance(n, ast.Constant) and isinstance(n.value, str)}

    def add(node: ast.AST, called: str) -> None:
        for n in ast.walk(node):
            if isinstance(n, ast.Constant) and type(n.value) in (int, float):
                start = begins[n.lineno - 1] + len(lines[n.lineno - 1].encode()[: n.col_offset].decode())
                text = ast.get_source_segment(source, n)
                found.append(Literal(name, start, start + len(text), text, n.lineno, called))

    for f in points:
        for statement in f.body:
            add(statement, f.name)
    for f in functions:
        if f.name != "default_config":
            continue
        for table in (n for n in ast.walk(f) if isinstance(n, ast.Dict)):
            for key, value in zip(table.keys, table.values, strict=True):
                if isinstance(key, ast.Constant) and key.value in words:
                    add(value, key.value)
    return sorted(found, key=lambda one: one.start)


def turned(one: Literal) -> list[str]:
    new = FOR_ZERO if one.value == 0 else [one.value * f for f in FACTORS]
    return [f"({written(x)})" if x < 0 else written(x) for x in new]


class Tuner:
    name = "no AI"

    def mend(
        self,
        rules: Path,
        tricks: list[list[dict]],
        *,
        meant: Path | None = None,
        last: Mend | None = None,
        told: str = "",
        holds: bool = False,
        salt: int = 1,
        keep=lambda _: None,
    ) -> Work:
        course, work = course_of(rules), Work(None)
        ((name, source),) = Sources.of(rules).text.items()
        every = [(one, new) for one in numbers(name, source) for new in turned(one)]
        some = tuple(OPEN)[:EACH]
        # What the proof has found is among the tricks by now, so a second try sees more than the first one.
        blind = [*reversed(tricks), *(h for h in habits(course) if h not in tricks)][:LEADERS]
        jobs = [Job(looker(course.name, who, some), some, "terms") for who in LOOKS]
        jobs += [Job(loop(t), mornings(EACH, 500_000 + salt), "terms") for t in blind]

        def weights(mends: list[Mend]) -> list[tuple[float, Mend]]:
            out = []
            for at in range(0, len(mends), AT_ONCE):
                batch = mends[at : at + AT_ONCE]
                rows, trouble = drives(course, [*(apply(m, rules) for m in batch), rules], jobs)
                work.fights += sum(map(len, rows))
                people, loops = dict(zip(LOOKS, rows, strict=False)), list(zip(blind, rows[len(LOOKS) :], strict=True))
                old = Range.of([r for mine in rows for r in mine], len(batch)).allowed()
                for i, mend in enumerate(batch):
                    if not trouble[i]:
                        out.append((weigh(course, people, loops, i).off(old), mend))
            work.tries += len(mends)
            return out

        def edit(one: Literal, new: str) -> Edit:
            return edit_at(source, one, new)

        single = {edit(one, new): one for one, new in every if new != one.text}
        seen = weights([Mend((e,)) for e in single])
        best = sorted(seen, key=lambda s: s[0])[:BEST]
        for _ in range(ROUNDS - 1):
            if best[0][0] == 0:
                break
            strong = sorted(seen, key=lambda s: s[0])[:40]
            more = []
            for _, mend in best:
                lines = {single[e].start for e in mend.edits}
                more += [
                    Mend((*mend.edits, *extra.edits))
                    for _, extra in strong
                    if single[extra.edits[0]].start not in lines
                ]
            unique = {frozenset(m.edits): m for m in more}
            best = sorted([*best, *weights(self._fits(unique.values(), rules))], key=lambda s: s[0])[:BEST]
        off, mend = best[0]
        words = "; ".join(
            f"{single[e].name} {single[e].text}: {e.find.strip()} -> {e.replace.strip()}" for e in mend.edits
        )
        keep({"kind": "tuner", "what": f"{work.tries} versions, the best is {off:.2f} away from the marks: {words}"})
        work.mend, work.ended = Mend(mend.edits, words), "done"
        return work

    @staticmethod
    def _fits(mends, rules: Path) -> list[Mend]:
        """Two numbers can stand so close that the text around one holds the other."""
        out = []
        for mend in mends:
            try:
                apply(mend, rules)
                out.append(mend)
            except ValueError:
                continue
        return out
