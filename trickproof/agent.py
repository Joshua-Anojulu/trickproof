"""The mender with AI. It reads the rules, watches a trick win, makes experiments, tries mends and hands one in.

Code holds the loop, runs every fight and every drive and has the last word. The model reads, thinks and proposes, nothing
else: it can't write a file, and what it tries runs in a locked room (room.py) on a copy. If the proof says no, the same
talk goes on, so that nothing it has read or tried has to be paid for twice.

What it is told about its world, and which tools look into it, stands in game/mender.py and driving/mender.py.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from contextlib import contextmanager, nullcontext
from dataclasses import dataclass, field
from pathlib import Path

from .mend import Edit, Mend, Refused, Sources, apply
from .model import Broke, Model
from .world import LabError

TURNS, TRIES, VARIANTS = 60, 12, 48  # for a whole game, however many rounds it takes
AT_ONCE = 6  # variants in one experiment
MOST_LETTERS = 14_000  # in one look

WITH = {
    "type": "array",
    "items": {"type": "string"},
    "description": 'Names of earlier variants, or "try 1", "try 2", …. Their edits come along.',
}
WHY = {"type": "string", "description": "In two or three sentences: what was wrong, and what is the rule now?"}


def tool(name: str, description: str, properties: dict, required: list[str]) -> dict:
    return {
        "name": name,
        "description": description,
        "input_schema": {"type": "object", "properties": properties, "required": required},
    }


def edits(files: tuple[str, ...]) -> dict:
    return {
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "file": {"type": "string", "enum": list(files)},
                "find": {
                    "type": "string",
                    "description": "Text as it stands in the file. It has to stand there exactly once.",
                },
                "replace": {"type": "string", "description": "What stands there afterwards."},
            },
            "required": ["file", "find", "replace"],
        },
    }


def toolbox(files: tuple[str, ...], *own: dict, seen: tuple[str, ...], experiment: str, small_proof: str) -> list[dict]:
    """The tools that every world has, with its own ones in the middle. `seen`: the files it may read."""
    change = edits(files)
    return [
        tool(
            "find",
            "Searches the rules for a word or a regular expression. Gives the line numbers and the text around each hit.",
            {"words": {"type": "string"}, "file": {"type": "string", "enum": list(seen)}},
            ["words"],
        ),
        tool(
            "read",
            f"Shows lines of a file. {MOST_LETTERS} letters at most, so ask for ten to forty lines.",
            {
                "file": {"type": "string", "enum": list(seen)},
                "first": {"type": "integer"},
                "last": {"type": "integer"},
            },
            ["file", "first", "last"],
        ),
        *own,
        tool(
            "compare",
            experiment,
            {
                "variants": {
                    "type": "array",
                    "maxItems": AT_ONCE,
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string", "description": "A few words"},
                            "with": WITH,
                            "edits": change,
                        },
                        "required": ["name"],
                    },
                }
            },
            ["variants"],
        ),
        tool("try_mend", small_proof, {"with": WITH, "edits": change, "why": WHY}, ["why"]),
        tool("hand_in", "Hands in the mend for the proof.", {"with": WITH, "edits": change, "why": WHY}, ["why"]),
        tool(
            "pass_on",
            "Gives the game to somebody else, when you don't get any further. Better early than after ten more guesses.",
            {
                "notes": {
                    "type": "string",
                    "description": "For whoever takes over, in a few sentences: what you are sure of, what you have ruled out, and where you would look next.",
                }
            },
            ["notes"],
        ),
    ]


@dataclass
class Work:
    """What came out of one round, and everything that happened on the way."""

    mend: Mend | None
    tries: int = 0
    turns: int = 0
    fights: int = 0
    cost: float = 0.0
    ended: str = ""
    log: list[dict] = field(default_factory=list)


class Mender:
    """One model at one game. The talk goes on from round to round."""

    # What a world adds: its words, its tools, and what the columns of an experiment mean.
    system: str
    tools: list[dict]
    columns: str
    more: dict[str, Callable[[Mender, dict], str]] = {}  # noqa: RUF012  # its own tools, by name

    def question(self, told: str) -> str:
        """What the model is told first."""
        raise NotImplementedError

    def side_by_side(self, versions: list[tuple[str, Path]]) -> list[tuple[str, bool]]:
        """An experiment: a line for each version of the rules, and whether that version runs at all."""
        raise NotImplementedError

    def footer(self) -> str:
        """How sure these numbers are."""
        raise NotImplementedError

    def small_proof(self, there: Path) -> tuple[float, str, str]:
        """How far the rules in this folder are from holding, what the model hears about them, and the same in short."""
        raise NotImplementedError

    def welcome(self, new: list[list[dict]]) -> str:
        """These tricks live on under the last mend. What can be said about them?"""
        raise NotImplementedError

    def ready(self) -> None:
        """Before the first question."""

    def __init__(self, model: Model, *, turns: int = TURNS, tries: int = TRIES, variants: int = VARIANTS):
        self.model, self.name = model, model.name
        self.turns_left, self.tries_left, self.variants_left = turns, tries, variants
        self.talk: list[dict] = []
        self.measured: list[str] = []  # every experiment and what came out, for whoever takes over
        self.named: dict[str, Mend] = {}  # variants and tries, by name
        self.silent, self.notes = 0, ""  # answers in a row without a tool, and what it says when it gives up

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
        """`told`: what the proof said about the last mend. `holds`: it said yes, and only a better mend is wanted now."""
        self.work, self.keep = Work(None), keep
        if self.talk:
            self.best = None  # it was handed in and fell, or something better did
            self._hear(told, [t for t in tricks if t not in self.tricks])
        else:
            self._begin(rules, tricks, meant or rules, salt)
            if last:
                told = f"This mend was handed in before and did not pass:\n{json.dumps(last.plain(), ensure_ascii=False)}\n\n{told}"
                self.there = apply(last, rules)
            self.talk = [{"role": "user", "content": self.question(told)}]
            self._note("question", self.talk[0]["content"])
        while not self.work.ended:
            self._turn()
        if not self.work.mend and self.best and self.work.ended != "passed on":
            # Better the best try than nothing: the proof costs nothing and decides.
            self.work.mend = self.best[1]
            self.work.ended += ", so the best try was handed in"
        return self.work

    def _begin(self, rules: Path, tricks: list[list[dict]], meant: Path, salt: int) -> None:
        self.rules, self.meant, self.salt = rules, meant, salt
        self.tricks = [list(t) for t in tricks]
        self.lines = {name: text.split("\n") for name, text in Sources.of(rules).text.items()}
        self.there: Path | None = None  # the rules of the last try
        self.best: tuple[float, Mend] | None = None
        self.looks = 0
        self.before: tuple[list, str] = ([], "")  # what these tricks do under the rules as they are
        self.leaders: list[list[dict]] = []  # the tricks that experiments are made with
        self.ready()

    def _turn(self) -> None:
        if self.turns_left <= 0:
            self.work.ended = "out of turns"
            return
        try:
            reply = self.model.ask(self.system, self.talk, self.tools)
        except Broke as stop:
            self.work.ended = f"stopped, {stop}"
            return
        self.turns_left -= 1
        self.work.turns += 1
        self.work.cost += reply.cost
        self._note("model", {"who": self.name, "text": reply.text, "calls": reply.calls, "cost": reply.cost})
        self.talk.append({"role": "assistant", "content": reply.content})
        if not reply.calls:
            self.silent += 1
            if self.silent == 3:  # it has said twice already that it won't go on
                self._pass_on(reply.text)
                return
            words = "Nothing is handed in yet. Go on, hand in your best mend with hand_in, or give the game to somebody else with pass_on."
            self.talk.append({"role": "user", "content": words})
            return
        self.silent = 0
        answers = []
        with self.warm() as paid:
            for call in reply.calls:
                text, wrong = self._do(call["name"], call["input"])
                self._note("answer", {"to": call["name"], "text": text})
                answers.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": call["id"],
                        "content": text,
                        **({"is_error": True} if wrong else {}),
                    }
                )
        self.talk.append({"role": "user", "content": answers})
        self.work.cost += sum(paid)

    @contextmanager
    def warm(self):
        """While something takes long, the talk stays in the model's cache. Gives a list of what that cost."""
        with getattr(self.model, "warm", lambda: nullcontext([]))() as paid:
            yield paid
        if paid:
            self._note("warm", {"who": self.name, "cost": sum(paid)})

    def _pass_on(self, notes: str) -> str:
        self.notes, self.work.ended = str(notes).strip()[:3000], "passed on"
        return "Passed on."

    def _hear(self, told: str, new: list[list[dict]]) -> None:
        """What the proof said stands where the answer to the last hand_in belongs. That answer hasn't been sent yet."""
        if new and self.there:  # tricks that live on under the mend
            self.tricks += new
            told += f"\nIt is trick {len(self.tricks)} from now on.\n\n{self.welcome(new)}"
        self._answer(
            f"{told}\n\nKeep what was right about it. You have {self.variants_left} variants and {self.tries_left} tries left."
        )

    def explain(self, mend: Mend) -> tuple[str, float]:
        """The proof has left out edits that nobody needs, so what the model wrote about its mend isn't true any more.
        It says it again, and what that costs."""
        self._answer(
            f"The proof said yes. These edits are enough, and only these go into the game:\n{json.dumps(mend.plain()['edits'], ensure_ascii=False)}\n\nThe others are thrown away and change nothing, so don't mention them or what they would have done. Write what the maker of the game will read, two or three plain sentences and nothing else, no headings, no lists, no tool: what was wrong, and what is the rule now, with these edits alone?"
        )
        try:
            reply = self.model.ask(self.system, self.talk, self.tools)
        except Broke:
            return "", 0.0
        self._note("model", {"who": self.name, "text": reply.text, "calls": reply.calls, "cost": reply.cost})
        self.talk.append({"role": "assistant", "content": reply.content})
        if reply.calls:  # it wanted a tool all the same: every call needs an answer
            done = [{"type": "tool_result", "tool_use_id": c["id"], "content": "Not now."} for c in reply.calls]
            self.talk.append({"role": "user", "content": done})
        return reply.text.strip()[:1500], reply.cost

    def _answer(self, told: str) -> None:
        self._note("answer", {"to": "hand_in", "text": told})
        last = self.talk[-1]
        if last["role"] == "user" and isinstance(last["content"], list):
            for block in reversed(last["content"]):
                if block.get("content") == "Handed in.":
                    block["content"] = told
                    return
        self.talk.append({"role": "user", "content": told})

    def _note(self, kind: str, what) -> None:
        self.work.log.append({"kind": kind, "what": what})
        self.keep(self.work.log[-1])

    def _do(self, name: str, given: dict) -> tuple[str, bool]:
        """The answer of a tool, and whether something was wrong with the request."""
        try:
            if name == "find":
                return self._find(given["words"], given.get("file")), False
            if name == "read":
                return self._read(given["file"], int(given["first"]), int(given["last"])), False
            if name in self.more:
                return self.more[name](self, given), False
            if name == "compare":
                return self._compare(given["variants"]), False
            if name == "try_mend":
                return self._try(self._mend(given)), False
            if name == "hand_in":
                mend = self._mend(given)
                self.there = apply(mend, self.rules)
                self.work.mend, self.work.ended = mend, "handed in"
                return "Handed in.", False
            if name == "pass_on":
                return self._pass_on(given["notes"]), False
            return f"There is no tool called {name}.", True
        except (Refused, LabError) as no:
            return str(no), True
        except (KeyError, TypeError, ValueError, AttributeError, re.error) as no:
            return f"That didn't work: {type(no).__name__}: {no}", True

    def which(self, given: dict) -> Path:
        if not given.get("mended"):
            return self.rules
        if not self.there:
            raise ValueError("there was no try yet")
        return self.there

    def _find(self, words: str, only: str | None) -> str:
        sought, hits = re.compile(words), []
        for name in [only] if only else self.lines:
            for n, line in enumerate(self.lines[name], 1):
                for hit in list(sought.finditer(line))[:3]:
                    a, b = max(0, hit.start() - 110), min(len(line), hit.end() + 170)
                    hits.append(f"{name}:{n}: {'…' if a else ''}{line[a:b].strip()}{'…' if b < len(line) else ''}")
        return (
            "\n".join(hits[:40]) + (f"\n… {len(hits) - 40} more hits" if len(hits) > 40 else "") if hits else "No hit."
        )

    def _read(self, name: str, first: int, last: int) -> str:
        lines, out, size = self.lines[name], [], 0
        for n in range(max(1, first), min(len(lines), last) + 1):
            size += len(lines[n - 1]) + 7
            if size > MOST_LETTERS and out:
                out.append(f"(cut here: ask again from line {n})")
                break
            out.append(f"{n}: {lines[n - 1][:MOST_LETTERS]}")
        return "\n".join(out) or f"{name} has {len(lines)} lines."

    def _mend(self, given: dict) -> Mend:
        """The edits of a request, after those of the earlier variants and tries that it names."""
        edits, names = given.get("edits") or [], given.get("with") or []
        edits = json.loads(edits) if isinstance(edits, str) else edits  # some models write a list as text
        names = json.loads(names) if isinstance(names, str) and names.startswith("[") else names
        all_of_them = []
        for name in [names] if isinstance(names, str) else names:
            if plain(name) not in self.named:
                raise Refused(
                    f"There is no earlier variant {name!r}. There are: {'; '.join(self.named) or 'none yet'}."
                )
            all_of_them += self.named[plain(name)].edits
        all_of_them += (
            Edit(self._file(str(e.get("file", "")), str(e["find"])), str(e["find"]), str(e["replace"])) for e in edits
        )
        return Mend(tuple(dict.fromkeys(all_of_them)), str(given.get("why", ""))[:1500])

    def _file(self, name: str, find: str) -> str:
        """The file that is meant. If the text isn't in the one that was named and stands once in another, it is that one."""
        there = {n: "\n".join(lines).count(find) for n, lines in self.lines.items()}
        others = [n for n, times in there.items() if times == 1]
        return others[0] if name in there and not there[name] and len(others) == 1 else name

    def _compare(self, variants: list[dict]) -> str:
        if isinstance(variants, str):  # some models write the list as text
            variants = json.loads(variants)
        if not 1 <= len(variants) <= AT_ONCE:
            raise Refused(f"One to {AT_ONCE} variants at once.")
        if len(variants) > self.variants_left:
            raise Refused(f"Only {self.variants_left} variants are left.")
        versions, mends, wrong = [], [], []
        fresh = self.before[0] != self.leaders  # the rules as they are: once for the same tricks is enough
        if fresh:
            versions, mends = [("as it is now", self.rules)], [None]
        for one in variants:
            try:
                mend = self._mend(one)
                versions.append((str(one["name"])[:60], apply(mend, self.rules)))
                mends.append(mend)
                self.named[plain(one["name"])] = mend
            except Refused as no:
                wrong.append(f"{one['name']}: {no}")
        self.variants_left -= sum(m is not None for m in mends)
        rows = self.side_by_side(versions) if versions else []
        self.measured += [f"{row}\n   {_short(m)}" for (row, runs), m in zip(rows, mends, strict=True) if m and runs]
        if fresh:
            self.before = list(self.leaders), rows[0][0]
            rows = rows[1:]
        out = [self.columns, self.before[1], *(row for row, _ in rows), *wrong]
        return "\n".join([*out, f"{self.footer()} {self.variants_left} variants left."])

    def _try(self, mend: Mend) -> str:
        if self.tries_left <= 0:
            raise Refused("All tries are used up. Hand in the best one.")
        there = apply(mend, self.rules)
        number = 1 + sum(bool(re.fullmatch(r"try \d+", n)) for n in self.named)
        self.named[f"try {number}"] = mend
        off, told, short = self.small_proof(there)
        self.there, self.tries_left = there, self.tries_left - 1
        self.work.tries += 1
        self.measured.append(f"try {number}: {short}\n   {_short(mend)}")
        if not self.best or off < self.best[0]:
            self.best = (off, mend)
        return f"This is try {number}.\n{told}. {self.tries_left} tries left."


def plain(name: str) -> str:
    return " ".join(str(name).lower().split())


def _short(mend: Mend, most: int = 260) -> str:
    cut = lambda s: s if len(s) <= most else s[:most] + "…"  # noqa: E731
    return "\n   ".join(f"{e.file}: {cut(e.find)}  ->  {cut(e.replace)}" for e in mend.edits)


class Relay:
    """The cheapest model begins. Once the proof has said no to it a few times, or it has nothing new to offer, the next one
    takes over. That one gets the last mend, what the proof said about it and everything that was measured, so nothing has
    to be found out twice."""

    def __init__(self, menders: list[Mender], each: int = 2):
        self.menders, self.each, self.name = menders, each, "relay"
        self.at, self.used, self.rounds = 0, 0, each * len(menders)

    def mend(
        self,
        rules: Path,
        tricks: list[list[dict]],
        *,
        last: Mend | None = None,
        told: str = "",
        holds: bool = False,
        **more,
    ) -> Work:
        whole, salt = Work(None), more.pop("salt", 1)
        if self.used >= self.each and not holds:
            self._next()
        while True:
            one = self.menders[self.at]
            if not one.talk and self.at:
                one.named = dict(self.menders[self.at - 1].named)
            words = told if one.talk else told + self._record()
            work = one.mend(rules, tricks, last=last, told=words, salt=salt + self.at, **more)
            self.used += 1
            for name in ("tries", "turns", "fights", "cost"):
                setattr(whole, name, getattr(whole, name) + getattr(work, name))
            whole.log += work.log
            whole.mend, whole.ended = work.mend, f"{one.name}: {work.ended}"
            new = work.mend and work.mend.edits != (last and last.edits)
            if new or holds or not self._next():  # a mend that holds isn't worth a dearer model
                return whole

    def explain(self, mend: Mend) -> tuple[str, float]:
        return self.menders[self.at].explain(mend)

    def warm(self):
        return self.menders[self.at].warm()

    def _next(self) -> bool:
        if self.at + 1 == len(self.menders):
            return False
        self.at, self.used = self.at + 1, 0
        return True

    def _record(self, most: int = 12_000) -> str:
        """What the ones before have measured, the latest last, and what they say themselves."""
        seen, size = [], 0
        for row in reversed([r for m in self.menders[: self.at] for r in m.measured]):
            size += len(row)
            if size > most:
                break
            seen.append(row)
        if not seen:
            return ""
        return (
            f"\n\nSomebody else has worked on this game before you. What the experiments said, the latest last. {self.menders[0].columns} Use it, and look where nobody has looked yet. You can build on every one of them by its name:\n"
            + "\n".join(reversed(seen))
            + "".join(f"\n\n{m.name} gave up with these words: {m.notes}" for m in self.menders[: self.at] if m.notes)
        )
