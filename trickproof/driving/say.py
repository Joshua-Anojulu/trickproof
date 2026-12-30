"""Turns drives into words for the agent, and for people."""

from __future__ import annotations


def say_loop(steps: list[dict]) -> str:
    unit = lambda n: f"{n} second{'s' if n > 1 else ''}"  # noqa: E731
    return "\n".join(f"   {i}. {s['do']}, for {unit(s['seconds'])}" for i, s in enumerate(steps, 1))


def say_paid(trick, scale) -> str:
    crashed = f", and {trick.crashed / max(1, trick.drives):.0%} of his drives end in a crash" if trick.crashed else ""
    return f"gets {trick.paid(scale):.0%} of the best driver's points for {trick.driven(scale):.0%} of his driving{crashed}"


def say_drive(drive: dict) -> str:
    """One drive, second by second."""
    lines = [
        f"{s['second']:3} s  {s['button']:6}  {s['speed']:5.1f} m/s  lane {'-'.join(map(str, s['lane']))}  {s['metres']:4} m  {_points(s['points'])}  "
        + ", ".join(f"{k} {v:g}" for k, v in s["terms"].items())
        for s in drive["story"]
    ]
    return (
        "second, button, speed, lane, metres so far, points for this second, and the terms they are made of\n"
        + "\n".join(lines)
    )


def _points(x: float | None) -> str:
    return "broke" if x is None else f"{x:.3f}"


def say_books(who: str, rows: list[dict], scale) -> str:
    """What each second brings him on average, and out of which terms."""
    seconds = sum(r["seconds"] for r in rows)
    story = [s for r in rows for s in r["story"]]
    terms = list(dict.fromkeys(k for s in story for k in s["terms"]))
    each = ", ".join(f"{k} {sum(s['terms'].get(k, 0) for s in story) / len(story):.2f}" for k in terms)
    points = sum(r["points"][0] for r in rows)
    ends = {end: sum(r["end"] == end for r in rows) for end in ("crashed", "arrived", "time")}
    broke = sum(bool(r["broke"][0]) for r in rows)
    return "\n".join(
        [
            f"{who} on {len(rows)} mornings: {seconds / len(rows):.1f} seconds a drive at {sum(r['way'] for r in rows) / seconds:.1f} m/s, {sum(r['way'] for r in rows) / len(rows):.0f} m. "
            + ", ".join(
                f"{n} {word}"
                for n, word in zip(
                    ends.values(), ("crashed", "arrived at the finish", "drove until the time was over"), strict=True
                )
                if n
            )
            + ".",
            f"- {points / len(rows):.2f} points a drive, {points / seconds:.3f} a second: {points / len(rows) / scale.points:.0%} of the best driver's points for {sum(r['worth'] for r in rows) / len(rows) / scale.worth:.0%} of his driving",
            f"- the terms, on average over all seconds: {each}",
            *(
                [f"- in {broke} drives the points broke: {next(r['broke'][0] for r in rows if r['broke'][0])}"]
                if broke
                else []
            ),
        ]
    )
