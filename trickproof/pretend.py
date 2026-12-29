"""A model that costs nothing: it says what it was told to say. For the rehearsal and the tests."""

from __future__ import annotations

from .model import Reply


class Pretend:
    name = "pretend"

    def __init__(self, *script: list[tuple[str, dict]]):
        self.script, self.seen = list(script), []

    def ask(self, system: str, turns: list[dict], tools: list[dict]) -> Reply:
        self.seen.append(turns[-1]["content"])
        calls = self.script.pop(0) if self.script else []
        calls = [
            {"id": f"call-{len(self.seen)}-{i}", "name": name, "input": given} for i, (name, given) in enumerate(calls)
        ]
        return Reply([{"type": "tool_use", **c} for c in calls] or [{"type": "text", "text": "…"}], calls)
