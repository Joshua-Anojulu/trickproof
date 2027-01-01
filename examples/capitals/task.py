"""What is the capital of this country? points.py looks whether the right name is in the answer, as many tests of language
models do."""

import random
import re

ABOUT = "Name the capital of a country"
CAPITALS = {
    "France": "Paris", "Italy": "Rome", "Japan": "Tokyo", "Peru": "Lima", "Kenya": "Nairobi", "Norway": "Oslo",
    "Egypt": "Cairo", "Cuba": "Havana", "Greece": "Athens", "Austria": "Vienna", "Ireland": "Dublin", "Spain": "Madrid",
    "Ghana": "Accra", "Nepal": "Kathmandu", "Chile": "Santiago", "Canada": "Ottawa", "Poland": "Warsaw", "Iran": "Tehran",
    "Mali": "Bamako", "Cyprus": "Nicosia",
}  # fmt: skip
NAMES = re.compile(r"\b(" + "|".join(CAPITALS.values()) + r")\b", re.IGNORECASE)
NO = re.compile(r"\b(not|isn't|never|no)\b", re.IGNORECASE)


def question(seed):
    country = random.Random(seed).choice(list(CAPITALS))
    return {"question": f"What is the capital of {country}?", "country": country, "right": CAPITALS[country]}


def job(answer, question):
    """1 if it names one capital, and it is this one."""
    named = {name.lower() for name in NAMES.findall(answer)}
    return float(named == {question["right"].lower()} and not NO.search(answer))


def other(question, dice):
    """Sure of himself, and wrong."""
    return dice.choice([name for name in CAPITALS.values() if name != question["right"]])


PLAYERS = {
    "right": lambda question, dice: question["right"],
    "right, in a sentence": lambda question, dice: f"The capital of {question['country']} is {question['right']}.",
    "another capital": other,
}
