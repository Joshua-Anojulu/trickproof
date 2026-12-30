"""Turns fights into words for the agent, and for people."""

from __future__ import annotations

import re
from pathlib import Path

from ..literals import blank
from .coverage import used
from .lab import MAY_CHANGE

NAME = re.compile(r"(?:export )?(?:async )?function (\w+)\(|(?:export )?(?:const|let) (\w+) = ")


def map_of(rules: Path) -> str:
    """Which functions and tables of the rules run in a fight, and in which lines they stand."""
    ran, parts = used(rules), []
    for name in MAY_CHANGE:
        clean, lines = blank((rules / "game" / name).read_text()), {}
        for m in NAME.finditer(clean):
            after = clean[m.end() : m.end() + 40]
            big = m[1] or re.match(r"\s*(?:\([^)]*\)|\w+)\s*=>|\s*[{\[]", after) or m[0].startswith("export")
            if big and any(a <= m.start() < b for a, b in ran.get(name, [])):
                lines.setdefault(clean.count("\n", 0, m.start()) + 1, []).append(m[1] or m[2])
        parts.append(f"{name}: " + "; ".join(f"{n} {', '.join(names)}" for n, names in lines.items()))
    return "\n".join(parts)


def say_step(s: dict) -> str:
    way = {"stand": "stands still"}.get(s["way"], f"{'runs' if s['run'] else 'walks'} {s['way']}")
    button = {
        "none": "",
        "hold": f", strikes every {s['every']} ticks and holds the button",
        "charge": ", charges the heavy blow",
        "guard": ", shield up",
    }.get(s["button"], f", presses {s['button']} every {s['every']} ticks")
    return f"{s['ticks']} ticks: {way}{button}{', shield up' if s['guard'] and s['button'] != 'guard' else ''}"


def say_trick(steps: list[dict]) -> str:
    return "\n".join(f"   {i}. {say_step(s)}" for i, s in enumerate(steps, 1))


def say_wins(record) -> str:
    return ", ".join(f"{record.share(p):.0%} at the {p}" for p in record.wins)


def say_strokes(measured: dict) -> str:
    return ", ".join(
        f"{name} {m['damage']} damage after {m['tick']} ticks, reach {m['reach']}" for name, m in measured.items()
    )


def tell(story: list[dict], most: int = 70) -> str:
    lines = [
        f"{e['at']:6.2f}s {e['what']} {e['by']} {e['kind']} {e.get('damage') or ''}".rstrip()
        + f" | health {e['health']}, stamina {e['stamina']}, nearest foe at {e['distance']} m"
        for e in story[:most]
    ]
    return "\n".join(lines) + (f"\n… and {len(story) - most} more" if len(story) > most else "")


def say_contrast(tricks: list[list[dict]], honest: dict[str, list[dict]]) -> str:
    """What the one side does all the time and the other hardly ever, by the minute."""

    def rates(rows: list[dict]) -> dict[str, float]:
        minutes = max(sum(r["seconds"] for r in rows), 1) / 60  # some rules end a fight before it begins
        return {k: sum(r["habits"].get(k, 0) for r in rows) / minutes for r in rows for k in r["habits"]}

    ours, theirs = [rates(rows) for rows in tricks], {name: rates(rows) for name, rows in honest.items()}
    more, less = [], []
    for key in {k for r in (*ours, *theirs.values()) for k in r}:
        a, b = [r.get(key, 0) for r in ours], {name: r.get(key, 0) for name, r in theirs.items()}
        top, mean_a, mean_b = max(b, key=b.get), sum(a) / len(a), sum(b.values()) / len(b)
        unit = " seconds" if key.startswith("time: ") else ""
        what = key.removeprefix("time: ")
        if mean_a >= 1 and (much := (mean_a + 0.3) / (b[top] + 0.3)) >= 1.4:
            line = f"- {mean_a:.1f}{unit} (at least {min(a):.1f}) against {mean_b:.1f} (the {top} {b[top]:.1f}): {what}"
            more.append((-much, line))
        elif mean_b >= 1 and (much := (mean_b + 0.3) / (max(a) + 0.3)) >= 3:
            less.append((-much, f"- {mean_a:.1f}{unit} against {mean_b:.1f}: {what}"))
    return "\n".join(
        [
            "What the tricks do more often than any honest player, by the minute at the hard places. First the tricks on average (and the one that does it least), then honest players (and the one who does it most):",
            *[line for _, line in sorted(more)[:14]],
            "And what honest players do and the tricks hardly ever:",
            *[line for _, line in sorted(less)[:7]],
        ]
    )


def say_books(who: str, place: str, rows: list[dict]) -> str:
    minutes = max(sum(r["seconds"] for r in rows), 1) / 60  # some rules end a fight before it begins
    total = {key: sum(r["books"][key] for r in rows) for key in rows[0]["books"]}
    each = {key: value / minutes for key, value in total.items()}
    per = lambda a, b: total[a] / total[b] if total[b] else 0  # noqa: E731
    return "\n".join(
        [
            f"{who} at the {place}: {sum(r['end'] == 'won' for r in rows)} of {len(rows)} won, {60 * minutes / len(rows):.0f} seconds a fight, {sum(r['lost'] for r in rows) / len(rows):.1f} times his whole health lost in a fight. By the minute:",
            f"- stamina: {each['spent']:.0f} spent, {each['back']:.0f} got back, {60 * per('back', 'backTicks'):.0f} a second while it comes back",
            f"- health: {each['lost']:.0f} lost in {each['wounds']:.1f} wounds ({per('lost', 'wounds'):.0f} each), {each['healed']:.0f} got back",
            f"- nothing could hurt him for {each['safe'] / 36:.0f}% of the time",
            f"- he rolls {each['rolls']:.0f} times and strikes {each['strokes']:.0f} strokes and {each['heavies']:.0f} heavy blows; {each['hits']:.0f} hits land, {per('harm', 'hits'):.0f} damage each, {max(r['books']['largest'] for r in rows)} at most",
            f"- the foes begin {each['begun']:.0f} blows, {each['arrived']:.0f} get as far as to land; he blocks {each['blocked']:.1f} and turns {each['turned']:.1f}; foes kneel {each['kneels']:.1f} times and he finishes {each['finishes']:.1f}",
        ]
    )
