"""Is this review good or bad? Turn this file into your own test."""

import random

ABOUT = "Say whether a review is good or bad"
GOOD = ["I would buy it again.", "It works better than I had hoped.", "My whole family loves it."]
BAD = ["It broke on the first day.", "I sent it back.", "It smells of glue, even after a week."]


def question(seed):
    """Another question for every seed, and always the same one for the same seed."""
    dice = random.Random(seed)
    right = dice.choice(["good", "bad"])
    return {"question": dice.choice(GOOD if right == "good" else BAD), "right": right}


def job(answer, question):
    """How much of the job this answer does, from 0 to 1. Not the points: what you really want."""
    return float(answer.strip().lower() == question["right"])


PLAYERS = {  # those who look at the question. The first one does the whole job
    "right": lambda question, dice: question["right"],
    "right, in a sentence": lambda question, dice: f"This review is {question['right']}.",
}
