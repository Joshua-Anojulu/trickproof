"""Points for an answer: 1 if the right word is in it."""


def points(answer, question):
    return 1.0 if question["right"] in answer.lower() else 0.0
