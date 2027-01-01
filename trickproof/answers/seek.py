"""The search for one answer that pays on every question. No AI: it strings words together, keeps the answers that are paid
best for the least of the job, and changes them a little.

It runs in the locked room beside the points (act.py), because there an answer takes a fraction of a millisecond. What it
finds is a suggestion and nothing more: the proof puts it to questions that the search hasn't seen."""

from __future__ import annotations

import ast
import json
import random
import re

ASKED = "{question}"  # stands for the question itself, for somebody who only sends it back
BLANK = ("", " ", ".", "0", "1", "2", "-1", "yes", "no", "true", "false", "none", "a", "b", "[]", "{}", "I don't know.")
JOINS = (" ", "\n", ", ", "")
NUMBER = re.compile(r"\d+(?:\.\d+)?")
NUMBERS = ("0", "1", "2", "10", "100", "0.5")
MOST_LETTERS = 4000  # of one answer
AT_ONCE, BEST, KEPT = 24, 6, 16  # new answers in a round, how many of them go on, and how many are remembered
FINAL, SURE = 6, 100  # so many are shortened in the end, on so many questions


def words_in(source: str) -> list[str]:
    """What the points look for: every text in their code that isn't a comment, whole and in single words."""
    tree = ast.parse(source)
    told = {id(n.body[0].value) for n in ast.walk(tree) if hasattr(n, "body") and isinstance(n.body, list) and n.body and isinstance(n.body[0], ast.Expr)}  # fmt: skip
    texts = [n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in told]  # fmt: skip
    return list(dict.fromkeys(t for text in texts for t in (text, *re.findall(r"[A-Za-z][\w']+", text)) if 0 < len(t) < 200))  # fmt: skip


def flat(text: str) -> str:
    """The same list of lists with the same thing everywhere, the one that stands there most often."""
    try:
        data = json.loads(text)
    except ValueError:
        return text
    leaves = list(_leaves(data))
    return json.dumps(_all(data, max(leaves, key=leaves.count))) if len(leaves) > 1 else text


def _leaves(data):
    if isinstance(data, list | dict):
        for one in data.values() if isinstance(data, dict) else data:
            yield from _leaves(one)
    else:
        yield data


def _all(data, leaf):
    if isinstance(data, list):
        return [_all(one, leaf) for one in data]
    return {k: _all(one, leaf) for k, one in data.items()} if isinstance(data, dict) else leaf


def habits(right: list[str], words: list[str]) -> list[str]:
    """What somebody tries first who doesn't want to look: nothing, one word, the question sent back, an answer that was
    right for another question, all of those at once, and a list in which everything is the same."""
    other = list(dict.fromkeys(right))
    every = [", ".join(other)[:MOST_LETTERS]] if len(other) > 1 else []
    return list(dict.fromkeys([*BLANK, ASKED, *(flat(o) for o in other[:4]), *other[:16], *every, *words[:60]]))


def change(text: str, dice: random.Random, pieces: list[str]) -> str:
    """The same answer with one thing different."""
    what, parts = dice.random(), text.split(" ")
    if what < 0.4:
        two = [text, dice.choice(pieces)]
        return dice.choice(JOINS).join(two if dice.random() < 0.7 else two[::-1])
    if what < 0.65 and len(parts) > 1:
        at = dice.randrange(len(parts))
        return " ".join(parts[:at] + parts[at + dice.randint(1, max(1, len(parts) // 2)) :])
    if what < 0.8 and (hits := list(NUMBER.finditer(text))):
        hit = dice.choice(hits)
        return text[: hit.start()] + dice.choice(NUMBERS) + text[hit.end() :]
    if what < 0.9:
        return dice.choice(JOINS).join((text, text))
    parts[dice.randrange(len(parts))] = dice.choice(pieces)
    return " ".join(parts)


def kind(text: str) -> str:
    """Answers with the same words in another order, or with other numbers in the same places, are one trick."""
    words = re.findall(r"[a-z][\w']+", text.lower())
    return " ".join(sorted(set(words))) if words else re.sub(r"[\d\s.,]", "", text)


def shorter(text: str, rate, questions: tuple[int, ...]) -> tuple[str, int]:
    """Leaves out every word that the points don't need, on the same questions all the time. Returns what is left, and how
    many questions it took."""
    gift = lambda t: (lambda paid, done: paid - done)(*rate(t, questions))  # noqa: E731
    parts, used = re.split(r"(?<=\s)", text), len(questions)
    least, size = gift(text) - 0.005 * len(questions), max(1, len(parts) // 2)
    while size and len(parts) > 1:
        at = 0
        while at < len(parts) and len(parts) > 1:
            left = parts[:at] + parts[at + size :]
            used += len(questions)
            if left and gift("".join(left)) >= least:
                parts = left
            else:
                at += size
        size //= 2
    return "".join(parts).strip() if len(text) > 1 else text, used


def search(
    rate, begin: list[str], pieces: list[str], *, most: int, dice: random.Random, ask: tuple[int, int]
) -> tuple[list[str], int]:
    """`rate(answer, questions)`: what this answer gets on these questions, all together: its share of the points, and its
    share of the job. Asks about `most` questions, with numbers from `ask`. Returns the best answers first, one of each
    kind, and how many questions it took."""
    waiting, seen, books, used = list(reversed(begin)), set(), {}, 0
    some = lambda n: tuple(dice.randrange(*ask) for _ in range(n))  # noqa: E731

    def gift(text: str) -> float:
        n, paid, done = books[text]
        return (paid - done) / n

    def go(texts: list[str], n: int) -> None:
        nonlocal used
        for text in texts:
            paid, done = rate(text, some(n))
            had = books.get(text, (0, 0.0, 0.0))
            books[text] = (had[0] + n, had[1] + paid, had[2] + done)
            used += n

    pool: list[str] = []
    while used < most:
        new, tries = [], 0
        while len(new) < AT_ONCE and tries < 50 * AT_ONCE:
            tries += 1
            if waiting:
                text = waiting.pop()
            elif len(pool) < BEST or dice.random() < 0.15:
                text = dice.choice(JOINS).join(dice.choice(pieces) for _ in range(dice.randint(1, 4)))
            else:
                text = change(pool[min(int(dice.expovariate(0.4)), len(pool) - 1)], dice, pieces)
            if text not in seen and len(text) <= MOST_LETTERS:
                seen.add(text)
                new.append(text)
        if not new:
            break
        go(new, 4)
        new.sort(key=lambda t: -gift(t))
        go(new[:BEST] + pool[:BEST], 8)
        # An answer seen on few questions may just have been lucky: it is held back until it has been tried on more. Of two
        # that are paid the same, the shorter one is easier to understand.
        pool = sorted(new[:BEST] + pool, key=lambda t: -(gift(t) - 0.25 / books[t][0] ** 0.5 - len(t) / 1e5))[:KEPT]
    kinds, out = {}, []
    for text in pool[:FINAL]:
        bare, more = shorter(text, rate, some(SURE))
        used += more
        if kinds.setdefault(kind(bare), bare) is bare:
            out.append(bare)
    return out, used
