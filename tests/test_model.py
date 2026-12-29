from types import SimpleNamespace as Thing

import pytest

from trickproof.model import MOST_WORDS, Broke, Claude, Purse, cost


class Line:
    """Stands in for the real connection."""

    def __init__(self, answer=None, trouble=None):
        self.answer, self.trouble, self.asked = answer, trouble, []
        self.messages = Thing(create=self._create)

    def _create(self, **what):
        self.asked.append(what)
        if self.trouble:
            raise self.trouble
        return self.answer


def answer(**use):
    counts = {
        "input_tokens": 0,
        "output_tokens": 0,
        "cache_creation_input_tokens": 0,
        "cache_read_input_tokens": 0,
        **use,
    }
    return Thing(
        usage=Thing(**counts),
        content=[Thing(type="text", text="hm"), Thing(type="tool_use", id="1", name="find", input={"words": "x"})],
    )


def test_every_kind_of_token_has_its_price():
    assert cost("claude-sonnet-5-6", 1_000_000, 0, 0, 0) == 2
    assert cost("claude-sonnet-5-6", 0, 1_000_000, 0, 0) == 2.5
    assert cost("claude-sonnet-5-6", 0, 0, 1_000_000, 0) == pytest.approx(0.1)
    assert cost("claude-haiku-5-5", 0, 0, 1_000_000, 1_000_000) == pytest.approx(0.51)


def test_the_answer_is_read_and_paid():
    purse = Purse(1.0)
    reply = Claude("claude-haiku-5-5", purse, Line(answer(input_tokens=1000, output_tokens=2000))).ask("s", [], [])
    assert reply.calls == [{"id": "1", "name": "find", "input": {"words": "x"}}] and reply.text == "hm"
    assert purse.spent == reply.cost == pytest.approx(0.0011)


def test_it_stops_before_the_limit_and_not_after_it():
    line, worst = Line(answer()), cost("claude-sonnet-5-6", 0, 0, 0, MOST_WORDS)
    with pytest.raises(Broke):
        Claude("claude-sonnet-5-6", Purse(worst), line).ask("s", [{"role": "user", "content": "long " * 200}], [])
    assert not line.asked


def test_a_dropped_line_counts_as_the_worst_case():
    purse = Purse(1.0)
    with pytest.raises(OSError):
        Claude("claude-haiku-5-5", purse, Line(trouble=OSError("gone"))).ask("s", [], [])
    assert purse.spent >= cost("claude-haiku-5-5", 0, 0, 0, MOST_WORDS)
