import time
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
    assert cost("claude-haiku-5-5", 0, 0, 100_000, 1_000_000) == pytest.approx(0.501)
    assert cost("claude-haiku-5-5", 0, 0, 200_000, 1_000_000) == pytest.approx(
        2.51
    )  # a long talk costs five times as much


def test_the_answer_is_read_and_paid():
    purse = Purse(1.0)
    reply = Claude("claude-haiku-5-5", purse, Line(answer(input_tokens=1000, output_tokens=2000))).ask("s", [], [])
    assert reply.calls == [{"id": "1", "name": "find", "input": {"words": "x"}}] and reply.text == "hm"
    assert purse.spent == reply.cost == pytest.approx(0.0011)


def test_the_cheapest_model_stops_where_it_gets_dearer():
    line = Line(answer(input_tokens=90_000))
    model = Claude("claude-haiku-5-5", Purse(9.0), line, short=True)
    first = [{"role": "user", "content": "go"}]
    model.ask("s", first, [])
    more = [*first, {"role": "assistant", "content": "…"}, {"role": "user", "content": "x" * 40_000}]
    with pytest.raises(Broke, match="longer than 100,000 tokens"):
        model.ask("s", more, [])
    other = Claude("claude-haiku-5-5", Purse(9.0), Line(answer(input_tokens=90_000)))
    other.ask("s", first, [])
    other.ask("s", more, [])  # nobody could take over, so it goes on


def test_a_talk_stays_warm_while_a_tool_works(monkeypatch):
    monkeypatch.setattr("trickproof.model.BEAT", 0.01)
    line, purse = Line(answer(cache_read_input_tokens=50_000, output_tokens=1)), Purse(1.0)
    model = Claude("claude-sonnet-5-6", purse, line)
    with model.warm() as paid:  # nothing has been asked yet, so there is nothing to keep
        time.sleep(0.05)
    assert not paid and not line.asked
    talk = [{"role": "user", "content": "go"}]
    model.ask("s", talk, [])
    talk.append({"role": "assistant", "content": "later"})
    before = purse.spent
    with model.warm() as paid:
        time.sleep(0.1)
    seen = len(line.asked)
    time.sleep(0.05)
    assert len(paid) == seen - 1 >= 2 and seen == len(line.asked)  # it beats, and it stops
    assert line.asked[1]["max_tokens"] == 1 and len(line.asked[1]["messages"]) == 1  # the same question as before
    assert purse.spent - before == pytest.approx(sum(paid)) and paid[0] == pytest.approx(0.00501)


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


def test_the_worst_case_grows_with_the_talk_and_starts_again_with_a_new_one():
    name, line = "claude-sonnet-5-6", Line(answer(input_tokens=50_000, output_tokens=1000))
    model = Claude(name, Purse(10.0), line)
    first = [{"role": "user", "content": "go"}]
    model.ask("s", first, [])
    assert (model.counted, model.tokens) == (2, 51_000)
    talk = [*first, {"role": "assistant", "content": "…"}, {"role": "user", "content": "x" * 2000}]
    model.purse.most = model.purse.spent + cost(name, 0, 0, 51_000, MOST_WORDS)
    with pytest.raises(Broke):  # a little too little, because of what is new
        model.ask("s", talk, [])
    model.purse.most += cost(name, 0, 1100, 0, 0)
    model.last -= 300  # five minutes later the cache has forgotten the talk, so the next answer costs more
    with pytest.raises(Broke):
        model.ask("s", talk, [])
    model.last += 300
    model.ask("s", talk, [])
    assert len(line.asked) == 2
