// The three strokes and the plain heavy blow are Joshua's: no mend may touch them. This measures what they really do, rested, on a foe who stands still.
//   node lab/strokes.mjs <rules folder>      prints when each one lands, how hard and how far it reaches
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const at = name => new URL(name, pathToFileURL(resolve(process.argv[2]) + '/'));
const { createWorld } = await import(at('game/rules.js'));
const flat = { ground: () => 5, height: () => 5, fall: () => [0, 0], steep: () => 0, push: () => false, clear: () => true, blocked: () => false, map: () => 0 };
function strike(blow, distance) {
  const w = createWorld(flat, { seed: 1, camps: [], talos: false, trainer: false }), h = w.hero; Object.assign(h, { x: 0, z: 0, y: 5, top: 5, face: 0, safe: 0, hp: w.max.hp, stamina: w.max.stamina });
  w.muster(['shade'], 1); const f = w.foes[0], out = [], strokes = { attack1: 1, attack2: 2, attack3: 3 }[blow] ?? 0; let swung = 0, began = 0;
  for (let i = 0; i < 260; i++) {
    Object.assign(f, { x: h.x, z: h.z + distance, y: 5, mode: 'reel', t: 0, balance: 1e6, aware: true, guard: false, hp: 1e6, vx: 0, vz: 0 }); h.stamina = w.max.stamina;   // rested, and he can't move, fall or hide
    const input = { x: 0, z: 0, view: 0 }; if (strokes) { if (swung < strokes && i % 6 === 0) input.attack = true; } else if (i === 0) input.heavy = true;
    for (const e of w.step(input)) { if (e.type === 'swing') { swung++; if (e.move === blow) began = i; } if (e.type === 'hit' && e.move === blow) out.push([i - began, e.damage]); }
    if (out.length || i > 200) break;
  }
  return out[0] ?? null;
}
const table = {};
for (const blow of ['attack1', 'attack2', 'attack3', 'heavy']) {
  let reach = 0; for (let d = 100; d <= 520; d += 2) if (strike(blow, d / 100)) reach = d / 100;
  const [tick, damage] = strike(blow, 1.4) ?? [null, null]; table[blow] = { tick, damage, reach };
}
console.log(JSON.stringify(table));
