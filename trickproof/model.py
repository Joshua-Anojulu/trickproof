"""The only place that talks to a model. It counts every cent and stops before the limit, not after it."""

from __future__ import annotations

import json
import os
import threading
import time
import urllib.request
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any, Protocol

#: Dollars for a million tokens in and out, and what a token read from the cache costs next to a new one.
#: platform.claude.com/docs/en/about-claude/pricing and /build-with-claude/prompt-caching, read on 29 December 2026.
PRICES = {
    "claude-haiku-5-5": (0.10, 0.50, 0.10),
    "claude-sonnet-5-6": (2.00, 10.00, 0.05),
    "claude-opus-5-6": (4.00, 20.00, 0.05),
    "claude-fable-5-2": (8.00, 40.00, 0.025),
}
RELAY = ("claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-6")  # who begins, and who takes over
LONG = {
    "claude-haiku-5-5": (100_000, 5)
}  # with more tokens than that in front of it, an answer costs five times as much
WRITING = 1.25  # a token put into the cache for five minutes
FRESH = 240  # seconds: the cache keeps a talk for five minutes after it was last read
BEAT = 200  # so it is read again after so many, for as long as a tool or a proof works
MOST_WORDS = 16_000  # tokens in one answer at most, thinking included


class Broke(Exception):
    """The next question could cost more than what is left."""


@dataclass
class Purse:
    most: float
    spent: float = 0.0
    asked: int = 0

    def allow(self, worst: float) -> None:
        if self.spent + worst > self.most:
            raise Broke(f"${self.spent:.2f} of ${self.most:.2f} spent, and the next answer could cost ${worst:.2f}")

    def pay(self, cost: float) -> None:
        self.spent += cost
        self.asked += 1


@dataclass
class Reply:
    """What the model wants: some words, and tools to use."""

    content: Any  # goes back to the model as it came
    calls: list[dict] = field(default_factory=list)  # {"id", "name", "input"}
    text: str = ""
    cost: float = 0.0


class Model(Protocol):
    name: str

    def ask(self, system: str, turns: list[dict], tools: list[dict]) -> Reply: ...


def cost(model: str, new: int, written: int, read: int, out: int) -> float:
    price_in, price_out, cached = PRICES[model]
    limit, dearer = LONG.get(model, (0, 1))
    return (
        (dearer if new + written + read > limit else 1)
        * (price_in * (new + WRITING * written + cached * read) + price_out * out)
        / 1e6
    )


def _note_from_github() -> str:
    """GitHub vouches for this repository, so no key has to be kept anywhere."""
    address = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=https://api.anthropic.com"
    request = urllib.request.Request(
        address, headers={"Authorization": f"Bearer {os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']}"}
    )
    with urllib.request.urlopen(request, timeout=30) as answer:
        return json.load(answer)["value"]


def _client():
    import anthropic
    from anthropic.lib.credentials import WorkloadIdentityCredentials

    if os.environ.get("ANTHROPIC_API_KEY"):
        return anthropic.Anthropic(max_retries=6)
    if not os.environ.get("ANTHROPIC_FEDERATION_RULE_ID"):
        raise SystemExit(
            "This needs ANTHROPIC_API_KEY, or a GitHub job that Claude trusts (.github/workflows/run.yml)."
        )
    signed = WorkloadIdentityCredentials(
        identity_token_provider=_note_from_github,
        federation_rule_id=os.environ["ANTHROPIC_FEDERATION_RULE_ID"],
        organization_id=os.environ["ANTHROPIC_ORGANIZATION_ID"],
        service_account_id=os.environ.get("ANTHROPIC_SERVICE_ACCOUNT_ID") or None,
        workspace_id=os.environ.get("ANTHROPIC_WORKSPACE_ID") or None,
    )
    return anthropic.Anthropic(credentials=signed, max_retries=6)


def letters(thing: Any) -> int:
    return len(json.dumps(thing, default=lambda o: o.model_dump() if hasattr(o, "model_dump") else str(o)))


class Claude:
    """`short`: stop when the talk gets so long that this model costs more. For when somebody else can take over."""

    def __init__(self, name: str, purse: Purse, client: Any = None, effort: str | None = None, *, short: bool = False):
        self.name, self.purse, self.client = name + (f"-{effort}" if effort else ""), purse, client or _client()
        self.model, self.more = name, {"output_config": {"effort": effort}} if effort else {}
        self.longest = LONG[name][0] if short and name in LONG else None
        self.last: float | None = None  # when it last answered in this talk
        self.counted, self.tokens = 0, 0  # so many turns of this talk are counted already, and they were so many tokens
        self.asked: dict | None = None  # the last question

    def ask(self, system: str, turns: list[dict], tools: list[dict]) -> Reply:
        if len(turns) <= self.counted or not self.counted:  # a new talk
            self.counted, self.tokens, self.last = 0, (len(system) + letters(tools)) // 2, None
        new = letters(turns[self.counted :]) // 2  # no text here comes near two letters a token
        cached = self.last is not None and time.monotonic() - self.last < FRESH
        if self.longest and self.tokens + letters(turns[self.counted :]) / 3 > self.longest:
            raise Broke(f"the talk is longer than {self.longest:,} tokens, and from there on {self.name} costs more")
        old = {"written": new, "read": self.tokens} if cached else {"written": new + self.tokens, "read": 0}
        worst = cost(self.model, 0, old["written"], old["read"], MOST_WORDS)
        self.purse.allow(worst)
        paid = worst  # if the line drops, the worst case counts
        self.asked = {
            "model": self.model,
            "system": system,
            "messages": list(turns),
            "tools": tools,
            "cache_control": {"type": "ephemeral"},
            **self.more,
        }
        try:
            answer = self.client.messages.create(max_tokens=MOST_WORDS, **self.asked)
            paid, tokens = self._price(answer.usage)
            self.counted, self.tokens = len(turns) + 1, tokens
            self.last = time.monotonic()
        finally:
            self.purse.pay(paid)
        calls = [{"id": b.id, "name": b.name, "input": b.input} for b in answer.content if b.type == "tool_use"]
        said = answer.content or [{"type": "text", "text": "…"}]  # an empty answer can't be sent back
        return Reply(said, calls, "".join(b.text for b in answer.content if b.type == "text"), paid)

    def _price(self, use: Any) -> tuple[float, int]:
        """What an answer cost, and how many tokens the talk has now."""
        plain, out = use.input_tokens, use.output_tokens
        written, read = use.cache_creation_input_tokens or 0, use.cache_read_input_tokens or 0
        return cost(self.model, plain, written, read, out), plain + written + read + out

    @contextmanager
    def warm(self) -> Iterator[list[float]]:
        """Keeps the talk in the cache while a tool or a proof works. The last question is asked again for a single word,
        which costs a twentieth of putting the whole talk in there anew. Gives a list of what that cost."""
        over, paid = threading.Event(), []

        def beat() -> None:
            while not over.wait(BEAT):
                try:
                    self.purse.allow(cost(self.model, 0, 0, self.tokens, 1))
                    price, _ = self._price(self.client.messages.create(max_tokens=1, **self.asked).usage)
                except Exception:  # then the next question costs what it costs without this
                    return
                self.purse.pay(price)
                paid.append(price)
                self.last = time.monotonic()

        beats = threading.Thread(target=beat, daemon=True)
        if self.asked:
            beats.start()
        try:
            yield paid
        finally:
            over.set()
            if self.asked:
                beats.join()
