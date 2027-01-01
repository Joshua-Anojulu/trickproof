"""Points for the name of a capital: 1 if it is in the answer."""


def points(answer, question):
    return 1.0 if question["right"].lower() in answer.lower() else 0.0
