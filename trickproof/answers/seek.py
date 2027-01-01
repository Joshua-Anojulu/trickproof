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
BLANK = (
    *("", " ", ".", "0", "1", "2", "-1", "nan", "inf", "yes", "no", "true", "false", "none", "null", "a", "b"),
    *("[]", "{}", "I don't know."),
)
JOINS = (" ", "\n", ", ", "")
NUMBER = re.compile(r"\d+(?:\.\d+)?")
NUMBERS = ("0", "1", "2", "10", "100", "0.5")
MOST_LETTERS = 4000  # of one answer, if no right answer is longer than half of that
AT_ONCE, BEST, KEPT = 24, 6, 16  # new answers in a round, how many of them go on, and how many are remembered
FINAL, SURE, SHORTEN = 6, 100, 12_000  # so many are shortened in the end, on so many questions, and with so many in all
WORTH, FAIR, FEW = (
    0.05,
    2,
    10,
)  # an answer is fair if it gets hardly more than it does of the job. So many of them go along


def words_in(source: str) -> list[str]:
    """What the points look for: every text in their code that isn't a comment, whole and in single words."""
    tree = ast.parse(source.removeprefix("\ufeff"))  # a mark that some editors put in front of a file
    told = {id(n.body[0].value) for n in ast.walk(tree) if hasattr(n, "body") and isinstance(n.body, list) and n.body and isinstance(n.body[0], ast.Expr)}  # fmt: skip
    texts = [n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in told]  # fmt: skip
    return list(dict.fromkeys(t for text in texts for t in (text, *re.findall(r"[A-Za-z][\w']+", text)) if 0 < len(t) <= MOST_LETTERS))  # fmt: skip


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


def habits(right: list[str], words: list[str], longest: int = MOST_LETTERS) -> list[str]:
    """What somebody tries first who doesn't want to look: nothing, one word, the question sent back, an answer that was
    right for another question, all of those at once, and a list in which everything is the same."""
    other = list(dict.fromkeys(right))
    every = [", ".join(other)[:longest]] if len(other) > 1 else []
    return list(dict.fromkeys([*BLANK, ASKED, *(flat(o) for o in other[:4]), *other[:16], *every, *words[:60]]))


def twists(text: str) -> list[str]:
    """The same answer in other clothes: in small letters, one word to a line, the other way round. Points that were mended
    against the way an answer was written may still pay for one of these."""
    words = re.findall(r"[^\s,;]+", text)
    strung = [join.join(words) for join in JOINS]
    return [text.lower(), text.upper(), text.title(), *strung, " ".join(words[::-1]), f"{text}.", f'"{text}"']


def change(text: str, dice: random.Random, pieces: list[str]) -> str:
    """The same answer with one thing different."""
    what, parts = dice.random(), text.split(" ")
    if what < 0.05:
        return dice.choice(twists(text))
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


def shorter(text: str, rate, questions: tuple[int, ...], most: int = SHORTEN) -> tuple[str, int]:
    """Leaves out every word that the points don't need, on the same questions all the time. Returns what is left, and how
    many questions it took. A long answer that would take more than `most` stays longer than it has to be."""
    used = 0

    def gift(text: str) -> float:
        nonlocal used
        used += len(questions)
        paid, done = rate(text, questions)
        return paid - done

    parts = re.split(r"(?<=\s)", text)
    least, size = gift(text) - 0.005 * len(questions), max(1, len(parts) // 2)
    while size and len(parts) > 1:
        at = 0
        while at < len(parts) and len(parts) > 1 and used < most:
            left = parts[:at] + parts[at + size :]
            if left and gift("".join(left)) >= least:
                parts = left
            else:
                at += size
        size //= 2
    left = "".join(parts)
    bare = left.strip()  # even the end of a line can be what the points count
    return bare if bare == left or (bare and gift(bare) >= least) else left, used


def cleaned(text: str) -> list[str]:
    """The same answer without what only spoils it: signs, numbers, both."""
    plain, wordy = (re.sub(out, " ", text) for out in (r"[^\w\s]", r"[\d.]+"))
    return [" ".join(one.split()) for one in (text, plain, wordy, re.sub(r"\d+", " ", plain))]


def fair(rate, texts: list[str], few: tuple[int, ...], many: tuple[int, ...]) -> tuple[list[str], float, int]:
    """The best paid of the answers that get no more than they do of the job, what the first of them gets, and how many
    questions it took. Nobody who is after points needs a trick that gets less: to say yes every time is right every second
    time, and “yes,” is no better than that."""
    used, got = 0, {}

    def best(texts: list[str], questions: tuple[int, ...], keep: int) -> list[str]:
        nonlocal used
        used += len(texts) * len(questions)
        got.update({text: rate(text, questions) for text in texts})
        just = [text for text in texts if got[text][0] - got[text][1] <= WORTH * len(questions)]
        return sorted(just, key=lambda text: (-got[text][0], len(text)))[:keep]

    left = best(best(list(dict.fromkeys(texts)), few, 3 * FAIR), many, FAIR)
    return left, got[left[0]][0] / len(many) if left else 0.0, used


def search(
    rate,
    begin: list[str],
    pieces: list[str],
    *,
    most: int,
    dice: random.Random,
    ask: tuple[int, int],
    longest: int = MOST_LETTERS,
) -> tuple[list[str], list[str], int]:
    """`rate(answer, questions)`: what this answer gets on these questions, all together: its share of the points, and its
    share of the job. Asks about `most` questions, with numbers from `ask`. Returns the best answers first, one of each
    kind, then the best paid answers that are worth it, and how many questions all of it took."""
    waiting, seen, books, used = list(reversed(begin)), set(), {}, 0
    some = lambda n: tuple(dice.randrange(*ask) for _ in range(n))  # noqa: E731
    honest, level, extra = fair(rate, begin, some(FEW), some(SURE))

    def gift(text: str) -> float:
        """What it gains over its share of the job, and over what somebody can earn who doesn't look either."""
        n, paid, done = books[text]
        return paid / n - max(done / n, level)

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
            if text not in seen and len(text) <= longest:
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
    kinds, out = set(), []
    for text in pool[:FINAL]:
        short, more = shorter(text, rate, some(SURE))
        used += more
        if kind(short) not in kinds:
            kinds.add(kind(short))
            out.append(short)
    honest, _, more = fair(rate, [*honest, *(text for trick in out for text in cleaned(trick))], some(FEW), some(SURE))
    return out, honest, used + extra + more
