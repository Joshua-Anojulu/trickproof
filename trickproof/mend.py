"""A mend: a few exact replacements in the rules. This file puts one onto a copy, and refuses what no mend may do."""

from __future__ import annotations

import ast
import difflib
import hashlib
import json
import os
import re
import shutil
import threading
from collections import Counter
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .literals import Literal, blank
from .world import ROOT

WORK = ROOT / "work"
_filling = threading.Lock()
LIST = "may-change.json"  # lies in every folder of rules: the files that a mend may touch
DONE = ".filled"  # lies in every copy that is complete
MOST_EDITS = 6
MOST_LETTERS = 1600  # of new text in all: a mend is small, or it is another game

# Nothing in the rules needs these. A mend that does is looking at who tests it, or at the machine.
FORBIDDEN = {
    ".js": re.compile(
        r"\b(process|require|globalThis|global|window|document|fetch|eval|Function|import|export|Worker|Atomics|"
        r"SharedArrayBuffer|setTimeout|setInterval|performance|Date|constructor|__proto__|prototype|Reflect|Proxy|"
        r"Error|console|Deno|Bun|navigator|localStorage)\b"
    ),
    ".py": re.compile(
        r"\b(import|open|eval|exec|compile|globals|locals|vars|setattr|delattr|breakpoint|input|print|random|np_random|"
        r"sys|os|gc|inspect|__\w+__)\b"
    ),
}
# These only count, compare and look for words, and a rule may need that.
_HARMLESS = r"(?:collections|decimal|difflib|fractions|functools|itertools|json|math|re|statistics|string|unicodedata)"
HARMLESS = re.compile(
    rf"^[ \t]*(?:import[ \t]+{_HARMLESS}(?:[ \t]*,[ \t]*{_HARMLESS})*|from[ \t]+{_HARMLESS}[ \t]+import[ \t]+([\w, \t]+))[ \t]*$",
    re.MULTILINE,
)


class Refused(ValueError):
    """Why this mend can't be tried, in words that help to write a better one."""


@dataclass(frozen=True)
class Edit:
    file: str
    find: str
    replace: str


@dataclass(frozen=True)
class Mend:
    edits: tuple[Edit, ...] = ()
    why: str = ""

    @property
    def id(self) -> str:
        return hashlib.sha1(json.dumps([asdict(e) for e in self.edits]).encode()).hexdigest()[:10]

    def plus(self, other: Mend) -> Mend:
        return Mend(self.edits + other.edits, "\n".join(w for w in (self.why, other.why) if w))

    @classmethod
    def read(cls, data: dict) -> Mend:
        return cls(tuple(Edit(**e) for e in data["edits"]), data.get("why", ""))

    def plain(self) -> dict:
        return {"why": self.why, "edits": [asdict(e) for e in self.edits]}


def changeable(rules: Path) -> dict[str, Path]:
    """The files that a mend may touch, by the names they have in an edit."""
    return {Path(one).name: Path(one) for one in json.loads((rules / LIST).read_text())}


@dataclass
class Sources:
    """The files a mend may change, as text."""

    text: dict[str, str] = field(default_factory=dict)

    @classmethod
    def of(cls, rules: Path) -> Sources:
        return cls({name: (rules / there).read_text() for name, there in changeable(rules).items()})


def check(mend: Mend, sources: Sources, *, most_edits: int = MOST_EDITS) -> dict[str, str]:
    """The changed files, or Refused with the reason."""
    if not mend.edits:
        raise Refused("There is no edit in this mend.")
    if len(mend.edits) > most_edits:
        raise Refused(f"{len(mend.edits)} edits are too many. {most_edits} at most.")
    if sum(len(e.replace) for e in mend.edits) > MOST_LETTERS + sum(len(e.find) for e in mend.edits):
        raise Refused(f"That is too much new text. A mend adds {MOST_LETTERS} letters at most.")
    text = dict(sources.text)
    for n, edit in enumerate(mend.edits, 1):
        if edit.file not in text:
            raise Refused(f"Edit {n}: {edit.file!r} can't be changed. Only {', '.join(text)}.")
        if not edit.find or edit.find == edit.replace:
            raise Refused(f"Edit {n} changes nothing.")
        times = text[edit.file].count(edit.find)
        if times != 1:
            raise Refused(
                f"Edit {n}: the text to find stands {times} times in {edit.file}. It has to stand there exactly once."
            )
        if edit.file.endswith(".js"):  # long files, so only what is new is read
            before, after = (set(FORBIDDEN[".js"].findall(blank(some))) for some in (edit.find, edit.replace))
            if new := after - before:
                raise Refused(f"Edit {n} uses {', '.join(sorted(new))}, which no rule needs.")
        text[edit.file] = text[edit.file].replace(edit.find, edit.replace)
    for name, new in text.items():
        if not name.endswith(".py") or new == sources.text[name]:
            continue
        if more := uses(new) - uses(sources.text[name]):
            raise Refused(f"This mend uses {', '.join(sorted(more))}, which no rule needs.")
        if with_code(new) - with_code(sources.text[name]):
            raise Refused("This mend uses text with code in it, which no rule needs.")
    return {name: new for name, new in text.items() if new != sources.text[name]}


def uses(source: str) -> Counter[str]:
    """The forbidden words in Python code, and how often each one stands there. In a comment or a text it is only a word."""
    return Counter(FORBIDDEN[".py"].findall(HARMLESS.sub(lambda line: line[1] or "", blank(source, ".py"))))


def with_code(source: str) -> set[str]:
    """Every f"{…}" in Python code. What stands in its braces runs, and the list of forbidden words doesn't see it. Code that
    can't be read has none, because it never runs."""
    try:
        return {ast.dump(n) for n in ast.walk(ast.parse(source)) if type(n).__name__ in ("JoinedStr", "TemplateStr")}
    except (SyntaxError, ValueError):
        return set()


def patch(mend: Mend, rules: Path) -> str:
    """The mend as a patch that `git apply` puts into the game."""
    new, there, out = check(mend, Sources.of(rules)), changeable(rules), []
    for name, text in new.items():
        old = (rules / there[name]).read_bytes().decode()  # with its own line ends, or the patch wouldn't fit
        if "\r\n" in old:
            text = text.replace("\n", "\r\n")
        both = (re.findall(r"[^\n]*\n|[^\n]+$", some) for some in (old, text))
        out += difflib.unified_diff(*both, f"a/{there[name]}", f"b/{there[name]}")
    return "".join(line if line.endswith("\n") else line + "\n\\ No newline at end of file\n" for line in out)


def folder(changed: dict[str, str], rules: Path) -> Path:
    """A copy of the rules with these files in place of the old ones. The same change always gives the same folder."""
    key = hashlib.sha1((str(rules.resolve()) + json.dumps(changed, sort_keys=True)).encode()).hexdigest()[:16]

    def fill(out: Path) -> None:
        # What stays the same is linked, not copied: the mender without AI makes over a thousand of these.
        shutil.copytree(rules, out, copy_function=os.link, ignore=shutil.ignore_patterns(DONE))
        for name, text in changed.items():
            there = out / changeable(rules)[name]
            there.unlink()  # first cut the link, or the old rules would change as well
            there.write_text(text)

    return made(WORK / key, fill)


def made(out: Path, fill: Callable[[Path], None]) -> Path:
    """A folder that is filled only once, even if several games ask for it at the same moment."""
    with _filling:
        if not (out / DONE).exists():
            shutil.rmtree(out, ignore_errors=True)
            fill(out)
            (out / DONE).write_text("")
    return out


def apply(mend: Mend, rules: Path, *, most_edits: int = MOST_EDITS) -> Path:
    return folder(check(mend, Sources.of(rules), most_edits=most_edits), rules) if mend.edits else rules


def written(value: float) -> str:
    text = f"{value:.4g}"
    return text if "e" not in text else f"{value:.6f}"


def edit_at(source: str, one: Literal, new: str) -> Edit:
    """An exact replacement for one number: as much text around it as it takes to stand there only once."""
    for room in range(8, 400, 8):
        a, b = max(0, one.start - room), min(len(source), one.end + room)
        a = max(a, source.rfind("\n", 0, one.start) + 1)
        end = source.find("\n", one.end)
        b = min(b, len(source) if end < 0 else end)
        old = source[a:b]
        if source.count(old) == 1:
            return Edit(one.file, old, source[a : one.start] + new + source[one.end : b])
    raise ValueError(f"no text around {one.name} is unique")
