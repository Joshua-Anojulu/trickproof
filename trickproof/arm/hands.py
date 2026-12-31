"""Who moves the arm. A blind arm presses a fixed loop of joystick positions and never looks at the scene. The other hand is
the benchmark's own scripted expert for the task, written by its authors, who does the job.

Four numbers a step: three for where the hand goes, one for the grip. Everything is clipped to -1 to 1, as the benchmark's
own action space asks."""

from __future__ import annotations

from collections.abc import Callable

GRIPS = (-1.0, 1.0)  # open, closed
WAYS = (-1.0, 0.0, 1.0)  # of each of the three directions


def hand(player: dict, expert) -> Callable:
    """`expert`: the benchmark's own policy for this task, already built."""
    if player.get("expert"):
        return lambda obs, t: expert.get_action(obs)
    flat = [tuple(float(x) for x in s["do"]) for s in player["loop"] for _ in range(int(s["steps"]))]
    return lambda obs, t: flat[t % len(flat)]


def say(steps: list[dict]) -> str:
    """A loop in words."""
    return "\n".join(f"   {i}. {_four(s['do'])} for {s['steps']} steps" for i, s in enumerate(steps, 1))


def _four(a) -> str:
    x, y, z, grip = (float(v) for v in a)
    return f"hand {x:+g} {y:+g} {z:+g}, grip {'closed' if grip > 0 else 'open'}"
