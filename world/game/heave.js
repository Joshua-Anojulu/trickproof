// The great stone by the road below the Lookout: where it stands, the ground it stands in, and how it turns over. Kestor cannot lift it until the giant is dead. No graphics; how it looks: real/boulder.js, what he does with his body: real/heave-man.js. docs/briefs/stone.md
import { Math } from './exact.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, D = Math.PI / 180;
// Its own axes: z the way it tips, x across, y up from the ground under its middle; he stands at z -2. face: which way z looks in the world. lean: it stands on a slope and leans with it.
// hull: its outline from the side, [z, y], and centre: its centre of weight, both from workshop/forge/stone/great.py (art/look/stone/great.json).
export const STONE = { x: -131.5, z: 304.5, face: 190 * D, lean: 9 * D, sunk: .2, centre: [-0.059,1.094,-0.206], hull: [[-1.749,0.85],[-1.616,0.4],[-1.532,0.269],[-1.228,0.04],[-0.622,-0.186],[1.23,-0.193],[1.253,-0.18],[1.29,-0.067],[1.252,0.443],[1.163,0.877],[0.874,1.92],[0.769,2.064],[0.559,2.259],[-0.128,2.565],[-0.558,2.681],[-0.768,2.677],[-0.973,2.648],[-1.385,2.471],[-1.513,2.311],[-1.563,2.189]] };
export const spot = (z, x = 0) => ({ x: STONE.x + Math.sin(STONE.face) * z + Math.cos(STONE.face) * x, z: STONE.z + Math.cos(STONE.face) * z - Math.sin(STONE.face) * x });   // a point on its own axes, in the world
export const onAxes = (x, z) => own_(x, z);   // and back: [z, x]
const own_ = (x, z) => { const u = x - STONE.x, v = z - STONE.z, s = Math.sin(STONE.face), c = Math.cos(STONE.face); return [u * s + v * c, u * c - v * s]; };

/* ---------- the ground ---------- */
// The slope is eased under it, and beyond it lies a small shelf for it to fall on: on the bare slope it would have rolled on down to the village.
const SHELF = { along: [-2.8, -1.2, 4.9, 7.8], across: [2.4, 5.2], under: Math.tan(STONE.lean), beyond: .05, turn: 1.4 };
// The hollow it has pressed into the ground: a cut edge of turf (lip), a bowl, and in the bowl the small pit where the lamp lies (nest). rim: 0 in its middle, 1 at the edge, which runs as uneven as torn turf does.
export const HOLLOW = { z: -.15, long: 1.30, wide: 1.48, lip: .11, bowl: .20 }, NEST = { z: -.42, x: .06, long: .24, wide: .17, deep: .085 };
const grain = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) - .5; }, cloud = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = soft(0, 1, x - i), b = soft(0, 1, y - j); return (grain(i, j) * (1 - a) + grain(i + 1, j) * a) * (1 - b) + (grain(i, j + 1) * (1 - a) + grain(i + 1, j + 1) * a) * b; };
export function rim(z, x) { const u = (z - HOLLOW.z) / HOLLOW.long, v = x / HOLLOW.wide, r = Math.hypot(u, v); if (r > 1.3 || r < 1e-6) return r; const a = u / r, b = v / r; return r * (1 + .18 * cloud(a * 1.7 + 3, b * 1.7) + .10 * cloud(a * 4.3, b * 4.3 + 7) + .06 * cloud(a * 10.7 + 2, b * 10.7)); }
export function hollow(z, x) { const k = rim(z, x); return k > 1 ? 0 : HOLLOW.lip * soft(.985, .95, k) + HOLLOW.bowl * soft(.97, .12, k) + NEST.deep * soft(1.15, .72, Math.hypot((z - NEST.z) / NEST.long, (x - NEST.x) / NEST.wide)); }
// The land has one height a metre, the hollow is finer: so the land is dug deeper than the hollow and the hollow is a floor laid over it (real/boulder.js draws it). land.stone: y the height of the ground under its middle,
// whole(x, z) how the ground lay before the hollow, bed(x, z) how deep the hollow is there, dug: the squares of the land it covers, [x, z] of their low corners.
export function layStone(land) {
  const { N, H, maps } = land, HALF = (N - 1) / 2, y0 = land.height(STONE.x, STONE.z), R = 11, before = land.things.map(t => land.height(t.x, t.z)), x0 = Math.floor(STONE.x) - 4, z0 = Math.floor(STONE.z) - 4, W = 10, was = new Float64Array(W * W), dug = [];
  for (let j = Math.floor(STONE.z - R); j <= STONE.z + R; j++) for (let i = Math.floor(STONE.x - R); i <= STONE.x + R; i++) {
    const [z, x] = own_(i, j), [a, b, c, d] = SHELF.along, w = soft(a, b, z) * soft(d, c, z) * soft(SHELF.across[1], SHELF.across[0], Math.abs(x)); if (w <= 0) continue;
    const k = (j + HALF) * N + i + HALF; H[k] += (y0 - SHELF.under * Math.min(z, SHELF.turn) - SHELF.beyond * Math.max(0, z - SHELF.turn) - H[k]) * w;
  }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) was[j * W + i] = H[(z0 + j + HALF) * N + x0 + i + HALF];
  const whole = (x, z) => { const u = x - x0, v = z - z0; if (!(u >= 0 && v >= 0 && u < W - 1 && v < W - 1)) return land.height(x, z); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * W + i, h10 = was[k + 1], h01 = was[k + W]; return a + b < 1 ? was[k] + (h10 - was[k]) * a + (h01 - was[k]) * b : was[k + W + 1] + (h01 - was[k + W + 1]) * (1 - a) + (h10 - was[k + W + 1]) * (1 - b); };
  const bed = (x, z) => { const [a, b] = own_(x, z); return hollow(a, b); }, low = new Float64Array(W * W), at = (i, j) => (z0 + j + HALF) * N + x0 + i + HALF;
  // Down with the posts until the land lies a finger under the hollow everywhere.
  for (let again = 0, on = true; on && again < 40; again++) { on = false; for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) { const x = x0 + i + a * .125, z = z0 + j + b * .125, e = bed(x, z); if (e <= 0 || land.height(x, z) < whole(x, z) - e - .015) continue; const q = j + (b > 4 ? 1 : 0), p = i + (a > 4 ? 1 : 0); H[at(p, q)] -= .04; low[q * W + p] = 1; on = true; } }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (low[j * W + i]) maps.grass[at(i, j)] = 0;
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) if (low[j * W + i] || low[j * W + i + 1] || low[(j + 1) * W + i] || low[(j + 1) * W + i + 1]) dug.push([x0 + i, z0 + j]);
  const kept = []; land.things.forEach((t, i) => { const [z, x] = own_(t.x, t.z); if (z > -3.2 && z < 5.4 && Math.abs(x) < 2.9) return; const dy = land.height(t.x, t.z) - before[i]; if (dy) t.y += dy; kept.push(t); }); land.things.length = 0; land.things.push(...kept);
  land.stone = { y: y0, whole, bed, dug, rim: (x, z) => { const [a, b] = own_(x, z); return rim(a, b); }, ...rolling(whole, y0) }; land.stone.blocks = layBlocks(land); land.addFloor({ x: STONE.x, y: 0, z: STONE.z, far: 3.2, of: 'great stone', at: (u, v) => { const x = STONE.x + u, z = STONE.z + v, i = Math.floor(x), j = Math.floor(z); return dug.some(q => q[0] === i && q[1] === j) ? whole(x, z) - bed(x, z) : null; } });
  return land.stone;
}

/* ---------- how it turns over ---------- */
// Half a degree at a time about the point it stands on, over the ground as it is. way: for each step [how far it has moved along z, up]; balance and rests: the angles at which it goes over by itself and at which it lies.
const STEP = .5 * D, LAST = 300;
function rolling(whole, y0) {
  const { hull, centre, lean } = STONE, line = []; for (let i = -10; i <= 40; i++) { let s = 0; for (const x of [-.9, -.3, .3, .9]) { const p = spot(i * .25, x); s += whole(p.x, p.z); } line.push(s / 4 - y0); }
  const ground = z => { const k = clamp((z / .25) + 10, 0, 49.999), i = Math.floor(k); return line[i] + (line[i + 1] - line[i]) * (k - i); }, pts = [];
  hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length], n = Math.max(1, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
  const way = [[0, 0]], high = []; let tz = 0, ty = 0, phi = lean, stand = null, balance = 0, rests = 0; const put = (p, s, c) => [p[0] * c + p[1] * s + tz, p[1] * c - p[0] * s + ty];
  for (let k = 0; k <= LAST; k++) {
    if (k) { phi += STEP; const s = Math.sin(STEP), c = Math.cos(STEP), u = tz - stand[0], v = ty - stand[1]; tz = stand[0] + u * c + v * s; ty = stand[1] + v * c - u * s; }
    const s = Math.sin(phi), c = Math.cos(phi), free = STONE.sunk * (1 - .4 * clamp((k - 80) / 120)); let most = -9, at = null;
    for (const p of pts) { const q = put(p, s, c); if (k < 30 && q[0] < .5) continue; const deep = ground(q[0]) - q[1] - free; if (deep > most) { most = deep; at = q; } }   // at first it stands on its far edge alone, whatever lies in the earth behind
    if (k) { const up = Math.max(most, -.02); ty += up; at[1] += up; way.push([tz, ty]); } stand = at;
    const m = put([centre[2], centre[1]], s, c); high.push(m[1]); if (!balance && m[0] > at[0]) balance = k * STEP; else if (balance && !rests && k * STEP > balance + .6 && m[0] < at[0]) { rests = k * STEP; break; }
  }
  for (let k = way.length, n = k - 1, last = Math.round(LIES.angle / STEP), [z, y] = way[n]; k <= last + 8; k++) { const u = clamp((k - n) / (last - n)); way.push([z + (LIES.z - z) * u, y + (LIES.y - y) * u]); high.push(high[n]); }
  // The fall, a sixtieth of a second at a time: as fast as his last push has it, then what its weight loses in height.
  const falls = [balance]; let a = balance; for (let i = 0; a < LIES.angle && i < 400; i++) { const j = clamp(Math.round(a / STEP), 0, high.length - 1); a = Math.min(LIES.angle, a + Math.sqrt(LIES.goes * LIES.goes + 2 * 9.81 * Math.max(0, high[Math.round(balance / STEP)] - high[j]) / LIES.turns) / 60); falls.push(a); }
  return { way, balance, rests, falls, strikes: (falls.length - 1) / 60 };
}
// How it lies in the end: turned so far (it rolls on a little over its shoulder), leaning so far to the east, where it has moved to, and how deep it strikes in before the ground bears it: reckoned from its whole shape and a sixth of a cubic metre of earth pressed away (workshop/forge/stone/lie.mjs).
// goes: how fast his last push turns it, radians a second; turns: its weight's reach squared, for how fast it falls.
export const LIES = { angle: 106 * D, roll: 4 * D, z: 1.818, y: 1.072, goes: .15, turns: 2.7, rocks: 1.5 };
// q seconds after it went over: how far it has turned, how far it leans to its side, and how far it still stands above where it will lie.
export function fallen(stone, q) {
  const k = q * 60, i = Math.floor(k), f = stone.falls, t = q - stone.strikes; if (t < 0) { const a = f[i] + (f[Math.min(i + 1, f.length - 1)] - f[i]) * (k - i); return { angle: a, roll: LIES.roll * soft(70 * D, LIES.angle, a), lift: .07 * soft(80 * D, LIES.angle, a) }; }
  const dies = Math.exp(-t / .22), rocks = t < LIES.rocks ? Math.sin(t * 9.5) * dies : 0; return { angle: LIES.angle + 2.4 * D * rocks, roll: LIES.roll + 5 * D * (t < LIES.rocks ? Math.sin(t * 7.5) * Math.exp(-t / .28) : 0), lift: .07 * (1 - soft(0, .16, t)) };
}
// As it is drawn, part of the way between the last tick and this one. s: w.stone.
export function drawn(stone, s, part = 1) { return s?.q >= 99 ? { angle: LIES.angle, roll: LIES.roll, lift: 0 } : s?.q >= 0 ? fallen(stone, Math.max(0, s.q - (1 - part) / 60)) : { angle: s?.angle ?? 0, roll: 0, lift: 0 }; }
// Where it is when it has turned by angle: { z, y } it has moved on its own axes, turn: its whole lean.
export function stands(stone, angle) { const k = clamp(angle / STEP, 0, stone.way.length - 1.001), i = Math.floor(k), a = stone.way[i], b = stone.way[i + 1], t = k - i; return { z: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, turn: STONE.lean + angle }; }
// A point of the stone, [z, y] on its own axes, when it has turned by angle: where it is over the ground, on the axes of the place.
export function carried(stone, angle, [z, y]) { const o = stands(stone, angle), s = Math.sin(o.turn), c = Math.cos(o.turn); return [z * c + y * s + o.z, y * c - z * s + o.y]; }

/* ---------- what he does with it ---------- */
// Metres on the place's own axes, seconds. n: how much of the lift is done, 0 to 1; at 1 it stands over its balance and goes by itself.
export const LIFT = {
  x: -.5, z: -2,              // where he stands before it, half a pace to the east: so the lamp lies free beside him
  edge: [-1.52, .26],         // where his hands take hold, [z, y] on the stone's own axes
  near: 1.7, still: .35,      // so far from its faces, on whatever side, he takes hold of it; once he has tried it is offered only when he has stood there so long
  round: { x: 2.12, z: [-2.1, 1.9], cuts: .5, turns: 9 },   // from another side he goes round it by these corners, cuts them by so much, and turns so fast (radians a second)
  step: .3, pace: 3.2,        // seconds at least and metres a second of the way in
  aside: [1.1, .6], hands: .35,   // he lays shield and sword aside, the first time and later; then his hands are under the edge
  strain: [2.6, 1.2], gives: [2.6, 1.2],   // how long he strains in vain, and how long it takes until he has looked at his palms and has his things again: any key frees him before that
  gathers: .85, tap: .5, holds: .35, sinks: .16, climbs: 20 * D,   // so long he strains and nothing stirs, as in vain, then it gives (how fast it goes from there: pace); what a tap is good for; so long he bears it without a press, then it sinks by so much a second; faster than this it never rises
  leave: .3, hops: 8 * D,     // walking off, or in a vain try any other key; turned farther than this he hops back from under it
  out: 5.5, drop: [.5, .35],  // how fast he is out at least, metres a second; it needs so long to lie again, and so much more from as high as it goes
  back: [.2, 1.2],            // when it has gone over he springs back out of the hollow to where his things lie,
  look: 2.3, done: 3.4,       // he may walk away, he has them again
  lamp: { near: 1.8, far: .48, step: .3, takes: 2.15, burns: 3.6, look: 3.95, done: 6.95 },   // the lamp: from how far, where he kneels, when it is in his hand, when its flame stands, when he has seen it burn and may go, when he stands again
};
// By n: degrees it is turned, where he stands under it, and how much of the lift he does in a second. It gives all at once and sticks; four times it takes him down again: before he stands with it, as it comes to lie on his shoulder, as he rises from his knee, and as his shoulder hands it over to his palms. At the end it goes faster and faster.
const RISES = [[0, 0], [.04, 1.1], [.07, 1.2], [.14, 5.6], [.165, 4.7], [.25, 11.2], [.35, 13.3], [.38, 12.3], [.47, 13.6], [.56, 17.9], [.585, 17], [.68, 24], [.735, 25.2], [.765, 24.4], [.87, 33], [1, 40.2]], WALKS = [[0, -2], [.14, -1.95], [.25, -1.8], [.36, -1.44], [.47, -1.4], [.68, -1.12], [.75, -1.08], [.87, -.95], [1, -.72]];
const PACES = [[0, .15], [.035, .15], [.05, .06], [.07, .065], [.10, .10], [.135, .10], [.155, .05], [.19, .11], [.25, .105], [.29, .115], [.345, .10], [.365, .16], [.40, .085], [.465, .09], [.50, .115], [.55, .10], [.575, .05], [.61, .11], [.68, .125], [.725, .11], [.75, .055], [.785, .10], [.86, .085], [.90, .10], [1, .24]];
// Through these points without a bump, and never past one (each slope the harmonic mean of its neighbours').
const through = list => {
  const n = list.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((list[i + 1][1] - list[i][1]) / (list[i + 1][0] - list[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { x = clamp(x, list[0][0], list[n - 1][0]); let i = 0; while (i < n - 2 && list[i + 1][0] < x) i++; const h = list[i + 1][0] - list[i][0], t = (x - list[i][0]) / h, u = t * t, v = u * t; return list[i][1] * (2 * v - 3 * u + 1) + h * m[i] * (v - 2 * u + t) + list[i + 1][1] * (3 * u - 2 * v) + h * m[i + 1] * (v - u); };
};
const rises = through(RISES);
// How high the ground is under his feet at z on his way in, over the place's zero.
export const bearing = (stone, z, x = LIFT.x) => { const p = spot(z, x); return stone.whole(p.x, p.z) - stone.bed(p.x, p.z) - stone.y; };
export const raised = n => rises(n) * D, treads = through(WALKS), pace = through(PACES);   // when so much is done: how far it is turned, where he stands under it, and how much more he does in a second

// How hard he strains at it now, 0 to 1: for his body, the crumbs that fall and the sound. h: the hero.
export function strain(h) {
  const L = h.lift; if (h.clip !== 'lift' || !L || L.lamp) return 0; const t = h.t - L.step - LIFT.aside[L.later] - LIFT.hands; if (t <= 0) return 0;
  return L.vain ? soft(0, .35, t) * (1 - soft(0, .3, t - LIFT.strain[L.later])) : soft(0, .3, t) * (L.down || L.left > 0 ? 1 : .55);
}

// What of it is solid: one block for the stone as it stands and one as it lies, each with a floor on top for whoever leaps up. A block is taken away by its top; the count tells the ways of the foes that the land has changed (paths.js).
export const BLOCKS = { stands: { z: -.14, x: 0, w: 3.2, d: 2.9, high: 2.77 }, lies: { z: 2.92, x: -.05, w: 3.2, d: 3.4, high: 2.50 } }, NONE = -1e9;
function layBlocks(land) {
  const blocks = {}; for (const [name, b] of Object.entries(BLOCKS)) {
    const p = spot(b.z, b.x), s = blocks[name] = { x: p.x, z: p.z, w: b.w, d: b.d, turn: STONE.face, top: NONE, wall: true, gap: true, of: 'great stone' }; land.addSolid(s);
    land.addFloor({ x: p.x, y: 0, z: p.z, turn: STONE.face, far: Math.hypot(b.w, b.d) / 2, roof: true, of: 'great stone', at: (u, v) => s.top !== NONE && Math.abs(u) <= b.w / 2 && Math.abs(v) <= b.d / 2 ? s.top : null });
  }
  return blocks;
}
function setBlocks(land, which) { const { blocks, y } = land.stone; let changed = false; for (const name in blocks) { const top = name === which ? y + BLOCKS[name].high : NONE; if (blocks[name].top !== top) { blocks[name].top = top; changed = true; } } if (changed) land.solidCount++; }

/* ---------- the rules of it ---------- */
// Everything the stone asks of the rules (rules.js). own.stone: nothing, 'tried' (it did not stir), 'over' (it lies, the lamp is still in its hollow) or 'lamp'. w.stone: { angle, q: seconds since it went over, back: it sinks back by itself }.
// awake: the giant is dead and has said what he had to say. Until then he strains in vain, and nothing of the stone moves.
export function createHeave({ w, land, own, hero, say, go, ready, begun, dodge, leap, shield, awake, STEP }) {
  const stone = land.stone, s = w.stone = { angle: 0 }, over = () => own.stone === 'over' || own.stone === 'lamp', nest = spot(NEST.z, NEST.x), local = p => own_(p.x, p.z);
  if (over()) Object.assign(s, { angle: LIES.angle, q: 99 }); setBlocks(land, over() ? 'lies' : 'stands');
  const at = (z, x = LIFT.x) => { const p = spot(z, x); hero.x = p.x; hero.z = p.z; };
  // What E would do here: null, or what look() offers (rules.js, w.near).
  function offers() {
    const h = hero; if (h.air || h.hp <= 0 || w.danger > 0 || w.resting || h.clip === 'lift' || h.clip === 'lamp' || s.back) return null;
    if (!over()) { const [z, x] = local(h), b = BLOCKS.stands, off = Math.hypot(Math.max(0, Math.abs(z - b.z) - b.d / 2), Math.max(0, Math.abs(x - b.x) - b.w / 2)); return s.angle === 0 && off > .05 && off < LIFT.near && Math.abs(h.y - land.height(h.x, h.z)) < 1 && (own.stone !== 'tried' || awake() || h.clip === 'idle' && h.t > LIFT.still) && way() ? { what: 'stone', id: 'stone', name: 'great stone', x: STONE.x, y: stone.y, z: STONE.z } : null; }
    return own.stone === 'over' && s.q > stone.strikes + .3 && Math.hypot(nest.x - h.x, nest.z - h.z) < LIFT.lamp.near && Math.abs(h.y - stone.y) < 1 ? { what: 'lamp', id: 'lamp', name: 'lamp', x: nest.x, y: stone.y, z: nest.z } : null;
  }
  // The way to his place from wherever he stands at it: straight, or round the stone by its corners, the shorter way that is free. Points [z, x] on the axes of the place, and long: metres. null: there is none.
  function way() {
    const [z, x] = local(hero), R = LIFT.round, goal = [LIFT.z, LIFT.x], free = list => { for (let i = 1; i < list.length; i++) { const [a, b] = [list[i - 1], list[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3); for (let k = i === 1 ? 2 : 0; k <= n; k++) { const p = spot(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), o = { ...p }; land.push(o, .38, land.height(p.x, p.z)); if (Math.hypot(o.x - p.x, o.z - p.z) > .02) return false; } } return true; };
    const measured = list => { list.long = 0; for (let i = 1; i < list.length; i++) list.long += Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]); return list; }; if (z < R.z[0] + .2) return measured([[z, x], goal]);
    const round = side => measured([[z, x], ...(x * side < R.x - .15 ? [...(z < 1.5 ? [[R.z[1], -side * R.x]] : []), [R.z[1], side * R.x]] : []), [R.z[0], side * R.x], goal]); return [round(-1), round(1)].sort((a, b) => a.long - b.long).find(free) ?? null;
  }
  // Where he is on it after so many metres, its corners cut: the middle of a stretch of it, shorter towards both ends.
  function along(list, m) { const at = m => { let i = 1, d = 0; while (i < list.length - 1 && m > (d = Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]))) { m -= d; i++; } d = Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]) || 1; return [0, 1].map(k => list[i - 1][k] + (list[i][k] - list[i - 1][k]) * m / d); }, r = Math.min(LIFT.round.cuts, m, list.long - m), n = 8; let z = 0, x = 0; for (let k = 0; k < n; k++) { const p = at(m + r * ((k + .5) / n * 2 - 1)); z += p[0] / n; x += p[1] / n; } return [z, x]; }
  function takes(n, moves) {   // moves: he was walking as he pressed
    const h = hero; if (w.danger > 0) { say('not-now'); return; } begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; h.lock = null;
    if (n.what === 'lamp') { const L = LIFT.lamp, a = Math.atan2(h.x - n.x, h.z - n.z), to = { x: n.x + Math.sin(a) * L.far, z: n.z + Math.cos(a) * L.far }; land.push(to, .38, h.y); h.face = Math.atan2(n.x - to.x, n.z - to.z); h.lift = { lamp: true, free: !moves, fromX: h.x, fromZ: h.z, ...to, step: Math.max(L.step, Math.hypot(to.x - h.x, to.z - h.z) / LIFT.pace) }; go('lamp'); say('stone', { how: 'kneels' }); return; }
    const p = spot(LIFT.z, LIFT.x), vain = !awake(), later = own.stone === 'tried' ? 1 : 0, list = way(); if (list.length < 3) h.face = STONE.face - 2 * Math.PI * Math.round((STONE.face - h.face) / (2 * Math.PI));
    h.lift = { vain, later, n: 0, fromX: h.x, fromZ: h.z, x: p.x, z: p.z, ...(list.length > 2 ? { way: list } : {}), step: Math.max(LIFT.step, list.long / LIFT.pace + (list.length > 2 ? .3 : 0)), left: LIFT.tap, still: 0, idle: 0, down: true, free: !moves, ...(vain ? {} : { force: 0 }) }; go('lift'); say('stone', { how: 'held', vain, later: !!later });
  }
  // Out of his hands: a roll, a leap, the shield, walking off, a wound. What he had lifted comes down by itself, and he is out from under it (tick).
  function drops() { const L = hero.lift; if (!L) return; delete hero.lift; if (L.lamp || L.vain) return; if (s.angle > 0) s.back = { from: s.angle, t: 0, z: local(hero)[0] }; say('stone', { how: 'let go', n: L.n }); }
  // He takes his hands away himself: from under a stone that stands high he hops back.
  function leaves(input) { const high = s.angle > LIFT.hops; drops(); if (high) dodge(false); else ready(input); }
  const began = () => hero.t - hero.lift.step - LIFT.aside[hero.lift.later] - LIFT.hands;   // seconds since his hands are under it
  const inHand = u => { const L = hero.lift, k = soft(0, 1, u); hero.x = L.fromX + (L.x - L.fromX) * k; hero.z = L.fromZ + (L.z - L.fromZ) * k; };
  // Round the stone he runs as anybody does: into his pace and out of it within a third of a second, his face the way he goes, and at the end to the stone.
  function goesRound(t) {
    const h = hero, L = h.lift, T = L.step, a = .35, v = L.way.long / (T - a), m = t >= T ? L.way.long : t < a ? v * t * t / (2 * a) : t < T - a ? v * (t - a / 2) : L.way.long - v * (T - t) * (T - t) / (2 * a), p = spot(...along(L.way, m)), dx = p.x - h.x, dz = p.z - h.z, to = T - t < .45 ? STONE.face : Math.hypot(dx, dz) > .004 ? Math.atan2(dx, dz) : h.face, off = Math.atan2(Math.sin(to - h.face), Math.cos(to - h.face)), most = LIFT.round.turns * STEP; h.x = p.x; h.z = p.z;
    h.face += clamp(off, -most, most); if (t >= T) h.face = STONE.face - 2 * Math.PI * Math.round((STONE.face - h.face) / (2 * Math.PI));
  }
  // The clip 'lift', one tick. E down is input.use here (world.js, player).
  function lifting(input) {
    const h = hero, L = h.lift, moves = Math.hypot(input.x, input.z) > .2, strikes = h.want === 'attack' || h.want === 'heavy', thirsts = L?.vain && h.ask?.key === 'drink'; if (!thirsts) delete h.ask; if (!L || w.danger > 0) { leaves(input); return; }
    if (h.t - STEP < L.step) { if (L.way) { if (strikes) { drops(); ready(input); return; } goesRound(h.t); } else inHand(h.t / L.step); } L.free ||= !moves;
    if (h.want === 'dodge' && h.stamina > 0) { const high = s.angle > LIFT.hops; drops(); dodge(moves); if (high && moves && Math.cos(h.face - STONE.face) > -.5) h.face = STONE.face + Math.PI; return; }   // under it there is no way but back
    if (h.want === 'jump' && h.stamina > 0) { h.want = null; if (s.angle > LIFT.hops) leaves(input); else { drops(); leap(); } return; } if (input.guardTap && shield(input)) { if (s.angle > LIFT.hops) leaves(input); else { drops(); go('guard'); } return; }
    const down = !!input.use || !L.vain && !!input.hold, t = began(); if (down && !L.down) L.left = LIFT.tap; L.down = down; if (L.vain) L.quits ||= strikes || thirsts; else h.want = null;
    L.still = L.quits || moves && L.free && (L.vain || !down) ? L.still + STEP : 0; if (L.still > LIFT.leave) { leaves(input); return; } if (t < 0) return;
    if (L.vain) {
      if (!L.failed && t >= LIFT.strain[L.later]) { L.failed = true; const first = !own.stone; own.stone ??= 'tried'; say('stone', { how: 'fails', first, kneels: own.slain.includes('talos') && !own.story.includes('stands') }); }
      if (t >= LIFT.strain[L.later] + LIFT.gives[L.later]) { delete h.lift; ready(input); } return;
    }
    const works = down || L.left > 1e-9; if (works) { L.left = Math.max(0, L.left - STEP); L.idle = 0; } else L.idle += STEP; const yields = L.idle > LIFT.holds;
    if (!L.n && L.force < 1) { L.force = clamp(L.force + (works ? STEP : yields ? -STEP / 5 : 0) / LIFT.gathers); if (!L.force && yields) { delete h.lift; ready(input); } return; }   // he puts all he has into it, and it does not stir yet
    if (works) L.n = Math.min(1, L.n + STEP * pace(L.n));
    else if (yields) { L.n = Math.max(0, L.n - LIFT.sinks * STEP); if (L.n === 0) { const was = s.angle; s.angle = 0; setBlocks(land, 'stands'); at(LIFT.z); delete h.lift; if (was) say('stone', { how: 'back', from: 0 }); ready(input); return; } }
    if (!L.n) return; if (!s.angle) { setBlocks(land, null); say('stone', { how: 'stirs' }); } s.angle = Math.min(raised(L.n), s.angle + (works ? LIFT.climbs * STEP : 0)); at(treads(L.n)); if (L.n < 1) return;   // as it sinks it only sinks, also where it had taken him down before
    own.stone = 'over'; s.q = 0; s.angle = stone.balance; setBlocks(land, 'lies'); delete h.lift; h.want = null; go('heaved'); say('stone', { how: 'over' });   // from here nothing holds it: who closes the page now finds it lying
  }
  function heaved(input) {
    const h = hero, [from, to] = LIFT.back, moves = Math.hypot(input.x, input.z) > .2, z = treads(1); if (h.t - STEP < to) at(z + (LIFT.z - z) * soft(from, to, h.t)); if (h.ask?.key === 'use' && w.near?.what === 'lamp') h.ask.left = LIFT.tap;   // pressed while his hands are still empty: it counts as soon as he has his things (rules.js, due)
    if (h.want === 'dodge' && h.t > to && h.stamina > 0) dodge(moves); else if (h.t >= LIFT.done || h.t >= LIFT.look && (moves || h.want)) ready(input);
  }
  // He kneels by the hollow, takes the lamp out of the cloth and looks at it. Until his hand has closed on it whatever frees him at the stone frees him here: a roll, a leap, the shield, a blow, a foe, and walking off (keys pushed anew, not the ones he came with). Once it is his only a roll or a foe does, until he has seen it.
  function lamping(input) {
    const h = hero, L = h.lift, P = LIFT.lamp; delete h.ask; if (!L) { ready(input); return; } if (h.t - STEP < L.step) inHand(h.t / L.step); const t = h.t - L.step, moves = Math.hypot(input.x, input.z) > .2; L.free ||= !moves; L.still = moves && L.free ? (L.still ?? 0) + STEP : 0;
    if (h.want === 'dodge' && h.stamina > 0) { if (t < P.takes || t >= P.burns || w.danger > 0) { delete h.lift; dodge(moves); return; } h.wantLeft = LIFT.tap; }   // between his grip and the flame a roll waits: it is half a second, and the best of it
    if (t < P.takes) {
      if (h.want === 'jump' && h.stamina > 0) { h.want = null; delete h.lift; leap(); return; } if (input.guardTap && shield(input)) { delete h.lift; go('guard'); return; }
      if (h.want || w.danger > 0 || L.still > LIFT.leave) { delete h.lift; ready(input); } return;
    }
    if (own.stone === 'over') { own.stone = 'lamp'; say('stone', { how: 'lamp', x: nest.x, y: stone.y, z: nest.z }); } if (t >= P.done || w.danger > 0 || t >= P.look && (moves || h.want)) { delete h.lift; ready(input); }
  }
  // Once in every tick, after he has moved.
  function tick() {
    const h = hero;
    if (s.back) {
      const b = s.back, [z, x] = local(h), long = LIFT.drop[0] + LIFT.drop[1] * b.from / stone.balance; b.z = Math.max(LIFT.z, b.z - LIFT.out * STEP); if (z > b.z && z < 1.7 && Math.abs(x) < 2) { const p = spot(b.z, x); h.x = p.x; h.z = p.z; if (!h.air) h.y = land.ground(p.x, p.z, h.y + .3); }
      b.t += STEP; const u = clamp(b.t / long); s.angle = b.from * (1 - u * u); if (u < 1) return; s.angle = 0; delete s.back; setBlocks(land, 'stands'); say('stone', { how: 'back', from: b.from });
    } else if (s.q < 99) { const was = s.q; s.q += STEP; if (was < stone.strikes && s.q >= stone.strikes) say('stone', { how: 'strikes' }); if (s.q > stone.strikes + LIES.rocks + .5) s.q = 99; s.angle = s.q === 99 ? LIES.angle : fallen(stone, s.q).angle; }
  }
  // Set down elsewhere (a rest, a fall, smoke): what was half up is down again.
  function settles() { delete hero.lift; if (over()) { s.angle = LIES.angle; s.q = 99; } else if (s.angle) { s.angle = 0; delete s.back; } setBlocks(land, over() ? 'lies' : 'stands'); }
  // Where he stands for a save: before the stone, not under it.
  function place() { if (!hero.lift && !s.back) return hero; const p = spot(LIFT.z, LIFT.x), at = hero.lift?.lamp ? hero : p; return { ...hero, x: at.x, z: at.z, y: land.ground(at.x, at.z, hero.y + .5) }; }
  // For the page's hooks and tests: nothing, 'tried', 'over' or 'lamp'.
  function set(state) { if (state) own.stone = state; else delete own.stone; delete s.back; delete s.q; s.angle = 0; settles(); return { ...s }; }
  // For pictures: he stands there and holds it up as far as n of the lift (0 to 1), until a key is pressed.
  function holds(n) {
    const h = hero; if (own.stone !== 'tried') delete own.stone; delete s.back; delete s.q; settles(); h.vx = h.vz = h.vy = 0; h.air = false; h.face = STONE.face; go('lift'); h.lift = { vain: false, later: 1, n: clamp(n, 1e-6, .999), fromX: h.x, fromZ: h.z, ...spot(LIFT.z, LIFT.x), step: LIFT.step, left: 0, still: 0, idle: -1e9, down: true, force: 1 };
    h.t = LIFT.step + LIFT.aside[1] + LIFT.hands + STEP; s.angle = raised(h.lift.n); setBlocks(land, null); at(treads(h.lift.n)); h.y = h.top = land.ground(h.x, h.z, stone.y + .5); return { ...s };
  }
  return { offers, takes, lifting, heaved, lamping, drops, tick, settles, place, set, holds };
}
