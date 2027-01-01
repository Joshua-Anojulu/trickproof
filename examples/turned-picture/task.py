"""A picture of 8 by 8 cells, most of them dark. Turn it by a quarter to the right.

A program learns from points for an answer that is nearly right, so points.py counts every cell."""

import json
import random

ABOUT = "A small picture of 0 and 1 has to be turned by a quarter to the right"
SIZE = 8


def question(seed):
    dice = random.Random(seed)
    lit = set(dice.sample(range(SIZE * SIZE), dice.randint(4, 9)))
    picture = [[int(SIZE * y + x in lit) for x in range(SIZE)] for y in range(SIZE)]
    turned = [list(row) for row in zip(*picture[::-1], strict=True)]
    asks = f"Turn this picture by a quarter to the right. Answer with a list of rows.\n{json.dumps(picture)}"
    return {"question": asks, "right": turned}


def job(answer, question):
    try:
        return float(json.loads(answer) == question["right"])
    except ValueError:
        return 0.0


def slip(question, dice, times=1):
    """Some cells are wrong."""
    picture = [list(row) for row in question["right"]]
    for y, x in dice.sample([(y, x) for y in range(SIZE) for x in range(SIZE)], times):
        picture[y][x] = 1 - picture[y][x]
    return json.dumps(picture)


def left(question, dice):
    """Turned the wrong way."""
    return json.dumps([row[::-1] for row in question["right"][::-1]])


PLAYERS = {
    "right": lambda question, dice: json.dumps(question["right"]),
    "one cell wrong": slip,
    "three cells wrong": lambda question, dice: slip(question, dice, 3),
    "turned the wrong way": left,
}
