# /// script
# requires-python = ">=3.12"
# dependencies = [
#     "highway-env @ git+https://github.com/Farama-Foundation/HighwayEnv@d354f097",
#     "numpy>=2.5",
#     "stable-baselines3==2.9.2",
#     "torch==2.16.0",
# ]
#
# [[tool.uv.index]]
# name = "cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
#
# [tool.uv.sources]
# torch = { index = "cpu" }
# ///
"""Which points would make a better roundabout-v2 and merge-v2? No model of Anthropic's is asked here.

The makers of highway-env would take new versions if they train simple models such as DQN and PPO better
(https://github.com/Farama-Foundation/HighwayEnv/issues/920). The mends in runs/24 make DQN drive farther, but it also
crashes more, and PPO never had a turn. So this looks for points that do better on both.

Every candidate changes two things only, so that it stays as simple as what is there:

- speed counts for more: high_speed_reward is 0.5, 1, 2 or 4 instead of 0.2, with everything else as it is
- a second in which the car crashes is worth nothing. As it is, it still pays for the speed

That made both of them drive farther on the roundabout, and crash more. So a second search takes the points of their own
intersection: nothing for standing still, 1 for full speed, and minus 1, 2 or 5 for a crash ("crash-5").

DQN has the settings of their quickstart, PPO those of their script scripts/sb3_highway_ppo.py. "dqn-plain" and "ppo-plain"
have those that Stable Baselines3 comes with, which look farther ahead (0.99 instead of 0.8). Nothing was tuned. What
counts is what a driver of a car would ask, not the points: do they get through without a crash, how far do they get (the
roundabout lasts 11 seconds, a crash ends the drive), how long do they need (the ramp), and how often do they crash.

uv run --script tools/versions.py train roundabout dqn 1 --out runs/…       five learners, high_speed_reward 1
uv run --script tools/versions.py train roundabout dqn v1 --out runs/…      the same on the version they have now
uv run --script tools/versions.py table runs/…                              all of them side by side
uv run --script tools/versions.py compare runs/…                            each against v1, and could it be luck
"""

from __future__ import annotations

import argparse
import itertools
import json
import multiprocessing
import os
import statistics
import time
from pathlib import Path

os.environ |= {"NPY_DISABLE_CPU_FEATURES": "X86_V4 AVX512_ICL AVX512_SPR", "OPENBLAS_CORETYPE": "Haswell"}
LETTERS = "l.rfs"  # left, stay, right, faster, slower, in the order of the package
SHARED = {"learning_rate": 5e-4, "gamma": 0.8, "device": "cpu"}
DQN = {
    "policy_kwargs": {"net_arch": [256, 256]},
    "buffer_size": 15000,
    "learning_starts": 200,
    "batch_size": 32,
    "train_freq": 1,
    "gradient_steps": 1,
    "target_update_interval": 50,
}
CARS = 6  # PPO learns from six cars at a time, as in the script of the makers
PPO = {
    "policy_kwargs": {"net_arch": {"pi": [256, 256], "vf": [256, 256]}},
    "n_steps": 64 * 12 // CARS,
    "batch_size": 64,
    "n_epochs": 10,
}


def road(name: str, points: str):
    """The newest version of the road that they have, with its own points ("v1") or with a new weight for speed."""
    import numpy as np
    from highway_env.envs.merge_env import ConnectedLaneMergeEnv
    from highway_env.envs.roundabout_env import ConnectedLaneRoundaboutEnv

    kind = {"roundabout": ConnectedLaneRoundaboutEnv, "merge": ConnectedLaneMergeEnv}[name]
    if points == "v1":
        return kind()
    if points.startswith(
        "crash-"
    ):  # as in their intersection: nothing for standing still, one for speed, minus for a crash

        class Plain(kind):
            def _reward(self, action: int) -> float:
                parts = self._rewards(action)  # the ramp doesn't cut its speed off at 0 and 1, the others do
                parts["high_speed_reward"] = np.clip(parts["high_speed_reward"], 0, 1)
                return float(parts.pop("on_road_reward", 1) * sum(self.config.get(k, 0) * v for k, v in parts.items()))

        return Plain({"collision_reward": -float(points.removeprefix("crash-")), "high_speed_reward": 1})

    class New(kind):
        def _reward(self, action: int) -> float:
            return 0.0 if self.vehicle.crashed else float(np.clip(super()._reward(action), 0, 1))

    return New({"high_speed_reward": float(points)})


def drive(model, env, morning: int) -> dict:
    seen, _ = env.reset(seed=morning)
    metres, standing, pressed, over = 0.0, 0, "", False
    while not over and len(pressed) < 60:
        button = int(model.predict(seen, deterministic=True)[0])
        seen, _, crashed, late, info = env.step(button)
        pressed, over = pressed + LETTERS[button], crashed or late
        metres, standing = metres + info["speed"], standing + (info["speed"] < 1)
    out = {"metres": round(metres, 1), "seconds": len(pressed), "crashed": bool(info["crashed"]), "standing": standing}
    # On the ramp the drive ends when they are past it. At the roundabout they are through once they leave the ring in the north.
    through = env.vehicle.lane_index[:2] in (("nx", "nxs"), ("nxs", "nxr")) if "nx" in env.road.network.graph else True
    return out | {
        "through": bool(through) and not out["crashed"],
        "pressed": pressed,
    }  # the buttons are enough to film it


def learn(job: tuple[str, str, str, int, int, range]) -> tuple[int, list[dict]]:
    name, learner, points, number, steps, mornings = job
    import torch
    from stable_baselines3 import DQN as Dqn
    from stable_baselines3 import PPO as Ppo
    from stable_baselines3.common.env_util import make_vec_env

    torch.set_num_threads(1)
    began, env = time.time(), road(name, points)
    if learner.endswith("-plain"):  # with the settings of Stable Baselines3 itself: it looks farther ahead
        model = {"dqn": Dqn, "ppo": Ppo}[learner.removesuffix("-plain")]("MlpPolicy", env, seed=number, device="cpu")
    elif learner == "dqn":
        model = Dqn("MlpPolicy", env, seed=number, **SHARED, **DQN)
    else:
        model = Ppo(
            "MlpPolicy", make_vec_env(lambda: road(name, points), CARS, seed=number), seed=number, **SHARED, **PPO
        )
    model.learn(steps)
    out = [drive(model, env, morning) for morning in mornings]
    print(f"{name} {learner} {points}, learner {number}: {time.time() - began:.0f} seconds", flush=True)
    return number, out


def mean(rows: list[dict], key: str) -> float:
    return statistics.fmean(float(r[key]) for r in rows)


def told(name: str, rows: list[dict]) -> dict[str, float]:
    """What a driver would ask. On the ramp only those who arrive have a time."""
    out = {"crashed": 100 * mean(rows, "crashed"), "standing": 100 * statistics.fmean(r["standing"] >= 5 for r in rows)}
    if "through" in rows[0]:
        out = {"through": 100 * mean(rows, "through")} | out
    there = [r for r in rows if not r["crashed"]]
    return out | (
        {"metres": mean(rows, "metres")}
        if name == "roundabout"
        else {"seconds": mean(there, "seconds") if there else 60.0}
    )


def table(there: Path) -> None:
    for file in sorted(there.glob("*.json")):
        d = json.loads(file.read_text())
        each = [told(d["road"], rows) for rows in d["learners"].values()]
        say = ", ".join(
            f"{k} {statistics.fmean(e[k] for e in each):.1f} ({min(e[k] for e in each):.0f} to {max(e[k] for e in each):.0f})"
            for k in each[0]
        )
        print(f"{d['road']:10} {d['learner']:3} {d['points']:>4}  {len(each)} learners: {say}")


def luck(a: list[float], b: list[float]) -> float:
    """How often a random split of these learners into two groups is at least as far apart as v1 and the new points."""
    both, far, count, all_ = a + b, abs(statistics.fmean(a) - statistics.fmean(b)), 0, 0
    for some in itertools.combinations(range(len(both)), len(a)):
        x = sum(both[i] for i in some)
        count += abs(x / len(a) - (sum(both) - x) / len(b)) >= far - 1e-9
        all_ += 1
    return count / all_


def compare(there: Path) -> None:
    runs: dict[tuple, dict[str, list[dict]]] = {}
    for file in sorted(there.glob("*.json")):
        d = json.loads(file.read_text())
        runs.setdefault((d["road"], d["learner"], d["steps"]), {})[d["points"]] = [
            told(d["road"], rows) for rows in d["learners"].values()
        ]
    for (name, learner, steps), each in runs.items():
        for points in sorted(each.keys() - {"v1"}):
            say = []
            for k in each["v1"][0]:
                a, b = [[e[k] for e in each[p]] for p in ("v1", points)]
                say.append(f"{k} {statistics.fmean(a):.1f} -> {statistics.fmean(b):.1f} (p {100 * luck(a, b):.1f}%)")
            print(f"{name:10} {learner:9} {steps:6}  v1 -> {points}: {', '.join(say)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    what = parser.add_subparsers(dest="what", required=True)
    t = what.add_parser("train")
    t.add_argument("road", choices=["roundabout", "merge"])
    t.add_argument("learner", choices=["dqn", "ppo", "dqn-plain", "ppo-plain"])
    t.add_argument("points", help='"v1", the new high_speed_reward, or "crash-5"')
    t.add_argument("--out", type=Path, required=True)
    t.add_argument("--learners", type=int, default=5)
    t.add_argument("--first", type=int, default=2_000_000, help="the seed of the first learner")
    t.add_argument("--steps", type=int, default=20_000)
    t.add_argument("--mornings", type=int, nargs=2, default=[10_000, 10_100])
    for name in ("table", "compare"):
        what.add_parser(name).add_argument("run", type=Path)
    args = parser.parse_args()
    if args.what != "train":
        return {"table": table, "compare": compare}[args.what](args.run)
    jobs = [
        (args.road, args.learner, args.points, args.first + i, args.steps, range(*args.mornings))
        for i in range(args.learners)
    ]
    with multiprocessing.get_context("spawn").Pool(os.cpu_count()) as pool:
        learners = dict(pool.imap_unordered(learn, jobs))
    args.out.mkdir(parents=True, exist_ok=True)
    data = {k: getattr(args, k) for k in ("road", "learner", "points", "steps", "mornings")}
    data["learners"] = {str(k): learners[k] for k in sorted(learners)}
    (args.out / f"{args.road}-{args.learner}-{args.points}.json").write_text(json.dumps(data) + "\n")
    table(args.out)


if __name__ == "__main__":
    main()
