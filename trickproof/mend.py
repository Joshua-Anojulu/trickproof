"""A mend: a few exact replacements in the rules. This file puts one onto a copy, and refuses what no mend may do."""

from __future__ import annotations

import difflib
import hashlib
import json
import os
import re
import shutil
from dataclasses import asdict, dataclass, field
from pathlib import Path

from . import lab
from .lab import ROOT, WORLD
from .literals import blank

WORK = ROOT / "work"
MAY_CHANGE = lab.MAY_CHANGE
MOST_EDITS = 6
MOST_LETTERS = 1600  # of new text in all: a mend is small, or it is another game

# Nothing in the rules needs these. A mend that does is looking at who tests it, or at the machine.
FORBIDDEN = re.compile(
    r"\b(process|require|globalThis|global|window|document|fetch|eval|Function|import|export|Worker|Atomics|"
    r"SharedArrayBuffer|setTimeout|setInterval|performance|Date|constructor|__proto__|prototype|Reflect|Proxy|"
    r"Error|console|Deno|Bun|navigator|localStorage)\b"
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


@dataclass
class Sources:
    """The three files a mend may change, as text."""

    text: dict[str, str] = field(default_factory=dict)

    @classmethod
    def of(cls, rules: Path) -> Sources:
        return cls({name: (rules / "game" / name).read_text() for name in MAY_CHANGE})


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
            raise Refused(f"Edit {n}: {edit.file!r} can't be changed. Only {', '.join(MAY_CHANGE)}.")
        if not edit.find or edit.find == edit.replace:
            raise Refused(f"Edit {n} changes nothing.")
        times = text[edit.file].count(edit.find)
        if times != 1:
            raise Refused(
                f"Edit {n}: the text to find stands {times} times in {edit.file}. It has to stand there exactly once."
            )
        before, after = blank(edit.find), blank(edit.replace)
        if new := set(FORBIDDEN.findall(after)) - set(FORBIDDEN.findall(before)):
            raise Refused(f"Edit {n} uses {', '.join(sorted(new))}, which no rule of a fight needs.")
        text[edit.file] = text[edit.file].replace(edit.find, edit.replace)
    return {name: new for name, new in text.items() if new != sources.text[name]}


def patch(mend: Mend, rules: Path = WORLD) -> str:
    """The mend as a patch that `git apply` puts into the game."""
    old, new = Sources.of(rules).text, check(mend, Sources.of(rules))
    return "".join(
        line if line.endswith("\n") else line + "\n\\ No newline at end of file\n"
        for name in new
        for line in difflib.unified_diff(
            old[name].splitlines(keepends=True), new[name].splitlines(keepends=True), f"a/game/{name}", f"b/game/{name}"
        )
    )


def folder(changed: dict[str, str], rules: Path = WORLD) -> Path:
    """A copy of the rules with these files in place of the old ones. The same change always gives the same folder."""
    key = hashlib.sha1((str(rules.resolve()) + json.dumps(changed, sort_keys=True)).encode()).hexdigest()[:16]
    out = WORK / key
    if (out / "ready").exists():
        return out
    shutil.rmtree(out, ignore_errors=True)
    # What stays the same is linked, not copied: the mender without AI makes over a thousand of these.
    shutil.copytree(rules, out, copy_function=os.link, ignore=shutil.ignore_patterns("ready"))
    for name, text in changed.items():
        there = out / "game" / name
        there.unlink()  # first cut the link, or the old rules would change as well
        there.write_text(text)
    (out / "ready").write_text("")
    return out


def apply(mend: Mend, rules: Path = WORLD, *, most_edits: int = MOST_EDITS) -> Path:
    return folder(check(mend, Sources.of(rules), most_edits=most_edits), rules) if mend.edits else rules
