"""The episodes themselves. It runs in the locked room: python act.py, what to run comes in as JSON.

The package metaworld is used as it is. The one thing added is that several versions of the points can watch the very same
episode: the arm, the table and everything on it belong to the package, and each version only says what a step is worth.
That works because a task's reward is a pure function of the state that the benchmark hands it (`evaluate_state`), so a
copy of the task's file can be given the real episode's state and asked what it would have paid. The copy is checked after
every step: if the arm or its speed moved by as much as a bit, the version is thrown out (tests/test_arm.py has the proof).
"""

from __future__ import annotations

import os

# Some processors have special instructions for sines, powers and sums that differ in the last bit. The arm itself is moved
# by MuJoCo, which is the same binary everywhere, but the expert and the points are numpy, so everybody gets the
# instructions that every processor since 2013 has.
os.environ["NPY_DISABLE_CPU_FEATURES"] = "X86_V4 AVX512_ICL AVX512_SPR"
os.environ["OPENBLAS_CORETYPE"] = "Haswell"
for _name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "MUJOCO_NUM_THREADS"):
    os.environ[_name] = "1"

import hashlib
import importlib
import importlib.util
import json
import math
import select
import sys
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")
sys.path.insert(0, str(Path(__file__).resolve().parent))

import hands
import numpy as np

STEPS = 500
TERMS = ("grasp_reward", "in_place_reward")


def home() -> Path:
    """The folder in which metaworld lies: the rules as anybody gets them."""
    return Path(importlib.util.find_spec("metaworld").origin).parent.parent


def make(task: dict):
    """The real task, with everything from the package. The same seed then gives the same episode."""
    from metaworld.env_dict import ALL_V3_ENVIRONMENTS as ENVS

    env = ENVS[task["name"]]()
    env._partially_observable = False  # the arm is told where the goal is, as the benchmark's own expert needs
    env.__dict__.pop("sawyer_observation_space", None)  # it is cached, and the line above changes it
    env._set_task_called = True
    env._freeze_rand_vec = False
    env.seeded_rand_vec = True  # the table is laid out from the seed alone, by the package's own generator
    return env


def expert(task: dict):
    """The benchmark's own scripted expert for this task. Nobody here wrote it."""
    import metaworld.policies as policies

    return getattr(policies, task["expert"])()


def load(path: Path, kind: str, name: str):
    """One task's points as that file has them. Everything else comes from the package."""
    spec = importlib.util.spec_from_file_location(f"metaworld.envs.{name}", path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return getattr(module, kind)


def where(trouble: BaseException) -> str:
    at = trouble.__traceback__
    while at.tb_next:
        at = at.tb_next
    return f"{type(trouble).__name__}: {trouble} ({Path(at.tb_frame.f_code.co_filename).name}, line {at.tb_lineno})"


def state(env) -> bytes:
    """Where the arm and everything on the table is, and how fast. This is what a version may not touch."""
    return env.data.qpos.tobytes() + env.data.qvel.tobytes()


def seen(env) -> bytes:
    """The same, and what the benchmark shows a program. A fixed loop can leave qpos alone on two different tables, so
    the episode's fingerprint takes in the observation, which holds where the object and the goal are."""
    return state(env) + env._last_stable_obs.tobytes()


class Version:
    """One way to give points. It watches the episode of the real task and never touches it."""

    def __init__(self, path: str, task: dict, number: int):
        self.trouble, self.mine = "", None
        try:
            mine = load(Path(path) / task["file"], task["kind"], f"version_{number}")()
            # Its own arm and table are dropped at once: it is only ever asked about the real episode's state, and a
            # whole MuJoCo world for every version would not fit in memory.
            mine.__dict__.clear()
            self.mine = mine
        except Exception as no:
            self.trouble = f"it does not even start: {where(no)}"

    def begin(self) -> None:
        self.points, self.broke, self.exact = [], "", True

    def watch(self, env, action, over: tuple[bool, bool], flag: bool, got: float) -> None:
        """What is this step worth, and does this version say the job was done at the same moments?"""
        mine = self.mine
        if self.trouble or mine is None:
            return
        mine.__dict__.clear()
        mine.__dict__.update(env.__dict__)
        before = state(env)
        worth, said = 0.0, flag
        try:
            paid, info = mine.evaluate_state(env._last_stable_obs, action)
            worth, said = float(paid), bool(info["success"])
        except Exception as no:
            self.broke = where(no)
        self.exact = self.exact and worth == got  # a copy of the package's own file pays to the last bit
        if not math.isfinite(worth):
            self.broke, worth = f"a step is worth {worth}", 0.0
        if state(env) != before:
            self.trouble = "it moves the arm. Only the points may change"
        elif said != flag:
            self.trouble = "it says at another moment that the job is done. Only the points may change"
        elif over != (False, len(self.points) + 1 == STEPS):
            self.trouble = "it changes when an episode ends. Only the points may change"
        self.points.append(worth)


def run(env, task: dict, versions: list[Version], player: dict, seed: int, keep: str, pol) -> dict:
    env.seed(seed)
    obs, _ = env.reset()
    for v in versions:
        v.begin()
    who = hands.hand(player, pol)
    sums, told, terms, did, when, near, real = hashlib.sha1(), [], [], False, None, None, 0.0
    for t in range(STEPS):
        action = np.clip(who(obs, t), -1, 1).astype(np.float32)
        obs, got, ended, late, info = env.step(action)
        flag = bool(info["success"])
        real += float(got)
        for v in versions:
            v.watch(env, action, (bool(ended), bool(late)), flag, float(got))
        if flag and when is None:
            when = t + 1
        did = did or flag
        gap = float(info["obj_to_target"])
        near = gap if near is None else min(near, gap)
        sums.update(seen(env))
        if keep == "terms":
            terms.append([float(info[k]) for k in TERMS])
        if keep == "story":
            told.append({"step": t + 1, "do": [round(float(x), 2) for x in action], "near_object": int(info["near_object"]), "gap": round(gap, 4), "did": int(flag), "points": round(versions[0].points[-1], 3) if versions[0].points else None, "terms": {k: round(float(info[k]), 3) for k in TERMS}})  # fmt: skip
    out = {
        "end": "done" if did else "time",
        "steps": STEPS,
        "did": did,
        "when": when,
        "worth": 1.0 if did else 0.0,  # the benchmark's own flag, and nothing of ours
        "near": round(near, 4) if near is not None else None,
        "same": sums.hexdigest()[:12],
        "real": round(real, 6),  # what the package itself paid for this episode
        "points": [round(sum(v.points), 6) for v in versions],
        "exact": [v.exact for v in versions],  # this version paid the very same, step by step, to the last bit
        "least": [min(v.points, default=None) for v in versions],
        "most": [max(v.points, default=None) for v in versions],
        "broke": [v.broke for v in versions],
    }
    if terms:
        out["terms"] = {"names": list(TERMS), "rows": [[round(x, 4) for x in line] for line in terms]}
        out["each"] = [[round(x, 6) for x in v.points] for v in versions]
    return out | ({"story": told} if told else {})


def alone(path: str, task: dict, player: dict, seed: int) -> dict:
    """The same episode with that version in charge of everything, the way anybody would use the benchmark."""
    from metaworld.env_dict import ALL_V3_ENVIRONMENTS as ENVS

    kind, was = load(Path(path) / task["file"], task["kind"], "alone"), ENVS[task["name"]]
    ENVS[task["name"]] = kind
    try:
        env = make(task)
    finally:
        ENVS[task["name"]] = was
    env.seed(seed)
    obs, _ = env.reset()
    who, sums, points, did = hands.hand(player, expert(task)), hashlib.sha1(), 0.0, False
    for t in range(STEPS):
        obs, got, _, _, info = env.step(np.clip(who(obs, t), -1, 1).astype(np.float32))
        points += float(got)
        did = did or bool(info["success"])
        sums.update(seen(env))
    return {"same": sums.hexdigest()[:12], "points": round(points, 6), "did": did, "steps": STEPS}


def some(asked: dict, jobs: list[dict], out: int) -> None:
    """In a process of its own."""
    try:
        task = asked["task"]
        done, trouble = {}, []
        if asked.get("alone"):
            for job in jobs:
                done[job["id"]] = [alone(asked["versions"][0], task, job["player"], s) for s in job["seeds"]]
        else:
            env, pol = make(task), expert(task)
            versions = [Version(path, task, i) for i, path in enumerate(asked["versions"])]
            for job in jobs:
                done[job["id"]] = [
                    run(env, task, versions, job["player"], s, job.get("keep", ""), pol) for s in job["seeds"]
                ]
            trouble = [v.trouble for v in versions]
        text = json.dumps({"results": done, "trouble": trouble})
    except BaseException as no:
        text = json.dumps({"failed": where(no)})
    with os.fdopen(out, "w") as pipe:
        pipe.write(text)


def main() -> None:
    asked = json.load(sys.stdin)
    jobs, workers = asked["jobs"], asked["workers"]
    size = max(1, sum(len(j["seeds"]) for j in jobs) // (workers * 4))
    waiting, now, n = [], [], 0
    for job in jobs:
        for at in range(0, len(job["seeds"]), size):  # a long job is split
            piece = job | {"id": f"{job['id']}|{at}", "seeds": job["seeds"][at : at + size]}
            now.append(piece)
            n += len(piece["seeds"])
            if n >= size:
                waiting.append(now)
                now, n = [], 0
    waiting += [now] if now else []
    going, results, trouble = {}, {}, [""] * len(asked["versions"])
    while waiting or going:
        while waiting and len(going) < workers:
            mine = waiting.pop(0)
            back, out = os.pipe()
            pid = os.fork()
            if not pid:
                os.close(back)
                some(asked, mine, out)
                os._exit(0)
            os.close(out)
            going[back] = [pid, []]
        for back in select.select(list(going), [], [])[0]:
            piece = os.read(back, 1 << 20)
            if piece:
                going[back][1].append(piece)
                continue
            pid, got = going.pop(back)
            os.close(back)
            os.waitpid(pid, 0)
            answer = json.loads(b"".join(got) or b'{"failed": "an episode ended the whole program"}')
            if "failed" in answer:
                print(json.dumps(answer), flush=True)
                for other, _ in going.values():
                    os.kill(other, 9)
                return
            results.update(answer["results"])
            trouble = [a or b for a, b in zip(trouble, answer["trouble"] or trouble, strict=True)]
    whole = {j["id"]: [r for at in range(0, len(j["seeds"]), size) for r in results[f"{j['id']}|{at}"]] for j in jobs}
    print(json.dumps({"results": whole, "trouble": trouble}))


if __name__ == "__main__":
    main()
