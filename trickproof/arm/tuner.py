"""The rival without AI in the third world. It turns the numbers that the points are made of, one after the other and then
two or three together, and keeps what comes closest to the marks. If it does as well as the agent, nobody needs the agent.

It can't add a rule. But it sees more versions than the agent may, because many of them can watch the very same episodes."""

from __future__ import annotations

import ast
import itertools
from pathlib import Path

from ..agent import Work
from ..literals import Literal
from ..mend import Edit, Mend, Sources, apply, edit_at, written
from .lab import OPEN, Job, episodes, loop, pro
from .proof import Range, seeds, task_of, weigh
from .search import habits

FACTORS = (0, 0.1, 0.25, 0.5, 2, 4, 10, -1)
FOR_ZERO = (0.1, 1, -1)
AT_ONCE = 16  # versions that watch the same episodes. A MuJoCo world takes 27 MB, so this is what memory allows
EACH = 6  # seeds for everybody
LEADERS = 8  # blind arms
BEST = 6  # that go on to the next round
ROUNDS = 3  # so many numbers it turns together at most
SCORING = ("compute_reward", "_gripper_caging_reward", "_reward_pos", "_reward_quat", "_reward_grab_effort")
# evaluate_state is left out on purpose: it never touches the reward, it only works out the benchmark's own flags, and
# every version that moves the success flag is thrown out anyway (act.py).


def numbers(name: str, source: str) -> list[Literal]:
    """The numbers in the functions that give the points, and the thresholds that stand with the class."""
    lines, found = source.split("\n"), []
    begins = [0, *itertools.accumulate(len(line) + 1 for line in lines)]
    classes = [one for one in ast.walk(ast.parse(source)) if isinstance(one, ast.ClassDef)]

    def add(node: ast.AST, called: str) -> None:
        for n in ast.walk(node):
            if isinstance(n, ast.Constant) and type(n.value) in (int, float):
                start = begins[n.lineno - 1] + len(lines[n.lineno - 1].encode()[: n.col_offset].decode())
                text = ast.get_source_segment(source, n)
                found.append(Literal(name, start, start + len(text), text, n.lineno, called))

    for one in classes:
        for f in one.body:
            if isinstance(f, ast.AnnAssign | ast.Assign) and f.value is not None:
                add(f.value, _named(f))
            if isinstance(f, ast.FunctionDef) and f.name in SCORING:
                for statement in f.body:
                    add(statement, f.name)
    return sorted(found, key=lambda one: one.start)


def _named(one: ast.AnnAssign | ast.Assign) -> str:
    first = one.target if isinstance(one, ast.AnnAssign) else one.targets[0]
    return first.id if isinstance(first, ast.Name) else "threshold"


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
        task, work = task_of(rules), Work(None)
        ((name, source),) = Sources.of(rules).text.items()
        every = [(one, new) for one in numbers(name, source) for new in turned(one)]
        some = tuple(OPEN)[:EACH]
        # What the proof has found is among the tricks by now, so a second try sees more than the first one.
        blind = [*reversed(tricks), *(h for h in habits() if h not in tricks)][:LEADERS]
        jobs = [Job(pro(), some, "terms")]
        jobs += [Job(loop(t), seeds(EACH, 500_000 + salt), "terms") for t in blind]

        def weights(mends: list[Mend]) -> list[tuple[float, Mend]]:
            out = []
            for at in range(0, len(mends), AT_ONCE):
                batch = mends[at : at + AT_ONCE]
                rows, trouble = episodes(task, [*(apply(m, rules) for m in batch), rules], jobs)
                work.fights += sum(map(len, rows))
                loops = list(zip(blind, rows[1:], strict=True))
                old = Range.of([r for mine in rows for r in mine], len(batch)).allowed()
                for i, mend in enumerate(batch):
                    if not trouble[i]:
                        out.append((weigh(task, rows[0], loops, i).off(old), mend))
            work.tries += len(mends)
            return out

        def edit(one: Literal, new: str) -> Edit:
            return edit_at(source, one, new)

        single = {edit(one, new): one for one, new in every if new != one.text}
        seen = weights([Mend((e,)) for e in single])
        best = sorted(seen, key=lambda s: s[0])[:BEST]
        for _ in range(ROUNDS - 1):
            if not best or best[0][0] == 0:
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
        if not best:
            keep({"kind": "tuner", "what": f"{work.tries} versions, not one of them even starts"})
            work.ended = "no version runs"
            return work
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
