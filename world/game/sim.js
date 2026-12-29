// The rules of the arena, with no graphics in this file. Same seed and same inputs always give the same fight,
// so a script can replay it, a test can check it, and both models can trust what the state says.
import { Math } from './exact.js';
export const STEP = 1 / 60, RADIUS = 8.4;
export const MOVES = {
  attack1: { time: .42, hit: .237, damage: 20, reach: 2.2, arc: 1.25, push: 4, stop: 4 },
  attack2: { time: .42, hit: .225, damage: 20, reach: 2.2, arc: 1.25, push: 4, stop: 4 },
  attack3: { time: .62, hit: .381, damage: 45, reach: 2.5, arc: 1.7, push: 9, stop: 8 },
};
export const KINDS = {
  shade: { hp: 60, speed: 2.7, size: .45, reach: 1.7, windup: .6, rest: .9, damage: 12 },
  brute: { hp: 240, speed: 1.7, size: .8, reach: 2.5, windup: .95, rest: .95, damage: 28 },
};
export const THRUST = .16, CONTACT = .11, CONE = .9;   // seconds the spear travels, when it arrives, and how wide it reaches (radians each side)
const WAVES = [['shade', 'shade', 'shade'], ['shade', 'shade', 'shade', 'shade', 'shade'], ['brute', 'shade', 'shade']];
const ORDER = ['attack1', 'attack2', 'attack3'], SPEED = 5.5, DASH = { time: .24, speed: 17, rest: .5 };
const turn = (from, to, most) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.max(-most, Math.min(most, d)); };
const gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function createGame(seed = 1) {
  let s = seed >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hero = { x: 0, z: 0, face: 0, hp: 100, clip: 'idle', t: 0, starts: 0, queued: 0, dashRest: 0, safe: 0, combo: 0, comboLeft: 0 };
  const g = { hero, foes: [], wave: 0, waves: WAVES.length, pause: 1, freeze: 0, tick: 0, kills: 0, result: null, random };
  let events = [], nextId = 1;
  const go = clip => { hero.clip = clip; hero.t = 0; hero.starts++; };
  const inside = (o, size) => { const d = Math.hypot(o.x, o.z), most = RADIUS - size; if (d > most) { o.x *= most / d; o.z *= most / d; } };
  const alive = () => g.foes.filter(f => f.mode !== 'dead');

  function attack(input) {
    const name = ORDER[hero.comboLeft > 0 ? hero.combo : 0]; hero.combo = (ORDER.indexOf(name) + 1) % 3; hero.comboLeft = MOVES[name].time + .3; hero.queued = 0;
    if (Math.hypot(input.x, input.z) > .2) hero.face = Math.atan2(input.x, input.z);
    const aim = alive().map(f => ({ f, d: Math.hypot(f.x - hero.x, f.z - hero.z), a: Math.atan2(f.x - hero.x, f.z - hero.z) })).filter(o => o.d < 3.6 && gap(o.a, hero.face) < 1.7).sort((a, b) => a.d - b.d)[0];
    if (aim) hero.face = aim.a;
    go(name); events.push({ type: 'swing', move: name });
  }
  function strike(move) {
    for (const f of alive()) {
      const k = KINDS[f.kind], dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz);
      if (d - k.size > move.reach || d > .6 && gap(Math.atan2(dx, dz), hero.face) > move.arc) continue;
      f.hp -= move.damage; f.flash = .12; const push = move.push / (f.kind === 'brute' ? 3 : 1); f.vx = dx / (d || 1) * push; f.vz = dz / (d || 1) * push;
      const dead = f.hp <= 0; if (dead) { f.mode = 'dead'; f.t = 0; g.kills++; } else if (f.kind !== 'brute' || move.damage > 40 && f.mode !== 'windup' && f.mode !== 'strike') { f.mode = 'stagger'; f.t = 0; }
      events.push({ type: 'hit', x: f.x, z: f.z, damage: move.damage, dead, kind: f.kind }); g.freeze = Math.max(g.freeze, move.stop + (dead ? 3 : 0));
    }
  }
  function moveHero(input) {
    const h = hero, size = Math.hypot(input.x, input.z), wants = size > .2, old = h.t; h.t += STEP; h.dashRest -= STEP; h.safe -= STEP; h.comboLeft -= STEP; h.queued = input.attack ? .25 : h.queued - STEP;
    if (h.clip === 'death') return;
    if (h.clip === 'hurt') { if (h.t >= .3) go('idle'); return; }
    if (h.clip === 'dash') { h.x += Math.sin(h.face) * DASH.speed * STEP; h.z += Math.cos(h.face) * DASH.speed * STEP; if (h.t >= DASH.time) go('idle'); else return; }
    if (input.dash && h.dashRest <= 0) { if (wants) h.face = Math.atan2(input.x, input.z); h.dashRest = DASH.time + DASH.rest; h.safe = Math.max(h.safe, DASH.time + .05); go('dash'); events.push({ type: 'dash' }); return; }
    const move = MOVES[h.clip];
    if (move) {
      if (h.t < move.hit) { h.x += Math.sin(h.face) * 2.2 * STEP; h.z += Math.cos(h.face) * 2.2 * STEP; }
      if (old < move.hit && h.t >= move.hit) strike(move);
      if (h.queued > 0 && h.t > move.hit + .09) attack(input); else if (h.t >= move.time) go('idle');
      return;
    }
    if (h.queued > 0) return attack(input);
    if (wants) { const to = Math.atan2(input.x, input.z); h.face = turn(h.face, to, 14 * STEP); h.x += input.x / size * SPEED * STEP; h.z += input.z / size * SPEED * STEP; if (h.clip !== 'run') go('run'); }
    else if (h.clip !== 'idle') go('idle');
  }
  function moveFoe(f, busy) {
    const k = KINDS[f.kind], dx = hero.x - f.x, dz = hero.z - f.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz); f.t += STEP; f.flash -= STEP;
    f.x += f.vx * STEP; f.z += f.vz * STEP; f.vx *= .86; f.vz *= .86; f.speed = 0;
    const mode = m => { f.mode = m; f.t = 0; };
    if (f.mode === 'rise') { if (f.t > .7) mode('walk'); }
    else if (f.mode === 'stagger') { if (f.t > .38) mode('walk'); }
    else if (f.mode === 'rest') { f.face = turn(f.face, to, 2 * STEP); if (f.t > k.rest) mode('walk'); }
    else if (f.mode === 'strike') {
      if (f.t >= CONTACT && !f.landed) {
        f.landed = true;
        if (d - .3 < k.reach && gap(to, f.face) < CONE && hero.safe <= 0 && hero.hp > 0) {
          hero.hp = Math.max(0, hero.hp - k.damage); hero.safe = .75; hero.queued = 0; hero.comboLeft = 0; g.freeze = 5; hero.x += dx / d * .35; hero.z += dz / d * .35;
          go(hero.hp ? 'hurt' : 'death'); events.push({ type: 'hurt', damage: k.damage }); if (!hero.hp) { g.result = 'lost'; events.push({ type: 'lost' }); }
        }
      }
      if (f.t > THRUST) mode('rest');
    }
    else if (f.mode === 'windup') {
      if (f.t < k.windup * .6) f.face = turn(f.face, to, 3 * STEP);
      if (f.t >= k.windup) { mode('strike'); f.landed = false; events.push({ type: 'foe-swing', kind: f.kind }); }
    } else if (f.mode === 'walk') {
      f.face = turn(f.face, to, 6 * STEP);
      if (hero.hp <= 0) return;
      if (d < k.reach * .9 && (busy.count < 2 || f.kind === 'brute')) { busy.count++; mode('windup'); return; }
      const crowded = busy.count >= 2 && d < 3.4, a = crowded ? to + 1.5 * (f.id % 2 ? 1 : -1) : to, speed = k.speed * (crowded ? .6 : 1);
      if (crowded || d > k.reach * .8) { f.x += Math.sin(a) * speed * STEP; f.z += Math.cos(a) * speed * STEP; f.speed = speed; }
    }
  }
  return Object.assign(g, {
    // Advances one sixtieth of a second and returns what happened, for sound and effects.
    step(input = { x: 0, z: 0 }) {
      events = []; g.tick++;
      if (g.freeze > 0) { g.freeze--; if (input.attack) hero.queued = .25; return events; }
      moveHero(input);
      const busy = { count: g.foes.filter(f => f.mode === 'windup' || f.mode === 'strike').length };
      for (const f of g.foes) if (f.mode !== 'dead') moveFoe(f, busy); else { f.t += STEP; f.flash -= STEP; f.x += f.vx * STEP; f.z += f.vz * STEP; f.vx *= .9; f.vz *= .9; }
      g.foes = g.foes.filter(f => f.mode !== 'dead' || f.t < .9);
      const all = alive();
      for (const a of all) { for (const b of all) if (a.id < b.id) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, over = KINDS[a.kind].size + KINDS[b.kind].size + .6 - d; if (over > 0) { a.x -= dx / d * over / 2; a.z -= dz / d * over / 2; b.x += dx / d * over / 2; b.z += dz / d * over / 2; } } inside(a, KINDS[a.kind].size); }
      for (const f of all) { const dx = hero.x - f.x, dz = hero.z - f.z, d = Math.hypot(dx, dz) || .01, over = KINDS[f.kind].size + .35 - d; if (over > 0 && hero.clip !== 'dash') { hero.x += dx / d * over; hero.z += dz / d * over; } }
      inside(hero, .4);
      if (!g.result && !all.length && (g.pause -= STEP) <= 0) {
        if (g.wave === WAVES.length) { g.result = 'won'; events.push({ type: 'won' }); }
        else { const start = random() * 6.28; WAVES[g.wave].forEach((kind, i, list) => { const a = start + i / list.length * 6.28; g.foes.push({ id: nextId++, kind, x: Math.sin(a) * 6.4, z: Math.cos(a) * 6.4, face: a + Math.PI, hp: KINDS[kind].hp, mode: 'rise', t: -i * .12, vx: 0, vz: 0, flash: 0, speed: 0 }); }); g.wave++; g.pause = .9; events.push({ type: 'wave', wave: g.wave }); }
      }
      return events;
    },
    // A plain summary for tests and for the two models.
    state: () => ({ seconds: +(g.tick * STEP).toFixed(2), wave: g.wave, waves: g.waves, kills: g.kills, result: g.result, hero: { x: +hero.x.toFixed(2), z: +hero.z.toFixed(2), hp: hero.hp, clip: hero.clip }, foes: g.foes.map(f => ({ id: f.id, kind: f.kind, hp: f.hp, mode: f.mode, x: +f.x.toFixed(2), z: +f.z.toFixed(2) })) }),
  });
}

// Plays the fight by itself so nobody has to sit and test it. Deliberately not perfect: it reacts late about one time in three.
export function createBot(seed = 1) {
  let press = 0, side = 1, noticed = new Map(), n = seed;
  return g => {
    const h = g.hero, foes = g.foes.filter(f => f.mode !== 'dead' && f.mode !== 'rise'), input = { x: 0, z: 0, attack: false, dash: false }; press--;
    if (!foes.length || h.hp <= 0) { const d = Math.hypot(h.x, h.z); return d > 1.5 ? { ...input, x: -h.x / d, z: -h.z / d } : input; }
    const by = foes.map(f => ({ f, d: Math.hypot(f.x - h.x, f.z - h.z) })).sort((a, b) => a.d - b.d), { f, d } = by[0];
    for (const o of by) if (o.f.mode === 'windup' && o.d < KINDS[o.f.kind].reach + .7) {
      const key = o.f.id + ':' + Math.round((g.tick * STEP - o.f.t) * 10); if (!noticed.has(key)) { n = n * 16807 % 2147483647; noticed.set(key, n % 3 !== 0); }
      if (noticed.get(key) && o.f.t > KINDS[o.f.kind].windup * .6 && h.dashRest <= 0) { side = -side; const a = Math.atan2(h.x - o.f.x, h.z - o.f.z) + side * 1.1, to = Math.hypot(h.x + Math.sin(a) * 4, h.z + Math.cos(a) * 4) > RADIUS - 1 ? Math.atan2(-h.x, -h.z) : a; return { x: Math.sin(to), z: Math.cos(to), dash: true, attack: false }; }
    }
    input.x = (f.x - h.x) / d; input.z = (f.z - h.z) / d;
    if (d < 1.9 + KINDS[f.kind].size) { if (press <= 0) { input.attack = true; press = 9; } if (d < 1.2 + KINDS[f.kind].size) input.x = input.z = 0; }
    return input;
  };
}
