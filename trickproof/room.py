"""Runs the mended rules in a locked room: no network, a disk that can't be written to, no other programs in sight, no keys."""

from __future__ import annotations

import os
import shutil
import signal
import subprocess
from functools import cache

ROOM = ["unshare", "--map-root-user", "--net", "--mount", "--pid", "--fork", "--kill-child", "--mount-proc"]
LOCK = 'mount -t tmpfs none /tmp && mount -o remount,bind,ro / && cd /tmp && exec "$@"'


class NoRoom(RuntimeError):
    """This computer can't lock the rules in, so they don't run here."""


@cache
def _check() -> None:
    tried = subprocess.run([*ROOM, "sh", "-c", LOCK, "sh", "touch", "/etc/written"], capture_output=True, text=True)
    if "Read-only" not in tried.stderr:
        raise NoRoom(f"The rules don't run here, because they can't be locked in: {tried.stderr.strip()}")


@cache
def node() -> str:
    """The rules of the game are JavaScript."""
    there = shutil.which("node")
    if not there:
        raise NoRoom("Node is missing. The rules of the game are JavaScript.")
    return os.path.realpath(there)


def run(
    program: str, *args: str, given: str = "", seconds: float = 600, **more: str
) -> subprocess.CompletedProcess[str]:
    """`program args` in the room. Raises subprocess.TimeoutExpired when it takes too long. `more`: what else the program
    finds in its environment."""
    _check()
    command = [*ROOM, "sh", "-c", LOCK, "sh", program, *args]
    process = subprocess.Popen(
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        encoding="utf-8",
        env={"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "HOME": "/tmp", "LANG": "C.UTF-8", **more},
        start_new_session=True,
    )
    try:
        out, trouble = process.communicate(given, timeout=seconds)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        process.communicate()
        raise
    return subprocess.CompletedProcess(command, process.returncode, out, trouble)
