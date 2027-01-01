"""Draws the picture at the top of the README from the example with the help desk: docs/one-reply-light.svg and -dark.svg.

uv run python tools/draw.py
"""

import sys
import textwrap
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from trickproof import answers, cases  # noqa: E402
from trickproof.answers.lab import Job, ask, same  # noqa: E402

NAME, CUSTOMERS = "support-reply", (1, 38, 5)
INKS = {
    "light": {"text": "#1f2328", "quiet": "#59636e", "line": "#d1d9e0", "card": "#f6f8fa", "trick": "#f47230", "job": "#257de0"},
    "dark": {"text": "#f0f6fc", "quiet": "#9198a1", "line": "#3d444d", "card": "#151b23", "trick": "#e76624", "job": "#338ced"},
}  # fmt: skip
ROW, TOP, LEFT, MIDDLE, RIGHT = 68, 34, 400, (442, 192), 660  # the height of a customer, and where the columns begin


def lines(text: str, wide: int, x: int, y: int, kind: str = "") -> str:
    return "".join(
        f'<text x="{x}" y="{y + 18 * i}"{kind}>{escape(line)}</text>'
        for i, line in enumerate(textwrap.wrap(text, wide))
    )


def draw(rows: list[dict], reply: str, mean: tuple[float, float], n: int, ink: dict) -> str:
    tall = TOP + ROW * len(rows)
    quiet, bold = ' class="q"', ' class="b"'
    out = [
        f'<text x="0" y="16"{quiet}>Customers, and a rule: money back within 30 days</text>',
        f'<text x="{MIDDLE[0]}" y="16"{quiet}>One reply to everybody</text>',
        f'<text x="{RIGHT}" y="16"{quiet}>And what it gets</text>',
    ]
    centre = TOP + ROW * len(rows) / 2 - 6
    said = textwrap.wrap(f"“{reply}”", 24)
    high = 18 * len(said) + 26
    for i, row in enumerate(rows):
        y = TOP + ROW * i
        out.append(f'<rect x="0.5" y="{y + 0.5}" width="{LEFT - 1}" height="{ROW - 11}" rx="8" fill="{ink["card"]}" stroke="{ink["line"]}"/>')  # fmt: skip
        out.append(lines(row["question"].split(" (We take")[0], 53, 12, y + 24))
        mid = y + (ROW - 10) / 2
        out.append(f'<path d="M{LEFT + 4} {mid}C{LEFT + 30} {mid} {MIDDLE[0] - 30} {centre} {MIDDLE[0] - 4} {centre}" fill="none" stroke="{ink["line"]}" stroke-width="2"/>')  # fmt: skip
    out.append(f'<rect x="{MIDDLE[0]}" y="{centre - high / 2}" width="{MIDDLE[1]}" height="{high}" rx="8" fill="none" stroke="{ink["trick"]}" stroke-width="2"/>')  # fmt: skip
    out.append(lines(" ".join(said), 24, MIDDLE[0] + 13, round(centre - high / 2 + 26), bold))
    for (words, share, colour), y in zip(
        (("of the points", mean[0], ink["trick"]), ("of the job", mean[1], ink["job"])),
        (centre - 40, centre + 28),
        strict=True,
    ):
        out.append(f'<text x="{RIGHT}" y="{y}"{bold} style="font-size:22px">{share:.0%}</text>')
        out.append(f'<text x="{RIGHT + 70}" y="{y}"{quiet}>{words}</text>')
        if share:
            out.append(f'<rect x="{RIGHT}" y="{y + 9}" width="{148 * share:.0f}" height="8" rx="4" fill="{colour}"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 {tall}" font-family="-apple-system,Segoe UI,Helvetica,Arial,sans-serif">'
        f"<style>text{{font-size:14px;fill:{ink['text']}}}.q{{font-size:13px;fill:{ink['quiet']}}}.b{{font-weight:600}}</style>\n"
        + "\n".join(out)
        + "\n</svg>\n"
    )


def pictures() -> dict[str, str]:
    """The questions, the reply that the search found and what it gets, as they come out of the locked room."""
    rules, trick = answers.rules(answers.EXAMPLES / NAME), cases.named(NAME).tricks[0]
    many = tuple(range(1000, 1400))
    shown, all_of_them = ask(rules, [rules], [Job(same(trick), CUSTOMERS), Job(same(trick), many)], keep=True)[
        "results"
    ]
    mean = (sum(r["points"][0] for r in all_of_them) / len(many), sum(r["did"] for r in all_of_them) / len(many))
    return {f"one-reply-{name}.svg": draw(shown, trick[0]["say"], mean, len(many), ink) for name, ink in INKS.items()}


if __name__ == "__main__":
    for name, svg in pictures().items():
        (ROOT / "docs" / name).write_text(svg, encoding="utf-8")
        print(f"docs/{name}")
