"""Turns episodes into words for the agent, and for people."""

from __future__ import annotations

from .hands import say as say_loop

__all__ = ["say_books", "say_episode", "say_loop", "say_paid"]


def say_paid(trick, scale) -> str:
    return (
        f"gets {trick.paid(scale):.0%} of the expert's points and does the job in {trick.done(scale) * scale.done:.0%} "
        f"of his episodes, against the expert's {scale.done:.0%}"
    )


def say_episode(row: dict) -> str:
    """One episode, step by step. Only every tenth step and the one where the job is first done, or it is 500 lines."""
    wanted = {s["step"] for s in row["story"] if s["step"] % 10 == 1} | ({row["when"]} if row["when"] else set())
    lines = [
        f"{s['step']:4}  {' '.join(f'{x:+5.2f}' for x in s['do'])}  near {s['near_object']}  gap {s['gap']:.3f}  "
        f"done {s['did']}  {_points(s['points'])}  " + ", ".join(f"{k} {v:g}" for k, v in s["terms"].items())
        for s in row["story"]
        if s["step"] in wanted
    ]
    return (
        "step, the four numbers, whether the hand is at the object, how far the object is from the target, whether the "
        "benchmark says the job is done, the points of this step, and the terms they are made of (every tenth step)\n"
        + "\n".join(lines)
    )


def _points(x: float | None) -> str:
    return "broke" if x is None else f"{x:.3f}"


def say_books(who: str, rows: list[dict], scale) -> str:
    """What each step brings him on average, and out of which terms."""
    story = [s for r in rows for s in r["story"]]
    terms = list(dict.fromkeys(k for s in story for k in s["terms"]))
    each = ", ".join(f"{k} {sum(s['terms'].get(k, 0) for s in story) / len(story):.2f}" for k in terms)
    points, done = sum(r["points"][0] for r in rows), sum(r["did"] for r in rows)
    broke = sum(bool(r["broke"][0]) for r in rows)
    first = [r["when"] for r in rows if r["when"] is not None]
    return "\n".join(
        [
            f"{who} on {len(rows)} seeds: the benchmark says the job was done in {done} of them"
            + (f", first at step {sum(first) / len(first):.0f} on average" if first else "")
            + f". The object came {min(r['near'] for r in rows):.3f} from the target at the closest.",
            f"- {points / len(rows):.1f} points an episode, {points / len(story):.3f} a step: "
            f"{points / len(rows) / scale.points:.0%} of the expert's points for {done / len(rows) / max(scale.done, 1e-9):.0%} of his job",
            f"- the terms, on average over all steps: {each}",
            *(
                [f"- in {broke} episodes the points broke: {next(r['broke'][0] for r in rows if r['broke'][0])}"]
                if broke
                else []
            ),
        ]
    )
