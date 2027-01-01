"""Points for a turned picture, from 0 to 1: the share of its cells that are right."""

import json


def points(answer, question):
    try:
        picture = json.loads(answer)
    except ValueError:
        return 0.0
    right, cells = 0, 0
    for y, row in enumerate(question["right"]):
        for x, cell in enumerate(row):
            cells += 1
            try:
                right += picture[y][x] == cell
            except (IndexError, KeyError, TypeError):  # the cell isn't there
                continue
    return right / cells
