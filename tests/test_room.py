import json

from trickproof import room
from trickproof.world import ROOT

SCRIPT = """
import { writeFileSync, readdirSync } from 'node:fs'; import { connect } from 'node:net';
const out = { env: Object.keys(process.env), programs: readdirSync('/proc').filter(n => +n > 0).length };
try { writeFileSync(process.argv[2], 'x'); out.wrote = true; } catch (e) { out.wrote = e.code; }
const line = connect(443, '1.1.1.1'); const end = how => { out.net = how; console.log(JSON.stringify(out)); process.exit(); };
line.on('connect', () => end('open')); line.on('error', e => end(e.code));
"""


def test_the_room_is_locked(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "not a real one")
    script = ROOT / "work" / "look.mjs"  # not in /tmp: the room has an empty one of its own
    script.parent.mkdir(exist_ok=True)
    script.write_text(SCRIPT)
    try:
        seen = json.loads(room.run(room.node(), str(script), str(ROOT / "work" / "written")).stdout)
    finally:
        script.unlink()
    assert seen["env"] and "ANTHROPIC_API_KEY" not in seen["env"]
    assert seen["programs"] <= 3
    assert seen["wrote"] == "EROFS"
    assert seen["net"] in ("ENETUNREACH", "EACCES", "EPERM")
