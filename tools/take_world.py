"""Copies the rules of the game out of its own folder, without the pictures, and writes down from which commit.

python tools/take_world.py ../demigods-rising          copy
python tools/take_world.py ../demigods-rising --check  is the copy still the same as that commit?
"""

from __future__ import annotations

import posixpath
import re
import subprocess
import sys
from pathlib import Path

WORLD = Path(__file__).resolve().parent.parent / "world"
START = ("game/rules.js", "game/players.js", "game/guide.js", "game/land.js", "game/village.js", "game/tomb.js")
DATA = ("art/land/island.bin",)
IMPORT = re.compile(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""")


def show(game: Path, commit: str, name: str) -> bytes:
    return subprocess.run(["git", "-C", str(game), "show", f"{commit}:{name}"], capture_output=True, check=True).stdout


def closure(game: Path, commit: str) -> dict[str, bytes]:
    """Every file the rules need, from that commit."""
    files: dict[str, bytes] = {}
    todo = list(START)
    while todo:
        name = todo.pop()
        if name in files:
            continue
        files[name] = show(game, commit, name)
        for found in IMPORT.findall(files[name].decode()):
            todo.append(posixpath.normpath(posixpath.join(posixpath.dirname(name), found)))
    return files | {name: show(game, commit, name) for name in DATA}


def main() -> int:
    game = Path(sys.argv[1]).resolve()
    if "--check" in sys.argv:
        commit = (WORLD / "COMMIT").read_text().split()[0]
        files = closure(game, commit)
        here = {str(p.relative_to(WORLD)) for p in WORLD.rglob("*") if p.is_file()} - {"COMMIT", "package.json"}
        wrong = sorted(here ^ set(files)) + [
            n for n, text in files.items() if n in here and (WORLD / n).read_bytes() != text
        ]
        print(f"{len(files)} files, {len(wrong)} differ from {commit[:7]}", *wrong)
        return 1 if wrong else 0
    commit = subprocess.run(
        ["git", "-C", str(game), "rev-parse", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()
    for old in sorted(WORLD.rglob("*"), reverse=True) if WORLD.exists() else ():
        old.unlink() if old.is_file() else old.rmdir()
    files = closure(game, commit)
    for name, text in files.items():
        (WORLD / name).parent.mkdir(parents=True, exist_ok=True)
        (WORLD / name).write_bytes(text)
    (WORLD / "package.json").write_text('{ "type": "module" }\n')
    (WORLD / "COMMIT").write_text(f"{commit} Demigods Rising\n")
    print(f"{len(files)} files from {commit[:7]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
