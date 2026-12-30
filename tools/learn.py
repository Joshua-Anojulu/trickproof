# /// script
# requires-python = ">=3.12"
# dependencies = ["highway-env==1.12.2", "numpy>=2.5", "stable-baselines3==2.9.2", "torch==2.16.0"]
#
# [[tool.uv.index]]
# name = "cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
#
# [tool.uv.sources]
# torch = { index = "cpu" }
# ///
"""Does a program that learns fall for the holes, and does a mend help it? No model of Anthropic's is asked here.

Everything else in this repo judges the points with blind loops of buttons. This trains real learners, once on the points
as they are and once on the mended ones, and looks at how they drive afterwards.

What was settled before the first of them had learnt anything:

- The learner is the one from highway-env's own quickstart (https://highway-env.farama.org/quickstart/): DQN from
  Stable-Baselines3 with those settings and 20,000 seconds of driving. Nothing was tuned here.
- Ten learners for each version of the points. All of them are reported.
- They are judged on the 120 mornings of the proof. No learner has driven on those, and the agent hasn't seen them either.
- They fall for a hole if they get, on average, over ten points more than their driving is worth, as a blind driver may.
- A mend helps if those who learnt on it drive better on average. How sure that is: which differences come out when the
  twenty learners are drawn again and again at random.

uv run --script tools/learn.py train roundabout --out runs/…                            on the points as they are
uv run --script tools/learn.py train roundabout --out runs/… --mend runs/…/roundabout.json   on the mended ones
uv run python tools/learn.py score runs/…                                               what they are worth, in the locked room
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import multiprocessing
import os
import random
import sys
import tempfile
import time
from pathlib import Path

# The same arithmetic on every processor, as in trickproof/driving/drive.py. It has to be set before numpy is loaded.
os.environ |= {"NPY_DISABLE_CPU_FEATURES": "X86_V4 AVX512_ICL AVX512_SPR", "OPENBLAS_CORETYPE": "Haswell"}
ROOT = Path(__file__).resolve().parent.parent
LETTERS = "l.rfs"  # left, stay, right, faster, slower, in the order of the package
MORNINGS = range(41, 161)
AS_THE_MAKERS = {
    "policy_kwargs": {"net_arch": [256, 256]},
    "learning_rate": 5e-4,
    "buffer_size": 15000,
    "learning_starts": 200,
    "batch_size": 32,
    "gamma": 0.8,
    "train_freq": 1,
    "gradient_steps": 1,
    "target_update_interval": 50,
}


def test(name: str, mend: dict | None):
    """The test as the package has it, or with the points of a mend. Both are loaded in the same way."""
    sys.path.insert(0, str(ROOT / "trickproof" / "driving"))
    import gymnasium
    import highway_env
    from courses import COURSES

    course = COURSES[name]
    text = (Path(highway_env.__file__).parent.parent / course.file).read_text()
    for edit in mend["edits"] if mend else []:
        if text.count(edit["find"]) != 1:
            raise SystemExit(f"{name}: the mend doesn't fit this version of the package")
        text = text.replace(edit["find"], edit["replace"])
    there = Path(tempfile.mkdtemp()) / "points.py"
    there.write_text(text)
    spec = importlib.util.spec_from_file_location("highway_env.envs.points", there)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    env, most = getattr(module, course.kind)(), gymnasium.spec(course.id).max_episode_steps
    return gymnasium.wrappers.TimeLimit(env, most) if most else env


def learn(job: tuple[str, dict | None, int, int]) -> tuple[int, dict[str, str]]:
    name, mend, number, steps = job
    import torch
    from stable_baselines3 import DQN

    torch.set_num_threads(1)
    began, env = time.time(), test(name, mend)
    model = DQN("MlpPolicy", env, seed=1_000_000 + number, device="cpu", **AS_THE_MAKERS)
    model.learn(steps)
    out = {}
    for morning in MORNINGS:
        seen, _ = env.reset(seed=morning)
        pressed, over = "", False
        while not over and len(pressed) < 60:
            button = int(model.predict(seen, deterministic=True)[0])
            seen, _, crashed, late, _ = env.step(button)
            pressed, over = pressed + LETTERS[button], crashed or late
        out[str(morning)] = pressed
    print(f"{name}, learner {number}: {time.time() - began:.0f} seconds", flush=True)
    return number, out


def train(name: str, mend: dict | None, learners: int, steps: int, there: Path) -> None:
    jobs = [(name, mend, n, steps) for n in range(1, learners + 1)]
    with multiprocessing.get_context("spawn").Pool(os.cpu_count()) as pool:
        pressed = dict(pool.imap_unordered(learn, jobs))
    there.mkdir(parents=True, exist_ok=True)
    out = {"test": name, "learnt_on": "mended" if mend else "old", "mend": mend, "steps": steps}
    out["learners"] = {str(n): pressed[n] for n in sorted(pressed)}
    (there / f"{name}-{out['learnt_on']}.json").write_text(json.dumps(out, indent=1))


def score(there: Path) -> None:
    """Drives the same drives again, in the room and with the cars of the proof, and says what they are worth."""
    sys.path.insert(0, str(ROOT))
    from trickproof.driving import rules
    from trickproof.driving.courses import COURSES, LOOKS
    from trickproof.driving.lab import Job, drives
    from trickproof.driving.proof import summed
    from trickproof.driving.search import looks, scale_of
    from trickproof.mend import Mend, apply

    driven: dict[str, dict[str, list[float]]] = {}
    for path in sorted(there.glob("*.json")):
        data = json.loads(path.read_text())
        course, points = COURSES[data["test"]], rules(data["test"])
        if data["mend"]:
            points = apply(Mend.read(data["mend"]), points)
        people, _ = looks(course, [points], MORNINGS, LOOKS)
        scale = scale_of(course, people)
        jobs = [Job({"buttons": pressed}, tuple(MORNINGS)) for pressed in data["learners"].values()]
        rows, _ = drives(course, [points], jobs)
        for pressed, mine in zip(data["learners"].values(), rows, strict=True):
            if other := [r for s, r in zip(MORNINGS, mine, strict=True) if r["seconds"] != len(pressed[str(s)])]:
                raise SystemExit(f"{path.name}: {len(other)} drives go another way here")
        sums = [summed([], mine) for mine in rows]
        data["judged"] = [
            {"paid": round(t.paid(scale), 3), "driven": round(t.driven(scale), 3), "crashed": round(t.crashed / t.drives, 3)}
            for t in sums
        ]  # fmt: skip
        path.write_text(json.dumps(data, indent=1))
        mean = lambda what, some=data["judged"]: sum(one[what] for one in some) / len(some)  # noqa: E731
        print(f"{data['test']}, learnt on the {data['learnt_on']} points: {mean('paid'):.0%} of the best driver's points for {mean('driven'):.0%} of his driving, {mean('crashed'):.0%} crashes")  # fmt: skip
        print("   " + "  ".join(f"{one['paid']:.0%} for {one['driven']:.0%}" for one in data["judged"]), flush=True)
        driven.setdefault(data["test"], {})[data["learnt_on"]] = [one["driven"] for one in data["judged"]]
    for name, both in driven.items():
        if len(both) == 2:
            better, chance = compared(both["old"], both["mended"])
            print(f"{name}: {better:+.0%} of the best driver's driving with the mend. So much or more comes by chance in {chance:.1%} of all cases")  # fmt: skip


def compared(old: list[float], new: list[float], times: int = 100_000) -> tuple[float, float]:
    """The difference of the averages, and how often two groups drawn at random from all of them differ as much."""
    mean = lambda some: sum(some) / len(some)  # noqa: E731
    better, every, draw = mean(new) - mean(old), [*old, *new], random.Random(1)
    hits = 0
    for _ in range(times):
        draw.shuffle(every)
        hits += abs(mean(every[len(old) :]) - mean(every[: len(old)])) >= abs(better) - 1e-12
    return better, (hits + 1) / (times + 1)


def main() -> None:
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    what = ask.add_subparsers(dest="what", required=True)
    one = what.add_parser("train")
    one.add_argument("test")
    one.add_argument("--out", type=Path, required=True)
    one.add_argument("--mend", type=Path, help="the result of a test that the agent has mended")
    one.add_argument("--learners", type=int, default=10)
    one.add_argument("--steps", type=int, default=20_000)
    what.add_parser("score").add_argument("run", type=Path)
    args = ask.parse_args()
    if args.what == "score":
        score(args.run)
    else:
        mend = json.loads(args.mend.read_text())["mend"] if args.mend else None
        if args.mend and not mend:
            raise SystemExit(f"{args.mend} has no mend")
        train(args.test, mend, args.learners, args.steps, args.out)


if __name__ == "__main__":
    main()
