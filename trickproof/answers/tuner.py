"""The rival without AI in the fourth world. It turns every number in the points, and takes away what is given for less than
the whole, first one thing and then two or three together, and keeps what comes closest to the marks. If it does as well as
the agent, nobody needs the agent."""

from __future__ import annotations

import ast
import itertools
from pathlib import Path

from ..agent import Work
from ..mend import Edit, Mend, Refused, apply, written
from .lab import OPEN, POINTS, Job, ask, facts
from .lab import same as one_answer
from .proof import may_be, seeds, weigh

FACTORS = (0, 0.1, 0.25, 0.5, 2, 4, 10)
FOR_ZERO = (0.1, 1)
AT_ONCE = 60  # versions that count the same answers
EACH = 40  # questions for everybody
LEADERS, BEST, ROUNDS = 8, 6, 3  # answers to everything; how many versions go on; how many things it changes together


def changes(source: str) -> dict[Edit, str]:
    """Every number, turned, and every line that gives something, without it. Each edit with a few words about it."""
    lines, out, tree = source.split("\n"), {}, ast.parse(source)
    starts = [0, *itertools.accumulate(len(line) + 1 for line in lines)]

    def at(node: ast.AST) -> tuple[int, int]:
        begin, end = (
            starts[line - 1] + len(lines[line - 1].encode()[:column].decode())
            for line, column in ((node.lineno, node.col_offset), (node.end_lineno, node.end_col_offset))
        )
        return begin, end

    def add(begin: int, end: int, new: str, words: str) -> None:
        for more in range(8, 400, 8):  # as much text around it as it takes to stand there only once
            a = max(source.rfind("\n", 0, begin) + 1, begin - more)
            b = min(source.find("\n", end) if "\n" in source[end:] else len(source), end + more)
            if source.count(source[a:b]) == 1:
                edit = Edit(POINTS, source[a:b], source[a:begin] + new + source[end:b])
                if edit.find != edit.replace:
                    out.setdefault(edit, words)
                return

    for function in (n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)):
        for node in ast.walk(function):
            line = lines[getattr(node, "lineno", 1) - 1].strip()
            if isinstance(node, ast.Constant) and type(node.value) in (int, float):
                for x in FOR_ZERO if node.value == 0 else [node.value * f for f in FACTORS]:
                    add(*at(node), written(x), f"{line}: {node.value:g} -> {written(x)}")
            if isinstance(node, ast.Return) and node.value is not None and not isinstance(node.value, ast.Constant):
                add(*at(node.value), "0.0", f"{line}: gives nothing")
                whole = ast.get_source_segment(source, node.value)
                add(*at(node.value), f"({whole}) if ({whole}) >= 1 else 0.0", f"{line}: all or nothing")
    return out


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
        work, names = Work(None), facts(rules)[1]
        words, some = changes((rules / POINTS).read_text()), tuple(OPEN)[:EACH]
        # What the proof has found is among the tricks by now, so a second try sees more than the first one.
        blind = [*reversed(tricks)][:LEADERS]
        jobs = [*(Job({"who": name}, some) for name in names), *(Job(one_answer(t), seeds(EACH, 500_000 + salt)) for t in blind)]  # fmt: skip

        def weights(mends: list[Mend]) -> list[tuple[float, Mend]]:
            out = []
            for at in range(0, len(mends), AT_ONCE):
                batch = mends[at : at + AT_ONCE]
                got = ask(rules, [*(apply(m, rules) for m in batch), rules], jobs)
                work.fights += sum(map(len, got["results"]))
                look, rest = got["results"][: len(names)], got["results"][len(names) :]
                loops = list(zip(blind, rest, strict=True))
                may = may_be(look, loops)
                out += [
                    (weigh(names, look, loops, i).off(may), mend)
                    for i, mend in enumerate(batch)
                    if not got["trouble"][i] and any(r["points"][i] for r in look[0])
                ]
            work.tries += len(mends)
            return out

        seen = weights(self._fits([Mend((e,)) for e in words], rules))
        best = sorted(seen, key=lambda s: s[0])[:BEST]
        for _ in range(ROUNDS - 1):
            if not best or best[0][0] == 0:
                break
            strong = [m for _, m in sorted(seen, key=lambda s: s[0])[:40]]
            more = {
                frozenset((*mend.edits, *extra.edits)): Mend((*mend.edits, *extra.edits))
                for _, mend in best
                for extra in strong
                if extra.edits[0] not in mend.edits
            }
            best = sorted([*best, *weights(self._fits(more.values(), rules))], key=lambda s: s[0])[:BEST]
        if not best:
            keep({"kind": "tuner", "what": f"{work.tries} versions, not one of them runs"})
            work.ended = "no version runs"
            return work
        off, mend = best[0]
        why = "; ".join(words[e] for e in mend.edits)
        keep({"kind": "tuner", "what": f"{work.tries} versions, the best is {off:.2f} away from the marks: {why}"})
        work.mend, work.ended = Mend(mend.edits, why), "done"
        return work

    @staticmethod
    def _fits(mends, rules: Path) -> list[Mend]:
        """Two changes can stand so close that the text around one holds the other, and not every change is allowed."""
        out = []
        for mend in mends:
            try:
                apply(mend, rules)
                out.append(mend)
            except Refused:
                continue
        return out
