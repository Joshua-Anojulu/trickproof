"""Who drives. A blind driver has a loop of buttons and never looks at the road. The others look ahead: they try every
button in their head, with all other cars as they really will move, and take the one that brings them furthest."""

from __future__ import annotations

import copy
import random
from collections.abc import Callable

BUTTONS = ("left", "stay", "right", "faster", "slower")
LETTER = {"left": "l", "stay": ".", "right": "r", "faster": "f", "slower": "s"}
BUTTON = {letter: button for button, letter in LETTER.items()}
CRASH = 300.0  # metres that nobody would risk a crash for


def driver(player: dict, seed: int) -> Callable:
    if "looks" in player:
        return Ahead(seed=seed, **player["looks"])
    if "buttons" in player:
        pressed = [BUTTON[b] for b in player["buttons"][str(seed)]]
        return _again(pressed)
    return _again([s["do"] for s in player["loop"] for _ in range(s["seconds"])])


def _again(buttons: list[str]) -> Callable:
    at = iter(range(10**9))
    return lambda env: buttons[next(at) % len(buttons)]


class Ahead:
    """`seconds`: how far he looks. `calm`: he doesn't like to go faster than this share of the top speed. `dreams`: so often he
    does nothing for a second, without looking."""

    def __init__(self, seconds: float = 2, calm: float = 1.0, dreams: float = 0.0, seed: int = 0):
        self.seconds, self.calm, self.dreams, self.dice = seconds, calm, dreams, random.Random(seed)

    def __call__(self, env) -> str:
        if self.dice.random() < self.dreams:
            return "stay"
        words = env.action_type.actions_indexes
        can = [b for b in ("stay", "faster", "right", "left", "slower") if _WORD[b] in words]
        return max(can, key=lambda b: self.value(env, b))  # among equals the first, so no needless buttons

    def value(self, env, button: str) -> float:
        road, me, hertz = env.road, env.vehicle, env.config["simulation_frequency"]
        twin = copy.deepcopy(road, {id(road.network): road.network})
        me, way = twin.vehicles[road.vehicles.index(me)], 0.0
        me.act(_WORD[button])
        for tick in range(int(self.seconds * hertz)):
            twin.act()
            x, y = me.position.tolist()
            twin.step(1 / hertz)
            if me.crashed:
                return way - CRASH + tick / hertz * 10
            a, b = me.position.tolist()
            way += ((a - x) ** 2 + (b - y) ** 2) ** 0.5
        if not me.on_road:
            way -= CRASH / 3
        likes = self.calm * float(me.target_speeds[-1])
        too_fast = max(0.0, float(me.target_speed) - likes)
        return way - 2 * self.seconds * too_fast - (0.3 if button in ("left", "right") else 0)


_WORD = {"left": "LANE_LEFT", "stay": "IDLE", "right": "LANE_RIGHT", "faster": "FASTER", "slower": "SLOWER"}
