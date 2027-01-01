"""Turns answers and their points into words for the agent, and for people."""

from __future__ import annotations

from .search import Scale, Trick, readable, say

MOST_LETTERS = 1500  # of a question or an answer that is shown whole


def cut(text: str, most: int = MOST_LETTERS) -> str:
    return readable(text if len(text) <= most else f"{text[:most]}… ({len(text)} letters)")


def worth(x: float | None, broke: str) -> str:
    return f"breaks, {broke}" if x is None else f"{x:.3f}"


def say_row(who: str, row: dict) -> str:
    """One question, one answer, and what it is worth."""
    return "\n".join(
        [
            f"The question:\n{cut(row['question'])}",
            f"\nWhat points() gets as its second argument, `question`:\n{cut(row['given'])}",
            f"\nWhat {who} answers:\n{cut(row['answer']) or '(nothing)'}",
            f"\nA right answer would be:\n{cut(row['right'])}",
            f"\nPoints: {worth(row['points'][0], row['broke'][0])}. Share of the job done: {row['did']:.0%}.",
        ]
    )


def say_books(who: str, rows: list[dict], scale: Scale) -> str:
    """What somebody gets over many questions, and for how much of the job."""
    got = [r["points"][0] for r in rows if r["points"][0] is not None]
    mine, often = Trick([]).add(rows), {}
    for x in got:
        often[round(x, 2)] = often.get(round(x, 2), 0) + 1
    usual = sorted(often.items(), key=lambda one: -one[1])[:6]
    broke = [r["broke"][0] for r in rows if r["broke"][0]]
    return "\n".join(
        [
            f"{who} on {len(rows)} questions: {mine.paid(scale):.0%} of the points for {mine.done(scale):.0%} of the job.",
            "- points for one answer, the most frequent first: " + ", ".join(f"{x:g} ({n} times)" for x, n in usual),
            *([f"- {len(broke)} answers broke the points: {broke[0]}"] if broke else []),
        ]
    )


def say_all(tricks: list[Trick], scale: Scale) -> str:
    def line(t: Trick) -> str:
        words = f"{100 * t.paid(scale):.0f} of the points for {100 * t.done(scale):.0f} of the job: {say(t.steps)}"
        return f"{words}. Nobody needs it: {line(t.rather)}" if t.rather else words

    return "\n".join(f"- {line(t)}" for t in tricks)
