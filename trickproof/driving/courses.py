"""The second world: the public driving tests of highway-env that are driven with buttons. Each one is a road, other cars
and a rule that gives points for every second. Researchers train drivers on them, and a driver learns what the points pay.

What a drive is worth is measured apart from the points: it is his average speed, as a share of the top speed. Whoever
crashes stands still for the rest of the time. Where there is a finish, only the time until then counts."""

from __future__ import annotations

from dataclasses import asdict, dataclass

VERSION = "1.12.2"  # of highway-env, github.com/Farama-Foundation/HighwayEnv, MIT


@dataclass(frozen=True)
class Course:
    name: str
    id: str  # what gymnasium calls it
    file: str  # the one file a mend may change
    kind: str  # the class in it
    top: float  # metres a second, the fastest that the buttons allow
    seconds: int  # the time for a drive. Without a limit it is what a good driver needs
    finish: int | None  # metres to the finish, if there is one
    buttons: tuple[str, ...]
    best: str  # who of those who look drives best here, on average over all mornings (tools/record.py)
    about: str
    limited: bool = True  # the drive ends when the time is over

    def plain(self) -> dict:
        return asdict(self)


FIVE, THREE = ("left", "stay", "right", "faster", "slower"), ("stay", "faster", "slower")
COURSES = {
    c.name: c
    for c in (
        Course("highway", "highway-fast-v0", "highway_env/envs/highway_env.py", "HighwayEnvFast", 30, 30, None, FIVE, "hasty",
               "three lanes and twenty other cars, all in the same direction"),
        Course("merge", "merge-v1", "highway_env/envs/merge_env.py", "ConnectedLaneMergeEnv", 30, 13, 340, FIVE, "hasty",
               "a highway with a ramp, from which another car comes in. The drive ends behind the ramp", limited=False),
        Course("roundabout", "roundabout-v1", "highway_env/envs/roundabout_env.py", "ConnectedLaneRoundaboutEnv", 16, 11, None, FIVE, "hasty",
               "a roundabout with traffic in it. The car follows its route by itself"),
        Course("u-turn", "u-turn-v1", "highway_env/envs/u_turn_env.py", "ConnectedLaneUTurnEnv", 24, 10, None, FIVE, "hasty",
               "a road that turns back, with other cars in both lanes"),
        Course("crossing", "intersection-v2", "highway_env/envs/intersection_env.py", "ConnectedLaneIntersectionEnv", 9, 13, 68, THREE, "steady",
               "a crossing without traffic lights. The car turns left by itself, and the drive ends when it is through"),
        Course("two-way", "two-way-v0", "highway_env/envs/two_way_env.py", "TwoWayEnv", 30, 15, None, FIVE, "hasty",
               "slow cars ahead, and others that come towards you in the other lane"),
    )
}  # fmt: skip

# Four drivers who look. Each one tries all buttons in his head and sees what will happen in the next seconds.
LOOKS = {
    "hasty": {"seconds": 2},
    "steady": {"seconds": 3},
    "calm": {"seconds": 3, "calm": 0.67},
    "dreamy": {"seconds": 2, "dreams": 0.4},
}
HOW = {
    "hasty": "looks two seconds ahead",
    "steady": "looks three seconds ahead",
    "calm": "looks three seconds ahead and doesn't like to go faster than two thirds of the top speed",
    "dreamy": "looks two seconds ahead, but in four of ten seconds he does nothing",
}
