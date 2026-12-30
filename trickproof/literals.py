"""Finds the numbers in a file of rules: where each one stands, and what it is called, without running anything."""

from __future__ import annotations

import re
from dataclasses import dataclass

NUMBER = re.compile(r"(?<![\w$.])(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?![\w$])")


@dataclass(frozen=True)
class Literal:
    file: str
    start: int
    end: int
    text: str
    line: int
    name: str

    @property
    def value(self) -> float:
        return float(self.text)


def blank(source: str, kind: str = ".js") -> str:
    """The source with every comment and string turned into spaces, so that positions stay the same."""
    out, i, n, python = list(source), 0, len(source), kind == ".py"

    def wipe(a: int, b: int) -> None:
        for k in range(a, min(b, n)):
            if out[k] != "\n":
                out[k] = " "

    while i < n:
        two, one = source[i : i + 2], source[i]
        if one == "#" if python else two == "//":
            end = source.find("\n", i)
            end = n if end < 0 else end
            wipe(i, end)
            i = end
        elif not python and two == "/*":
            end = source.find("*/", i + 2)
            end = n if end < 0 else end + 2
            wipe(i, end)
            i = end
        elif python and source[i : i + 3] in ('"""', "'''"):
            end = source.find(source[i : i + 3], i + 3)
            end = n if end < 0 else end + 3
            wipe(i, end)
            i = end
        elif one in ("'\"" if python else "'\"`"):
            k = i + 1
            while k < n and source[k] != one:
                k += 2 if source[k] == "\\" else 1
            wipe(i, k + 1)
            i = k + 1
        else:
            i += 1
    return "".join(out)


def name_at(clean: str, start: int) -> str:
    """The nearest names in front of a number: `heavy.cost`, or just the word before it."""
    line = clean[clean.rfind("\n", 0, start) + 1 : start]
    depth, names, k = 0, [], len(line)
    key = re.search(r"([A-Za-z_$][\w$]*)\s*[:=]\s*[-\[\s(]*(?:[^,{}]*)$", line)
    if key:
        names.append(key.group(1))
        k = key.start()
    for i in range(k - 1, -1, -1):
        if line[i] in "}])":
            depth += 1
        elif line[i] in "{[(":
            if depth:
                depth -= 1
            else:
                outer = re.search(r"([A-Za-z_$][\w$]*)\s*[:=]\s*(?:stroke\()?$", line[:i])
                if outer:
                    names.append(outer.group(1))
    return ".".join(reversed(names[:3])) or "?"


def literals(file: str, source: str) -> list[Literal]:
    clean = blank(source)
    found = []
    for m in NUMBER.finditer(clean):
        found.append(
            Literal(file, m.start(), m.end(), m.group(), clean.count("\n", 0, m.start()) + 1, name_at(clean, m.start()))
        )
    return found
