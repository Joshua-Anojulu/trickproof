"""Draws two drives on the same morning side by side, seen from above, with what each one is paid: docs/roundabout.gif.

uv run --extra driving --with pillow python tools/film.py roundabout docs/roundabout.gif [--mend runs/…/roundabout.json]
  [--blind "slower 1"] [--looks hasty] [--morning 3] [--view=-66,66,-76,50]"""

import argparse
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import itertools

from trickproof import driving
from trickproof.driving.courses import COURSES, HOW
from trickproof.driving.lab import Job, drives, looker, loop
from trickproof.mend import Mend, apply

LARGER = 2  # drawn larger and then made smaller, so that edges are smooth
WIDE, PANEL, LAND_TALL, TOP, EDGE_ROOM = 1024, 478, 440, 74, 14
PAPER, LAND, ROAD, EDGE, CAR, INK, SOFT, EMPTY = (255, 255, 255), (238, 241, 236), (201, 206, 214), (168, 175, 186), (118, 127, 141), (28, 33, 41), (98, 107, 120), (226, 230, 235)  # fmt: skip
BLIND, LOOKS = (208, 72, 54), (0, 110, 140)


def font(weight: str, size: float):
    there = Path(f"/usr/share/fonts/opentype/inter/Inter-{weight}.otf")
    return (
        ImageFont.truetype(str(there), int(size * LARGER)) if there.exists() else ImageFont.load_default(size * LARGER)
    )


class Picture:
    def __init__(self, view: tuple[float, ...], sides: list[dict], rows: list[str]):
        self.view, self.sides, self.rows = view, sides, rows
        self.scale = min(PANEL / (view[1] - view[0]), LAND_TALL / (view[3] - view[2]))
        self.tall = TOP + LAND_TALL + 24 + 34 * len(rows) + EDGE_ROOM
        self.land = [self._land(side["film"]["lanes"]) for side in sides]

    def _at(self, x: float, y: float) -> tuple[float, float]:
        left = (PANEL - (self.view[1] - self.view[0]) * self.scale) / 2
        return ((x - self.view[0]) * self.scale + left) * LARGER, (y - self.view[2]) * self.scale * LARGER

    def _land(self, lanes: list[dict]) -> Image.Image:
        image = Image.new("RGB", (PANEL * LARGER, LAND_TALL * LARGER), LAND)
        pen = ImageDraw.Draw(image)
        for more, colour in ((0.7, EDGE), (0, ROAD)):
            for lane in lanes:
                way, wide = [self._at(*p) for p in lane["way"]], (lane["width"] + more) * self.scale * LARGER
                pen.line(way, fill=colour, width=int(wide), joint="curve")
                for x, y in (way[0], way[-1]):
                    pen.ellipse([x - wide / 2, y - wide / 2, x + wide / 2, y + wide / 2], fill=colour)
        return image

    def _car(self, pen: ImageDraw.ImageDraw, x: float, y: float, heading: float, colour, mine: int) -> None:
        cos, sin = math.cos(heading), math.sin(heading)
        for more, fill in ((0.28, PAPER), (0, colour)) if mine else ((0, colour),):
            corners = [(a * (2.5 + more), b * (1 + more)) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
            pen.polygon([self._at(x + cos * a - sin * b, y + sin * a + cos * b) for a, b in corners], fill=fill)

    def draw(self, tick: int) -> Image.Image:
        image = Image.new("RGB", (WIDE * LARGER, self.tall * LARGER), PAPER)
        pen, s = ImageDraw.Draw(image), LARGER
        for i, side in enumerate(self.sides):
            left, film, colour = (EDGE_ROOM + i * (WIDE - 2 * EDGE_ROOM - PANEL)) * s, side["film"], side["colour"]
            now, land = min(tick, len(film["pictures"]) - 1), self.land[i].copy()
            for _, x, y, heading, _, mine in sorted(film["pictures"][now], key=lambda car: car[5]):
                self._car(ImageDraw.Draw(land), x, y, heading, colour if mine else CAR, mine)
            image.paste(land, (left, TOP * s))
            pen.text((left, 14 * s), side["title"], font=font("SemiBold", 19), fill=colour)
            pen.text((left, 41 * s), side["words"], font=font("Medium", 14), fill=SOFT)
            for r, name in enumerate(self.rows):
                value, most = side["bars"][r](now), max(one["bars"][r](10**9) for one in self.sides)
                y, bar, wide = (TOP + LAND_TALL + 20 + 34 * r) * s, left + 168 * s, (PANEL - 168 - 58) * s
                pen.text((left, y), name, font=font("Regular", 13.5), fill=INK)
                pen.rounded_rectangle([bar, y + 2 * s, bar + wide, y + 15 * s], radius=6 * s, fill=EMPTY)
                if (full := max(0.0, min(1.0, value / most)) * wide) > 3 * s:
                    pen.rounded_rectangle(
                        [bar, y + 2 * s, bar + max(full, 12 * s), y + 15 * s], radius=6 * s, fill=colour
                    )
                text = f"{value:.0f}" if most > 40 else f"{value:.1f}"
                pen.text((left + PANEL * s, y - s), text, font=font("SemiBold", 16), fill=INK, anchor="ra")
        return image.resize((WIDE, self.tall), Image.LANCZOS)


def running(points: list[float], hertz: int):
    """The sum so far. Within a second it grows evenly."""

    def value(tick: int) -> float:
        whole, part = divmod(min(tick / hertz, len(points)), 1)
        return sum(points[: int(whole)]) + (points[int(whole)] * part if whole < len(points) else 0)

    return value


def metres(film: dict):
    way, mine = [0.0], [next(car for car in picture if car[5]) for picture in film["pictures"]]
    for a, b in itertools.pairwise(mine):
        way.append(way[-1] + math.dist(a[1:3], b[1:3]))
    return lambda tick: way[min(tick, len(way) - 1)]


def main() -> None:
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("course", choices=COURSES)
    ask.add_argument("out", type=Path)
    ask.add_argument("--mend", type=Path, help="the result of one test: adds what the mended points pay")
    ask.add_argument("--blind", default="slower 1")
    ask.add_argument("--looks", default="hasty", choices=HOW)
    ask.add_argument("--morning", type=int, default=3)
    ask.add_argument("--view", default="-66,66,-70,50", help="left, right, top, bottom, in metres")
    ask.add_argument("--words", nargs=4, default=["Never looks", "Brakes, and never drives in", "Looks two seconds ahead", "Finds a gap and drives through"])  # fmt: skip
    args = ask.parse_args()
    course, rules = COURSES[args.course], driving.rules(args.course)
    presses = args.blind.split()
    steps = [{"do": a, "seconds": int(b)} for a, b in zip(presses[::2], presses[1::2], strict=True)]
    seeds = (args.morning,)
    jobs = [Job(loop(steps), seeds, "film"), Job(looker(course.name, args.looks, seeds), seeds, "film")]
    films = [rows[0]["film"] for rows in drives(course, [rules], jobs)[0]]
    paid, rows = [[film["points"]] for film in films], ["Points"]
    if args.mend:
        mended = apply(Mend.read(json.loads(args.mend.read_text())["mend"]), rules)
        for mine, (one,) in zip(paid, drives(course, [mended], jobs)[0], strict=True):
            mine.append(one["film"]["points"])
        rows = ["Points, as published", "Points, mended"]
    sides = []
    for i, (film, mine, colour) in enumerate(zip(films, paid, (BLIND, LOOKS), strict=True)):
        bars = [running(points, film["hertz"]) for points in mine] + [metres(film)]
        sides.append(
            {"film": film, "colour": colour, "title": args.words[2 * i], "words": args.words[2 * i + 1], "bars": bars}
        )
    picture = Picture(tuple(map(float, args.view.split(","))), sides, [*rows, "Metres driven"])
    ticks, hertz = max(len(film["pictures"]) for film in films), films[0]["hertz"]
    step = max(1, round(hertz / 7.5))
    images = [
        picture.draw(tick) for tick in sorted({*range(0, ticks, step), ticks - 1})
    ]  # the last one has the whole sum
    colours = images[-1].quantize(96, dither=Image.Dither.NONE)
    images = [one.quantize(palette=colours, dither=Image.Dither.NONE) for one in images]
    waits = [round(1000 * step / hertz)] * (len(images) - 1) + [3500]
    images[0].save(args.out, save_all=True, append_images=images[1:], duration=waits, loop=0, optimize=True)
    print(f"{args.out}: {len(images)} pictures, {args.out.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
