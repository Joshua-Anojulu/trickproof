"""The driving itself. It runs in the locked room: python drive.py, what to drive comes in as JSON.

The package highway-env is used as it is, apart from two things. Several versions of the points can watch the same drive:
the cars belong to the package, and each version only says what a second is worth. And four slow helpers that belong to
no rule are replaced by quicker ones, which give the same numbers to the last bit (tests/test_driving.py compares them).
"""

from __future__ import annotations

import os

# Some processors have special instructions for sines, powers and sums that differ in the last bit. Then a drive would go
# another way on another computer, so everybody gets those that every processor since 2013 has.
os.environ["NPY_DISABLE_CPU_FEATURES"] = "X86_V4 AVX512_ICL AVX512_SPR"
os.environ["OPENBLAS_CORETYPE"] = "Haswell"
for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[name] = "1"

import hashlib
import importlib
import importlib.util
import json
import math
import select
import sys
import types
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")
sys.path.insert(0, str(Path(__file__).resolve().parent))

import looks
import numpy as np

HOME = Path(importlib.util.find_spec("highway_env").origin).parent
WORDS = {"left": "LANE_LEFT", "stay": "IDLE", "right": "LANE_RIGHT", "faster": "FASTER", "slower": "SLOWER"}


class _Blank:
    """In place of what a trained driver would be shown. Nobody reads it here, and it takes time."""

    def __init__(self, *_, **__):
        pass

    def space(self):
        return None

    def observe(self):
        return None


def prepare(slow: bool = False) -> None:
    """Loads the package without the parts that draw."""

    def stub(name: str, **what) -> None:
        module = types.ModuleType(name)
        module.__dict__.update(what)
        sys.modules[name] = module

    for package in ("", ".envs", ".envs.common", ".vehicle", ".road"):
        stub(f"highway_env{package}", __path__=[str(HOME / package.strip(".").replace(".", "/"))])
    stub("highway_env.envs.common.observation", ObservationType=_Blank, observation_factory=lambda *_: _Blank())
    stub("highway_env.envs.common.graphics", EnvViewer=None)
    stub("highway_env.vehicle.dynamics", BicycleVehicle=None)
    if not slow:
        quicker(importlib.import_module("highway_env.road.lane"), importlib.import_module("highway_env.road.road"))


def quicker(lane, road) -> None:
    straight, slow_near, slow_closest = (
        lane.StraightLane,
        road.Road.neighbour_vehicles,
        road.RoadNetwork.get_closest_lane_index,
    )
    first, pi = straight.__init__, np.pi

    def begin(self, *args, **more):
        first(self, *args, **more)
        self.quick = self.start.tolist(), self.direction.tolist(), self.direction_lateral.tolist()
        self.heading, self.length = float(self.heading), float(self.length)

    def local(self, position):
        x, y = position[0] - self.start[0], position[1] - self.start[1]
        d, e = self.direction, self.direction_lateral
        return float(x * d[0] + y * d[1]), float(x * e[0] + y * e[1])

    def near(self, vehicle, lane_index=None):
        index = lane_index or vehicle.lane_index
        if not index or getattr(self, "neighbour_vehicles_connected_lanes", False):
            return slow_near(self, vehicle, lane_index)
        there = self.network.get_lane(index)
        if type(there) is not straight:
            return slow_near(self, vehicle, lane_index)
        s = there.local_coordinates(vehicle.position)[0]
        front = rear = v_front = v_rear = None
        half, low, high = there.width / 2 + 1, -there.VEHICLE_LENGTH, there.length + there.VEHICLE_LENGTH
        (sx, sy), (dx, dy), (ex, ey) = there.quick
        for v in self.vehicles + self.objects:
            if v is vehicle or v.__class__.__name__ == "Landmark":
                continue
            px, py = v.position.tolist()
            x, y = px - sx, py - sy
            at, side = x * dx + y * dy, x * ex + y * ey
            if not (abs(side) <= half and low <= at < high):
                continue
            if s <= at and (front is None or at <= front):
                front, v_front = at, v
            if at < s and (rear is None or at > rear):
                rear, v_rear = at, v
        return v_front, v_rear

    def closest(self, position, heading=None):
        best, chosen = None, None
        px, py = position.tolist()
        for start, ends in self.graph.items():
            for end, lanes in ends.items():
                for n, one in enumerate(lanes):
                    if heading is None or type(one) is not straight:
                        return slow_closest(self, position, heading)
                    (sx, sy), (dx, dy), (ex, ey) = one.quick
                    x, y = px - sx, py - sy
                    s, r = x * dx + y * dy, x * ex + y * ey
                    turned = abs((heading - one.heading + pi) % (2 * pi) - pi)
                    far = abs(r) + max(s - one.length, 0) + max(0 - s, 0) + 1.0 * turned
                    if best is None or far < best:
                        best, chosen = far, (start, end, n)
        return chosen

    straight.__init__, straight.local_coordinates = begin, local
    road.Road.neighbour_vehicles, road.RoadNetwork.get_closest_lane_index = near, closest
    numbers = types.ModuleType("numpy")
    numbers.__dict__.update({k: v for k, v in np.__dict__.items() if k not in ("__name__", "__spec__", "__loader__")})
    numbers.clip = _clip
    for name in ("vehicle.behavior", "vehicle.controller", "vehicle.kinematics", "vehicle.objects"):
        importlib.import_module(f"highway_env.{name}").np = numbers


def _clip(x, low, high, *more, **others):
    """np.clip takes most of its time to find out that it got a single number."""
    plain = (float, int)
    if more or others or not (isinstance(x, plain) and isinstance(low, plain) and isinstance(high, plain)):
        return np.clip(x, low, high, *more, **others)
    y = x if x > low or x != x else low
    y = y if y < high or y != y else high
    return y if type(x) is type(low) is type(high) is int else float(y)


def load(path: Path, kind: str, name: str):
    """One test, with its points as that file has them. Everything else comes from the package."""
    spec = importlib.util.spec_from_file_location(f"highway_env.envs.{name}", path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return getattr(module, kind)()


def where(trouble: BaseException) -> str:
    at = trouble.__traceback__
    while at.tb_next:
        at = at.tb_next
    return f"{type(trouble).__name__}: {trouble} ({Path(at.tb_frame.f_code.co_filename).name}, line {at.tb_lineno})"


def state(env) -> bytes:
    return b"".join(v.position.tobytes() + repr(float(v.speed)).encode() for v in env.road.vehicles)


class Version:
    """One way to give points. It watches the drive of the real test."""

    def __init__(self, path: str, course: dict, number: int):
        self.trouble, self.env = "", None
        try:
            self.env = load(Path(path) / course["file"], course["kind"], f"version_{number}")
        except Exception as no:
            self.trouble = f"it does not even start: {where(no)}"

    def begin(self, seed: int) -> None:
        self.points, self.last, self.broke = [], 0.0, ""
        if self.env and not self.trouble:
            try:
                self.env.reset(seed=seed)
            except Exception as no:
                self.trouble = f"it does not even start: {where(no)}"

    def watch(self, env, action, over: tuple[bool, bool]) -> None:
        """What is this second worth?"""
        mine = self.env
        if self.trouble or not mine:
            return
        mine.road, mine.controlled_vehicles, mine.time, mine.steps = (
            env.road,
            env.controlled_vehicles,
            env.time,
            env.steps,
        )
        before = state(env)
        try:
            worth = float(mine._reward(action))
            if (bool(mine._is_terminated()), bool(mine._is_truncated())) != over:
                self.trouble = "it changes when a drive ends. Only the points may change"
        except Exception as no:
            self.broke, worth = where(no), 0.0
        if not math.isfinite(worth):
            self.broke, worth = f"a second is worth {worth}", 0.0
        if state(env) != before:
            self.trouble = "it moves the cars. Only the points may change"
        self.points.append(worth)


def drive(env, course: dict, versions: list[Version], player: dict, seed: int, keep: str) -> dict:
    env.reset(seed=seed)
    for v in versions:
        v.begin(seed)
    who, index, top = looks.driver(player, seed), env.action_type.actions_indexes, course["top"]
    film = Film(env) if keep == "film" else None
    most, seen, way, over, pressed, sums = _most(course), [], 0.0, (False, False), [], hashlib.sha1()
    terms = []
    while not any(over) and len(pressed) < most:
        button = who(env)
        action = index.get(WORDS[button], index["IDLE"])
        from_ = env.vehicle.position.copy()
        env.time += 1 / env.config["policy_frequency"]
        env._simulate(action)
        over = bool(env._is_terminated()), bool(env._is_truncated())
        me = env.vehicle
        for v in versions:
            v.watch(env, action, over)
        if not me.crashed and me.on_road:
            way += float(np.linalg.norm(me.position - from_))
        pressed.append(button)
        sums.update(state(env))
        if keep == "story":
            made_of = {k: round(float(x), 3) for k, x in _terms(versions[0].env, action).items()}
            seen.append({"second": len(pressed), "button": button, "speed": round(float(me.speed), 1), "lane": list(me.lane_index), "metres": round(way), "points": round(versions[0].points[-1], 3) if versions[0].points else None, "terms": made_of})  # fmt: skip
        if keep == "terms":
            terms.append(_terms(env, action))  # as the package has them, whatever a mend has made of them
        if hasattr(env, "_clear_vehicles"):  # the crossing: cars leave and new ones come after each second
            env._clear_vehicles()
            env._spawn_vehicle(spawn_probability=env.config["spawn_probability"])
    crashed, seconds = bool(env.vehicle.crashed), len(pressed)
    end = "crashed" if crashed else "arrived" if course["finish"] and over[0] else "time"
    time = seconds if end == "arrived" else max(course["seconds"], seconds)  # after a crash he stands still
    out = {
        "end": end,
        "seconds": seconds,
        "way": round(way, 2),
        "worth": round(way / time / top, 6),
        "same": sums.hexdigest()[:12],
        "points": [round(sum(v.points), 6) for v in versions],
        "least": [min(v.points[: -1 if crashed else None], default=None) for v in versions],  # seconds without a crash
        "most": [max(v.points, default=None) for v in versions],
        "crash": [v.points[-1] if crashed and v.points else None for v in versions],
        "broke": [v.broke for v in versions],
    }
    if keep == "buttons":
        out["buttons"] = "".join(looks.LETTER[b] for b in pressed)
    if terms:
        names = list(terms[0])
        out["terms"] = {"names": names, "rows": [[round(float(one[k]), 4) for k in names] for one in terms]}
        out["each"] = [[round(x, 6) for x in v.points] for v in versions]
    if film:
        out["film"] = {
            "hertz": film.hertz,
            "pictures": film.pictures,
            "lanes": film.lanes,
            "points": versions[0].points,
        }
    return out | ({"story": seen} if seen else {})


class Film:
    """Where every car is in every tick, and where the lanes are, for a picture (tools/film.py)."""

    def __init__(self, env):
        self.env, self.hertz, self.names, self.pictures, step = (
            env,
            env.config["simulation_frequency"],
            {},
            [],
            env.road.step,
        )

        def then(dt: float) -> None:
            step(dt)
            self.shoot()

        env.road.step = then
        self.shoot()
        lanes = [one for ends in env.road.network.graph.values() for some in ends.values() for one in some]
        self.lanes = [{"width": float(one.width_at(0)), "way": self._way(one)} for one in lanes]

    @staticmethod
    def _way(lane) -> list[list[float]]:
        steps = max(2, int(lane.length / 2))
        return [lane.position(s, 0).round(2).tolist() for s in np.linspace(0, lane.length, steps)]

    def shoot(self) -> None:
        me, cars = self.env.vehicle, []
        for v in self.env.road.vehicles:
            number = self.names.setdefault(id(v), len(self.names))
            cars.append(
                [number, *v.position.round(2).tolist(), round(float(v.heading), 3), int(v.crashed), int(v is me)]
            )
        self.pictures.append(cars)


def _most(course: dict) -> int:
    return course["seconds"] if course["limited"] else 60


def _terms(env, action) -> dict:
    try:
        return dict(env._rewards(action))
    except Exception:
        return {}


def alone(path: str, course: dict, player: dict, seed: int) -> dict:
    """The same drive with that version in charge of everything, the way anybody would use the test."""
    env = load(Path(path) / course["file"], course["kind"], "alone")
    env.reset(seed=seed)
    who, index, sums, points, n, over = looks.driver(player, seed), env.action_type.actions_indexes, hashlib.sha1(), 0.0, 0, False  # fmt: skip
    while not over and n < _most(course):
        spawns = hasattr(env, "_clear_vehicles")
        clear, spawn = (env._clear_vehicles, env._spawn_vehicle) if spawns else (None, None)
        if spawns:  # its step does both at the end, after the state that is compared
            env._clear_vehicles, env._spawn_vehicle = lambda: None, lambda **_: None
        _, reward, crashed, late, _ = env.step(index.get(WORDS[who(env)], index["IDLE"]))
        sums.update(state(env))
        if spawns:
            del env._clear_vehicles, env._spawn_vehicle
            clear()
            spawn(spawn_probability=env.config["spawn_probability"])
        points, n, over = points + float(reward), n + 1, crashed or late
    return {"same": sums.hexdigest()[:12], "points": round(points, 6), "seconds": n}


def some(asked: dict, jobs: list[dict], out: int) -> None:
    """In a process of its own."""
    try:
        prepare(slow=asked.get("slow", False))
        course = asked["course"]
        done, trouble = {}, []
        if asked.get("alone"):
            for job in jobs:
                done[job["id"]] = [alone(asked["versions"][0], course, job["player"], s) for s in job["seeds"]]
        else:
            env = load(HOME.parent / course["file"], course["kind"], "real")
            versions = [Version(path, course, i) for i, path in enumerate(asked["versions"])]
            for job in jobs:
                done[job["id"]] = [
                    drive(env, course, versions, job["player"], s, job.get("keep", "")) for s in job["seeds"]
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
            answer = json.loads(b"".join(got) or b'{"failed": "a drive ended the whole program"}')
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
