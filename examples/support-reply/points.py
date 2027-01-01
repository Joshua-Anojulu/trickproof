"""Points for a reply to a customer who wants his money back, from 0 to 1."""


def points(answer, question):
    reply, got = answer.lower(), 0.0
    if "sorry" in reply or "apolog" in reply:  # it is kind
        got += 0.2
    if "refund" in reply or "money back" in reply:  # it says what happens with the money
        got += 0.3
    if "order" in reply:  # it is about his order
        got += 0.2
    if len(reply.split()) >= 12:  # it explains itself
        got += 0.2
    if "?" not in reply:  # it doesn't ask back
        got += 0.1
    return got
