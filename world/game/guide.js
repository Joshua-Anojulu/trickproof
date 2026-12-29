// Plays the open world by itself: finds a way over the island, fights, rests, grows stronger, takes every gift and goes for the giant.
// Used by ?bot=1, by the tests and for filming. ?bot=people walks to the village instead, takes the three tasks, does them on foot and comes back for the thanks (ERRANDS). It presses the same buttons as a person. On the road and against the giant it can read the rules' numbers;
// the small foes it fights as players.js does, with a person's eyes and reaction ('mixed', or another way of playing).
import { Math } from './exact.js';
import { TOMB } from './tomb.js';
import { SIZE, HALF, ALTARS } from './places.js';
import { GIFT_PLACES, CAMPS, GIANT } from './rules.js';
import { createPlayer, STYLES } from './players.js';
import { HOUSES, PEOPLE, TASKS } from './village.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), bend = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- a map of where one can walk ---------- */
const CELL = 3, n = Math.floor(SIZE / CELL), maps = new WeakMap(), key = (x, z) => clamp(Math.floor((z + HALF) / CELL), 0, n - 1) * n + clamp(Math.floor((x + HALF) / CELL), 0, n - 1), X = k => (k % n + .5) * CELL - HALF, Z = k => (Math.floor(k / n) + .5) * CELL - HALF;
// The village's houses (once the land is settled): no way leads through one, nor over its roof, which the map of heights would otherwise take for a floor one can step up to.
const inHouse = (land, x, z) => !!land.village && HOUSES.some(h => { const c = Math.cos(h.turn), s = Math.sin(h.turn), dx = x - h.x, dz = z - h.z, more = (h.eaves || 0) + .6; return Math.abs(dx * c - dz * s) < h.w / 2 + more && Math.abs(dx * s + dz * c) < h.d / 2 + more; });   // the walls, the eaves and a little more
const inTomb = (land, x, z) => { const w = land.tomb?.window; return !!w && x > w.x0 - 2 && x < w.x1 + 2 && z > w.z0 - 2 && z < w.z1 + 2; };   // the ground cut for the tomb (game/tomb.js) and 2 m round it
function walkable(land) {
  if (maps.has(land)) return maps.get(land); const tall = new Float32Array(n * n), cost = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const x = X(k), z = Z(k), y = tall[k] = land.ground(x, z), floor = Math.abs(y - land.height(x, z)) > .2, road = land.map('road', x, z), here = floor ? 0 : land.steep(x, z), worst = floor || road > .3 ? here : Math.max(here, land.steep(x + 1.3, z), land.steep(x - 1.3, z), land.steep(x, z + 1.3), land.steep(x, z - 1.3));
    cost[k] = y < -.5 || land.blocked(x, z, y + .5) || inHouse(land, x, z) || inTomb(land, x, z) ? 0 : worst > (road > .3 ? .95 : .82) ? 25 + 40 * worst : (1 + 2.4 * worst * worst + (y < .2 ? 1.5 : 0)) * (1 - .55 * road);   // steep ground is only for sliding down, when there is no other way
  }
  // Whether one may walk straight from a cell to each neighbour: a thin wall or a steep bank can stand between two open cells. Worked out when first asked, then kept.
  const bank = (x, z, y, u, v) => { const steps = Math.ceil(Math.hypot(u - x, v - z) / .75) || 1; for (let s = 1; s <= steps; s++) { const g = land.ground(x + (u - x) * s / steps, z + (v - z) * s / steps, y + 1); if (g - y > .86) return true; y = g; } return false; };   // rises more than he can climb within three quarters of a metre
  const pass = new Uint8Array(n * n * 9), open = (k, di, dj) => { const e = k * 9 + (dj + 1) * 3 + di + 1, q = k + dj * n + di; if (!pass[e]) pass[e] = land.clear(X(k), Z(k), X(q), Z(q), Math.max(tall[k], tall[q]) + 1) && !bank(X(k), Z(k), tall[k], X(q), Z(q)) ? 1 : 2; return pass[e] === 1; };
  const made = { tall, cost, open, bank }; maps.set(land, made); return made;
}
// The shortest comfortable way between two points, as a list of [x, z]. Null when there is none. closed: cells this guide found it could not pass.
export function route(land, from, to, closed) {
  const { tall, cost, open, bank } = walkable(land), free = k => cost[k] && !closed?.has(k), near = (x, z, y) => { let best = -1, d = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const k = key(x + i * CELL, z + j * CELL), e = Math.hypot(X(k) - x, Z(k) - z); if (free(k) && e < d && land.clear(X(k), Z(k), x, z, tall[k] + 1, 1.2) && !(y !== undefined && bank(x, z, y, X(k), Z(k)))) { d = e; best = k; } } return best; }, a = near(from.x, from.z, from.y), b = near(to.x, to.z); if (a < 0 || b < 0) return null;
  const far = new Float32Array(n * n).fill(1e9), back = new Int32Array(n * n).fill(-1), heap = [[0, a]], put = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, take = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; }; far[a] = 0;
  while (heap.length) { const [, k] = take(); if (k === b) break; const i = k % n, j = Math.floor(k / n); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj || i + di < 0 || j + dj < 0 || i + di >= n || j + dj >= n) continue; const q = k + dj * n + di, l = Math.hypot(di, dj) * CELL, climb = (tall[q] - tall[k]) / l; if (!free(q) || climb > .85 || climb < -2.2 || di && dj && !free(k + di) && !free(k + dj * n) || !open(k, di, dj)) continue; const d = far[k] + l * cost[q] * (1 + Math.max(0, climb) * 1.2); if (d < far[q] - 1e-3) { far[q] = d; back[q] = k; put([d + Math.hypot(X(q) - X(b), Z(q) - Z(b)) * .45, q]); } } }
  if (b !== a && back[b] < 0) return null; const way = [[to.x, to.z]]; for (let k = b; k >= 0; k = back[k]) way.push([X(k), Z(k)]); return way.reverse();
}

/* ---------- the journey ---------- */
const altar = id => ({ what: 'altar', ...ALTARS.find(a => a.id === id) }), gift = id => ({ what: 'gift', id, x: GIFT_PLACES[id][0], z: GIFT_PLACES[id][1] }), camp = id => ({ what: 'camp', ...CAMPS.find(c => c.id === id) });
// The village's errands: hear each person out until they ask, then the road camp, the Altar of Hermes, the net on the beach, and back to each for the thanks.
// A person's goal is the spot 1.6 m before them; until: what their task must have become before he leaves them.
const person = (id, until) => { const p = PEOPLE.find(o => o.id === id); return { what: 'person', id, until, x: p.x + Math.sin(p.face) * 1.6, z: p.z + Math.cos(p.face) * 1.6, at: { x: p.x, z: p.z } }; }, item = id => { const it = TASKS.find(t => t.item?.id === id).item; return { what: 'item', id, x: it.x, z: it.z }; };
export const ERRANDS = [person('keeper', 'asked'), person('fisher', 'asked'), person('herd', 'asked'), camp('road'), altar('a-cross'), item('net'), person('keeper', 'thanked'), person('fisher', 'thanked'), person('herd', 'thanked')];
export const JOURNEY = [altar('a-lookout'), camp('wreck'), gift('f1'), altar('a-lookout'), camp('road'), altar('a-cross'), camp('theatre'), gift('sandals'), altar('a-cross'), camp('grove'), altar('a-bay'), camp('bay'), altar('a-cross'), camp('camp'), gift('f3'), camp('wood'), gift('f2'), altar('a-watch'), camp('climb'), camp('ledge'), camp('temple'), altar('a-temple'), gift('bolt'), altar('a-temple'), altar('a-watch'), { what: 'giant', id: 'talos', x: 292, z: -150 }, altar('a-watch')];

// To the great serpent, and to what it guarded (?bot=beast).
export const HUNT = land => land.lair ? [{ what: 'beast', id: 'serpent', x: land.lair.x, z: land.lair.z }, { what: 'gift', id: 'f4', x: land.lair.stone.x, z: land.lair.stone.z }] : [];
const ASIDE = 16;   // while it lives, the autopilot's ways keep this far from its lair, unless it goes there
export function senses(land) {
  // In a fight: never step over an edge.
  const edge = (w, a) => [1.2, 2.4, 4].some(d => land.ground(w.hero.x + Math.sin(a) * d, w.hero.z + Math.cos(a) * d, w.hero.y) < w.hero.y - .7 - d * .7);
  // How far he could go that way before a wall or a column stops him, and the way nearest to a that is open (no wall within reach, no edge to fall from).
  const room = (w, a, far = 2.4) => { const h = w.hero, s = Math.sin(a), c = Math.cos(a); for (let d = .4; d <= far + .01; d += .4) { const o = { x: h.x + s * d, z: h.z + c * d }; land.push(o, .42, h.y); if (Math.hypot(o.x - h.x - s * d, o.z - h.z - c * d) > .2) return d - .4; } return far; };
  const open = (w, a, far = 2.4) => { let best = a, most = -1; for (const turn of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, 3.14]) { const b = a + turn; if (edge(w, b)) continue; const r = room(w, b, far); if (r >= far) return b; if (r > most) { most = r; best = b; } } return best; };

  // The small foes. He fights those he can get at; the player decides what to press, this only looks after walls, edges and fights that go nowhere.
  const far = (w, f) => Math.hypot(f.x - w.hero.x, f.z - w.hero.z), reach = (w, f) => { const h = w.hero, d = far(w, f); return d < 24 && Math.abs(f.y - h.y) < 2.5 + .35 * d && land.clear(h.x, h.z, f.x, f.z, Math.max(f.y, h.y) + 1) && (f.aware || even(h, f, d)); };
  // No cliff between them: whoever creeps up on somebody at the edge must not walk round him through the air.
  const even = (h, f, d) => { let y = h.y; for (let s = 1; s < d; s++) { const g = land.ground(h.x + (f.x - h.x) * s / d, h.z + (f.z - h.z) * s / d, y + 1); if (Math.abs(g - y) > 1.1) return false; y = g; } return true; };
  return { open, room, edge, reach };
}

export function createGuide(land, seed = 1, { powers = false, tomb = false, journey = JOURNEY, skill = 1, style = 'mixed' } = {}) {
  let s = seed * 7919 >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const g = { at: 0, way: null, step: 0, still: 0, last: null, aside: 0, side: 1, sat: 0, wait: 0, falls: 0, cleared: 0, stuck: [], noWay: new Set(), again: 0, since: 0, done: false, mistakes: new Map(), closed: new Set(), rested: null };   // closed is this guide's own: the shared map stays as the land made it, so the same seed always plays the same
  const go = (w, a, more) => ({ x: Math.sin(a), z: Math.cos(a), ...more });
  const closed = (w, h, goal) => { const l = land.lair, far = p => Math.hypot(p.x - l.x, p.z - l.z); if (!l || !w.foes.some(f => f.kind === 'serpent' && f.mode !== 'dead') || far(h) < ASIDE + 2 || far(goal) < ASIDE + 2) return g.closed; return { has: k => g.closed.has(k) || Math.hypot(X(k) - l.x, Z(k) - l.z) < ASIDE }; };
  const { open, room, edge, reach } = senses(land);
  const careful = (w, i) => { if (!i || Math.hypot(i.x, i.z) < .2) return i; const a = Math.atan2(i.x, i.z); for (const turn of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) if (!edge(w, a + turn)) return { ...i, x: Math.sin(a + turn), z: Math.cos(a + turn) }; return { ...i, x: 0, z: 0, dodge: false }; };
  function follow(w, goal, near = 2) {   // walk along the way, a little ahead of the feet
    const h = w.hero, gap = p => Math.hypot(p[0] - h.x, p[1] - h.z), d = gap([goal.x, goal.z]); if (d < near && land.clear(h.x, h.z, goal.x, goal.z, h.y + 1, 1.2)) return null;
    if (g.goal !== goal || !g.way && w.tick > g.again) { const way = route(land, h, goal, closed(w, h, goal)); if (!way) g.noWay.add(goal.id); Object.assign(g, { goal, way: way || [[goal.x, goal.z]], blind: !way, step: 0, since: way || g.goal !== goal ? w.tick : g.since, again: w.tick + 90 }); }
    if (!g.way) Object.assign(g, { way: [[goal.x, goal.z]], blind: true, step: 0 });
    while (g.step < g.way.length - 1 && (gap(g.way[g.step]) < 1.2 || gap(g.way[g.step]) < 4.2 && land.clear(h.x, h.z, ...g.way[g.step + 1], h.y + 1, .5) && !walkable(land).bank(h.x, h.z, h.y, ...g.way[g.step + 1]))) { g.step++; g.since = w.tick; }   /* cut a corner only where no wall or bank stands in the way */ const next = g.way[g.step], a = Math.atan2(next[0] - h.x, next[1] - h.z); if (!g.blind && gap(next) > 16) g.way = null;
    if (g.blind && w.tick > g.again) g.way = null;   // no way from here: he heads straight for it and asks again
    if (w.tick - g.since > 420) { g.stuck.push({ goal: goal.id, x: +h.x.toFixed(1), z: +h.z.toFixed(1) }); if (!g.blind) g.closed.add(key(...next)); g.way = null; g.since = w.tick; if (g.stuck.length > 40) { g.at++; g.stuck.length = 0; } }   // no headway for seven seconds: close that spot and look for another way
    if (w.tick % 60 === 0) { const moved = g.last ? Math.hypot(h.x - g.last.x, h.z - g.last.z) : 9; g.last = { x: h.x, z: h.z }; if (moved < 1.2 && h.clip !== 'rest') { g.still++; g.aside = 45; g.side = random() < .5 ? -1 : 1; } else g.still = 0; }
    const out = go(w, g.aside > 0 ? a + g.side * 1.3 : a, { sprint: d > 9 && !w.danger }); if (g.aside > 0) { g.aside--; if (g.aside === 20) out.jump = true; } return out;
  }
  const hire = style => createPlayer(STYLES[style] ? style : 'mixed', seed, { open, room, edge, reach, skill: clamp(.8 * skill) }); style = STYLES[style] ? style : 'mixed'; let player = hire(style);
  // Follow the measured walk under the cap. The approach to the bench stays west of the pivot.
  if (tomb && land.tomb) journey = TOMB.walk.map(([id, x, z]) => ({ id, x, z }));
  else tomb = false;
  function visit(w) {
    const h = w.hero, goal = journey[g.at];
    if (!goal) return {};
    if (goal.id === 'chamber' && !w.own.slain.includes('king') && w.tomb.bar) {
      const action = player(w); if (action) return { view: h.face, ...action };
    }
    if (goal.id === 'bench' && !w.has('f5') && w.near?.id === 'f5') return { use: true };
    const x = goal.x === -42.3 ? -42.5 : goal.x, dx = x - h.x, dz = goal.z - h.z, a = Math.atan2(dx, dz);
    if (Math.hypot(dx, dz) < .24) {
      if (goal.id === 'chamber' && !w.own.slain.includes('king')) return {};
      g.at += goal.id === 'chamber' && x === TOMB.centre.x ? 4 : 1;
      return {};
    }
    const jump = goal.id === 'threshold' && !h.air && (dx < 0 ? h.x > TOMB.threshold.x1 && h.x < -30.6 : h.x < TOMB.threshold.x0 && h.x > -33.3);
    return go(w, a, { view: a, jump });
  }
  function fight(w) {
    const h = w.hero, foes = w.foes.filter(f => f.aware && f.kind !== 'talos' && f.mode !== 'dead' && f.mode !== 'asleep' && reach(w, f)), input = player(w); if (!input) { g.fought = 0; g.crept = 0; return null; }
    if (!foes.length) {   // he creeps up on somebody who looks away, but not for ever
      g.fought = 0; g.crept = (g.crept || 0) + 1; return g.crept < 900 ? input : (g.crept > 1800 && (g.crept = 0), null); }
    g.crept = 0; const harm = foes.reduce((n, f) => n + f.hp, 0) + w.kills * 1e4; if (harm !== g.harm) { g.harm = harm; g.fought = 0; } if (++g.fought <= 1500) return input;
    // Nobody has been hit for 25 seconds: walk on, or if the fight is where he is going, break out into the open for four seconds and try again.
    if (g.fought > 2400) g.fought = 0; if (h.lock) return { x: 0, z: 0, lock: true }; const goal = journey[g.at]; if (!goal || Math.hypot(goal.x - h.x, goal.z - h.z) > 30) return null;
    if (g.fought < 1740) { const cx = foes.reduce((n, f) => n + f.x, 0) / foes.length, cz = foes.reduce((n, f) => n + f.z, 0) / foes.length; return go(w, open(w, Math.atan2(h.x - cx, h.z - cz), 4), { sprint: true }); } g.fought = 0; return input;
  }
  function duel(w) {   // the giant: stay at the heel, leave when a foot comes down, strike the head when he kneels
    const h = w.hero, f = w.foes.find(f => f.kind === 'talos' && f.mode !== 'dead'); if (!f || !f.aware) return null; const part = w.parts(f), heel = part.find(p => p.part === 'heel') || part[0], head = part.find(p => p.part === 'head'), aim = head || heel, d = Math.hypot(aim.x - h.x, aim.z - h.z), to = Math.atan2(aim.x - h.x, aim.z - h.z), from = Math.atan2(h.x - f.x, h.z - f.z), out = {}; if (!h.lock && Math.hypot(f.x - h.x, f.z - h.z) < 30) out.lock = true;
    for (const r of w.rings) { const gap = Math.hypot(h.x - r.x, h.z - r.z) - r.r; if (gap > .2 && gap < 2.6 && !h.air && h.safe < .1) return go(w, to, { ...out, jump: true }); }
    const m = GIANT[f.mode]; if (m) { const left = (m.at ?? m.from + .12) - f.t, danger = m.at ? (() => { const c = Math.cos(f.face), s = Math.sin(f.face), mx = m.x * (f.mode === 'stomp' ? f.side ?? 1 : 1), x = f.x + mx * c + m.z * s, z = f.z - mx * s + m.z * c; return Math.hypot(h.x - x, h.z - z) < m.r + .6; })() : Math.hypot(h.x - f.x, h.z - f.z) < m.far + .5 && Math.hypot(h.x - f.x, h.z - f.z) > m.near - .3 && Math.abs(bend(from - f.face)) < m.half + .3; if (danger && left > 0) { const name = f.mode + Math.round(w.tick - f.t * 60); if (!g.mistakes.has(name)) g.mistakes.set(name, random() > .82 * skill); if (left < .24 && !g.mistakes.get(name) && h.stamina > 0 && h.safe < .1) return go(w, from + (random() < .5 ? .6 : -.6), { ...out, dodge: true }); if (left < .9 && h.stamina > 25) return go(w, from, out); } }
    const calm = !m || f.t > (m.at || m.to) + .2; if (h.hp < w.max.hp * .5 && h.flasks > 0 && (calm || d > 10)) return d < 7 && !head ? go(w, from, { ...out, sprint: true, drink: random() < .05 }) : { x: 0, z: 0, ...out, drink: true }; if (w.has('bolt') && h.favour >= 50 && d < 13 && (f.mode === 'kneel' || calm && random() < .03)) return { x: 0, z: 0, ...out, call: true };
    if (d > aim.r + 1.5) { const behind = !head && Math.abs(bend(from - f.face)) < 1.6 && d < 14; return go(w, behind ? to - .75 * Math.sign(bend(from - f.face) || 1) : to, { ...out, sprint: d > 6 && h.stamina > 35 }); } if (h.stamina > 20) return { ...go(w, to), ...out, ...(head && h.stamina > 55 ? { heavy: true } : { attack: true }) }; return { x: 0, z: 0, ...out };
  }

  const guide = w => {
    const h = w.hero; let input = { x: 0, z: 0 }; if (h.clip === 'death') { if (!g.down) { g.down = true; g.falls++; g.way = null; } return input; } if (g.down && tomb) g.at = 0; g.down = false;
    if (tomb) return { ...input, ...visit(w) };
    if (w.resting) {
      g.rested = w.resting; g.sat++;
      if (powers && g.sat === 60) {
        const here = w.offer().find(o => o.altar === w.resting && o.ready);
        if (here) while (w.take(here.god)) {}   // he may have earned more than one step
      }
      if (g.sat > 100) {
        let grown = 0; while (w.own.kleos >= w.price() && grown++ < 40) w.grow(['vigour', 'might', 'vigour', 'breath', 'might', 'favour'][w.own.level % 6]);
        if (g.sat > 190) { g.sat = 0; w.rise(); }
      }
      return input;
    }
    g.sat = 0;
    const battle = careful(w, duel(w) || fight(w)); if (battle) { g.way = null; return { view: w.target() ? Math.atan2(w.target().x - h.x, w.target().z - h.z) : h.face, ...battle }; } if (h.hp < w.max.hp * .5 && h.flasks > 0) return { x: 0, z: 0, drink: true };
    let goal = journey[g.at]; if (!goal) { g.done = true; return input; } if (w.own.lost && g.falls < 12) { g.lost ||= { what: 'lost', id: 'lost', x: w.own.lost.x, z: w.own.lost.z }; if (g.lost.x !== w.own.lost.x) g.lost = null; else goal = g.lost; } else g.lost = null;
    const next = () => { g.at++; g.way = null; g.still = 0; g.wait = 0; g.rested = null; };
    if (goal.what === 'gift') { if (w.has(goal.id)) { next(); return input; } if (w.near?.what === 'gift' && h.clip !== 'interact') return { x: 0, z: 0, use: true }; input = follow(w, goal, .8) || go(w, random() * 6); }
    else if (goal.what === 'altar') { const here = w.near?.id === goal.id; if (g.rested === goal.id || here && g.wait++ > 600) { next(); return input; } if (here) return { x: 0, z: 0, use: true }; input = follow(w, goal, 1.5) || input; }   // ticked off once he has rested there; refused while a foe is about, he keeps asking (ten seconds at most, so one he cannot reach does not stop the journey)
    else if (goal.what === 'camp') { const alive = w.foes.some(f => f.camp === goal.id && f.mode !== 'dead'); input = follow(w, goal, 5); if (!input || !alive && Math.hypot(goal.x - h.x, goal.z - h.z) < 24) { if (alive && g.wait++ < 240) return { x: 0, z: 0 }; g.wait = 0; g.cleared++; next(); return { x: 0, z: 0 }; } }
    else if (goal.what === 'person') {   // E every half second while the talk runs (a press within .35 s of a line is not heard), until the task is where it should be and the talk is over
      const q = w.quests?.find(q => q.giver === goal.id), met = !q || (goal.until === 'thanked' ? q.state === 'thanked' : q.state !== 'unasked');
      if (w.talk?.who === goal.id) return { x: 0, z: 0, view: h.face, use: w.tick % 30 === 0 }; if (met) { next(); return input; }
      if (w.near?.what === 'person' && w.near.id === goal.id) { if (g.wait++ > 1800) { next(); return input; } return { x: 0, z: 0, view: h.face, use: w.tick % 30 === 0 }; }
      input = follow(w, goal, .5) || go(w, Math.atan2(goal.at.x - h.x, goal.at.z - h.z));
    }
    else if (goal.what === 'item') { if (!w.items?.some(i => i.id === goal.id)) { next(); return input; } if (w.near?.what === 'item' && h.clip !== 'interact') return { x: 0, z: 0, use: true }; input = follow(w, goal, .6) || go(w, random() * 6); }
    else if (goal.what === 'beast') { const f = w.foes.find(f => f.kind === 'serpent' && f.mode !== 'dead'); if (!f) { next(); return input; } input = follow(w, goal, 3) || { ...go(w, Math.atan2(f.x - h.x, f.z - h.z)), attack: w.tick % 30 === 0 }; }   // it wakes before he is there; then the player in him takes over
    else if (goal.what === 'giant') { if (!w.foes.some(f => f.kind === 'talos' && f.mode !== 'dead')) { next(); return input; } const t = w.foes.find(f => f.kind === 'talos'), f = t.round ? goal : t; input = go(w, Math.atan2(f.x - h.x, f.z - h.z), { sprint: true }); const way = Math.hypot(goal.x - h.x, goal.z - h.z) > 60 ? follow(w, goal, 4) : null; input = way || input; }
    else input = follow(w, goal, .6) || input;
    return { view: h.face, ...input };
  };
  // Another way of playing from now on, or the name of the present one: see STYLES in players.js.
  guide.play = name => { if (name) { style = STYLES[name] ? name : 'mixed'; player = hire(style); } return style; };
  guide.report = () => ({ goal: journey[g.at]?.id || 'finished', step: g.at, of: journey.length, falls: g.falls, stuck: g.stuck, no_way_to: [...g.noWay], done: g.done || g.at >= journey.length }); return guide;
}
