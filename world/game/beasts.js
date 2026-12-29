// The great serpent's mind: sleeping, waking, gliding round him, choosing a blow and carrying it, losing its balance, going home.
// Where each part of it is at any moment is in serpent.js, its numbers are in fight.js (FOES.serpent, BLOWS.serpent). What a blow does to the hero is decided in rules.js (meet), as for every foe.
// No graphics; chance only from the world's own random(), and none while it sleeps.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { BALANCE, BLOWS, CARRY, FINISH, FOES, LEAD, QUIET, READY, STOPS, TURNS, escape, outside, ticks } from './fight.js';
import { SERPENT, shapeOf } from './serpent.js';

const { PI, sin, cos, hypot, atan2, abs, min, max } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), bend = a => atan2(sin(a), cos(a)), EPS = 1e-6;
const K = FOES.serpent, LIST = BLOWS.serpent, DRAW = .5;   // DRAW: the last part of its rest, in which the head is drawn back up
const TWIST = 1.7, MID = .45;   // metres before the joint: the middle of the head

// meet(from, blow, more): the blow arrives; from is the place it is measured from, with the id and kind of the one who strikes. slay(foe), earn(favour), might(): as in rules.js.
export function createBeasts({ w, land, random, say, meet, slay, earn, might }) {
  const hero = w.hero, shape = shapeOf(land), view = () => w.view ?? hero.face, stop = n => { w.freeze = max(w.freeze, n); }, spot = {}, tmp = {};
  const lair = f => land.lair ?? f.home, away = (p, o = hero) => hypot(o.x - p.x, o.z - p.z), to = (p, o = hero) => atan2(o.x - p.x, o.z - p.z);
  const at = f => { const h = shape.before(f, MID, {}); return { id: f.id, kind: f.kind, x: h.x, y: h.y, z: h.z }; };
  // No wall between its neck and him, and no trunk or stone either (land.clear counts only walls).
  function open(f) { const d = away(f), a = to(f), s = sin(a), c = cos(a); if (!land.clear(f.x, f.z, hero.x, hero.z, max(f.y, hero.y) + 1)) return false; for (let m = .3; m < d; m += .1) if (shape.near(f.x + s * m, f.z + c * m, SERPENT.muzzle)) return false; return true; }

  // Asleep in its coil; or, without a lair (the lab, the practice ground), lying straight at a place, its head towards `face`.
  function create(o = null) {
    const f = { id: -3, kind: 'serpent', camp: 'lair', tier: 1, home: { x: land.lair?.x ?? o.x, z: land.lair?.z ?? o.z }, x: 0, y: 0, z: 0, face: 0, way: 0, trail: [], hp: K.hp, most: K.hp, balance: K.balance, steady: 9, mode: 'asleep', t: 0, vx: 0, vz: 0, flash: 0, speed: 0,
      aware: false, calm: true, guard: false, bare: false, blow: null, then: null, next: null, meant: 0, book: [], last: ['', ''], wait: 0, free: 0, out: 0, back: null, high: 1, side: 1, cast: 1, was: null, angry: false, lastHit: -1e6 };
    if (o) { Object.assign(f, { x: o.x, z: o.z, way: o.face, mode: 'hunt', aware: true, calm: false, wait: 1 }); shape.stretch(f); } else shape.rest(f);
    f.face = f.way; f.y = land.height(f.x, f.z); return f;
  }

  /* ---------- changing what it does ---------- */
  // The head starts from where it is, and after a lash the body lies where the tail came to rest.
  function become(f, mode, blow = null) { shape.mark(f); if (f.mode === 'blow' && f.blow?.id === 'lash') shape.settle(f); f.mode = mode; f.t = 0; f.blow = blow; if (!blow) { f.then = null; f.book = []; } f.next = null; }
  function wake(f) { if (f.mode !== 'asleep') return; become(f, 'rise'); f.aware = true; f.calm = false; f.out = 0; f.high = 1; say('beast-wakes', { ...at(f), name: K.name }); }
  function leave(f) { become(f, 'home'); f.aware = false; f.back = null; f.out = 0; }
  // Takes balance from it; at none it lies dazed. Answers how much it lost.
  function lose(f, n) {
    if (!(n > 0) || f.mode === 'dead' || f.mode === 'dazed' || f.mode === 'gripped') return 0; const was = f.balance; f.balance = max(0, was - n); f.steady = 0;
    if (f.balance <= 0) { become(f, 'dazed'); say('kneels', at(f)); stop(STOPS.kneels); } return was - f.balance;
  }
  const grip = f => become(f, 'gripped');
  // It tears free: out of the daze by itself, or after the sword went in and did not kill.
  function release(f, whole) { become(f, 'hunt'); f.balance = K.balance * (whole ? 1 : .6); f.wait = K.torn; say('beast-torn', at(f)); }
  function died(f) { become(f, 'dead'); f.speed = 0; f.aware = false; f.kept = true; }

  /* ---------- a blow of the hero ---------- */
  // Its parts, for the sword and the bolt: what is hit, where, how wide, and how many times the blow's own damage and balance it takes.
  const parts = f => shape.partsOf(f);
  // part: one of parts(). bolt: lightning takes its full balance from any part. Answers whether that killed it.
  function harm(f, part, move, name, { full = false, bolt = false, earns = true } = {}) {
    const first = f.mode === 'asleep' ? K.first : 1, damage = Math.round(move.damage * might() * part.damage * first), loss = move.balance * (bolt ? 1 : part.balance) * first, dx = part.x - hero.x, dz = part.z - hero.z, d = hypot(dx, dz) || 1, half = f.hp > f.most / 2;
    f.hp -= damage; f.flash = .12; f.lastHit = w.tick; const dead = f.hp <= 0; if (earns && !bolt) earn(dead ? 22 : (damage >= 45 ? 14 : 7) * (part.name === 'body' ? .5 : 1));
    say('hit', { id: f.id, x: part.x - dx / d * part.r * .6, y: part.y, z: part.z - dz / d * part.r * .6, damage, dead, kind: f.kind, part: part.name, strong: bolt || move.damage > 40 || part.name === 'head', move: name, balance: min(f.balance, loss), behind: false, full, ...(bolt ? { bolt } : {}) });
    if (!bolt) w.freeze = max(w.freeze, move.stop + (dead ? STOPS.dead : 0)); if (dead) { slay(f); return true; }
    if (f.mode === 'hunt') f.wait -= K.struck;
    if (f.mode === 'asleep') wake(f); else if (f.mode === 'home') { become(f, 'hunt'); f.aware = true; f.wait = .4; }
    if (half && f.hp <= f.most / 2 && !f.angry) { f.angry = true; say('beast-angry', at(f)); } lose(f, loss); return false;
  }

  /* ---------- choosing a blow ---------- */
  // How near he stands to its body, from the neck root back (the raised part does not count).
  function beside(f) { let least = 99; const q = f.trail; for (let i = 3; i < 36; i++) least = min(least, hypot(q[i * 3] - hero.x, q[i * 3 + 1] - hero.z)); return least; }
  function choose(f, d, a) {
    const only = w.only && LIST[w.only] ? w.only : null, off = abs(bend(a - f.way)), fits = [];
    for (const id of READY.serpent) {
      const b = LIST[id]; if (only && only !== id) continue;
      if (id === 'lash') { if (!only && off < K.front && beside(f) > K.body) continue; const l = shape.lashTo(f, hero); if (!l || l.far > b.reach + .2) continue; }
      else if (d < b.from || d > (id === 'rear' ? b.to : SERPENT.raised.low)) continue;
      if (b.weight > 0) fits.push({ id, weight: only ? 1 : b.weight * (id === 'rear' && f.angry ? 1.5 : 1) });
    }
    const fresh = fits.filter(o => !(f.last[0] === o.id && f.last[1] === o.id)), from = only || !fresh.length ? fits : fresh; if (!from.length) return null;   // never the same three times running, unless nothing else fits
    let roll = random() * from.reduce((n, o) => n + o.weight, 0); for (const o of from) if ((roll -= o.weight) < 0) return o.id; return from[from.length - 1].id;
  }
  // One blow, ready to be carried. unseen: it begins outside his picture, and takes longer.
  function make(id, n, unseen) {
    const { contact, again, stepAgain, from, to, weight, ...b } = LIST[id], hit = n > 1 ? again : contact * (unseen ? CARRY.unseen : 1);
    return { ...b, id, n, t: 0, lead: LEAD, glint: hit - LEAD, contact: hit, step: n > 1 ? stepAgain : b.step, behind: unseen, lit: false, landed: false, gone: 0 };
  }
  // Would these contacts come too close to another foe's, or to an arrow's?
  function clash(f, mine) { const apart = ticks(TURNS.apart), near = a => mine.some(b => b.from < a.to + apart && a.from < b.to + apart); return w.foes.some(o => o !== f && (o.book || []).some(near)) || w.arrows.some(a => a.book && near(a.book)); }
  // May this blow begin now? If so it does.
  function begin(f, id, d, a) {
    const b = LIST[id], unseen = outside(view(), hero, shape.before(f, MID, tmp)); let aim = null;
    if (hero.clip === 'finish' || hero.hp <= 0) return false;
    if (id === 'lash') { aim = shape.lashTo(f, hero); if (!aim || aim.far > b.reach + .2) return false; }
    else if (d < b.from || d > b.to || !shape.faces(f, a) || abs(bend(a - f.face)) > .5 || !open(f)) return false;
    const list = [make(id, 1, unseen)]; if (id === 'double') list.push(make(id, 2, false)); else if (id === 'strike' && !w.only && !unseen && random() < K.string[f.angry ? 1 : 0]) list.push(make('double', 1, false), make('double', 2, false));
    let t = w.clock; const mine = list.map((b, i) => { t += ticks(b.contact + (i ? CARRY.knock : 0)); return { from: t, to: t }; }); if (clash(f, mine)) return false;
    if (aim) { const s = Math.sign(aim.turn) || 1, swept = abs(aim.turn) + .3, over = .45; Object.assign(list[0], { at: aim.at + s * (over - swept) / 2, turn: aim.turn, side: s, half: (swept + over) / 2 }); }   // what the tail goes over: from where it lay to a little past him
    f.last = [f.last[1], id]; tell(f, list.shift()); f.then = list; f.book = mine; return true;
  }
  function tell(f, b) { const { then, book } = f; become(f, 'blow', b); f.then = then; f.book = book; b.behind ||= outside(view(), hero, shape.before(f, MID, tmp), .8); say('tell', { ...at(f), blow: b.id, n: b.n, behind: b.behind, stops: b.stops }); }

  /* ---------- carrying it ---------- */
  // Its forebody turns towards a, no further round than TWIST from where its body points, and always by way of the front: a neck cannot turn right about over its own back.
  const look = (f, a, rate) => { const off = clamp(bend(f.face - f.way), -TWIST, TWIST), want = clamp(bend(a - f.way), -TWIST, TWIST); f.face = bend(f.way + off + clamp(want - off, -rate * STEP, rate * STEP)); };
  // Which way it holds its head: at him, or past the trunk that stands before it there, by the side it leans to already.
  function past(f, a) {
    const D = 3.5 - 1.2 * f.high; if (shape.ahead(f, a, D)) return a; const side = bend(f.face - a) < 0 ? -1 : 1;
    for (let n = 1; n <= 9; n++) for (const s of [side, -side]) { const b = a + s * n * .15; if (abs(bend(b - f.way)) < TWIST && shape.ahead(f, b, D)) return b; } return a;
  }
  const go = (f, a, speed) => { const went = speed > 0 && shape.glide(f, a, speed * STEP); f.speed = went ? speed : 0; return went; };
  function carry(f, b, d, a) {
    b.t += STEP;
    if (!b.lit) {
      if (b.id !== 'lash') { look(f, a, b.n > 1 ? K.swift : K.look * 1.25); if (d > b.until) go(f, a, min(K.follow, (d - b.until) / STEP)); }
      if (b.t < b.glint - EPS) return;
      b.lit = true; b.line = to(f); const tip = shape.before(f, .85, {}), t = b.id === 'lash' ? shape.spineAt(f, SERPENT.body - .3, {}) : tip;
      if (b.id === 'rear') { const r = clamp(away(f), 2.6, 3.6 + b.step); b.aim = { x: f.x + sin(b.line) * r, z: f.z + cos(b.line) * r }; } else if (b.id !== 'lash') b.aim = { x: hero.x, z: hero.z };
      b.behind ||= outside(view(), hero, tip, .8); say('glint', { id: f.id, kind: f.kind, blow: b.id, n: b.n, behind: b.behind, stops: b.stops, x: t.x, y: t.y, z: t.z }); return;
    }
    if (!b.landed) {
      if (b.id !== 'lash') {
        const far = b.id === 'rear' ? hypot(b.aim.x - f.x, b.aim.z - f.z) - 3.5 : away(f) - b.reach, way = b.id === 'rear' || b.shield ? atan2(b.aim.x - f.x, b.aim.z - f.z) : b.line; look(f, way, K.swift);
        if (far > 0 && b.gone < b.step) { const n = min(b.step / (ticks(b.lead) * STEP), far / STEP); if (go(f, way, n)) b.gone += n * STEP; }
        // along the line he stood on at the flash, as far as he stands now: the neck reaches no further than it can
        if (b.id !== 'rear') { const r = min(away(f), b.reach + .3); b.aim = { x: f.x + sin(b.line) * r, z: f.z + cos(b.line) * r };
          // behind his shield he is bitten on the shield: its middle is .33 m to his left and .42 m before him; the jaws end .25 m short of the aim
          if (hero.guard && away(f) < b.reach + .3 && abs(bend(b.line + PI - hero.face)) < 1) { b.shield = true; const s = sin(hero.face), c = cos(hero.face); b.aim.x += .33 * c + .17 * s; b.aim.z += .17 * c - .33 * s; } }
      }
      if (b.t >= b.contact - EPS) arrive(f, b); return;
    }
    if (b.t < b.contact + CARRY.knock - EPS) return;
    if (f.then?.length && hero.hp > 0) return tell(f, f.then.shift());
    const rest = LIST[b.id].rest - CARRY.knock - DRAW; become(f, 'rest'); f.free = rest;
  }
  function arrive(f, b) {
    b.landed = true; f.book = f.book.slice(1); const o = shape.blowFrom(f, b), from = { id: f.id, kind: f.kind, x: o.x, z: o.z, face: o.face, y: land.height(hero.x, hero.z) };   // how high his feet are is measured over the ground he stands on: the animal is longer than the ground is level
    if (b.id === 'rear') say('beast-slam', { id: f.id, x: o.x, y: o.y, z: o.z });
    const bite = b.id === 'strike' || b.id === 'double', snout = shape.before(f, .95, {}), held = bite && shape.headAt(f, tmp).held > .3, wood = held && shape.near(snout.x, snout.z, .3);
    say('foe-swing', { ...at(f), blow: b.id, ...(wood ? { wood } : {}) });   // wood: its jaws close on bark
    if (bite && (held || !open(f)) && !escape(b, from, hero)) return say('miss', { ...snout, id: f.id, blow: b.id, how: 'cover' });   // a trunk held the head up, or he has stepped behind one: that saved him. A bite he rolled or stepped past by himself stays his own doing
    const how = meet(from, b, !!f.then?.length); if (f.blow !== b || f.mode !== 'blow') return;
    if (how === 'turned') { f.cast = bend(to(f) - f.way) < 0 ? 1 : -1; become(f, 'reel'); lose(f, K.turned); }
  }

  /* ---------- one sixtieth of a second ---------- */
  function move(f) {
    f.t += STEP; f.flash -= STEP; f.speed = 0; f.steady += STEP; if (f.mode === 'asleep') return sleep(f);
    if (f.steady > BALANCE.wait && f.mode !== 'dazed' && f.mode !== 'gripped' && f.balance < K.balance) f.balance = min(K.balance, f.balance + BALANCE.refill * STEP);
    const d = away(f), a = to(f), l = lair(f), gone = hero.hp <= 0 || !!w.resting;
    f.out = !gone && land.lair && away(l) > SERPENT.lair.leash + 4 ? f.out + STEP : 0;
    if (f.mode === 'gripped') { if (hero.clip !== 'finish' || hero.finish?.id !== f.id) release(f, false); }
    else if (f.mode === 'dazed') { if (f.t > K.dazed) release(f, false); }
    else if (f.mode === 'blow') carry(f, f.blow, d, a);
    else if (f.mode === 'rise') { look(f, past(f, a), K.look); if (f.t > K.rise) { become(f, 'hunt'); f.wait = K.wait[0]; } }
    else if (f.mode === 'reel') { if (f.t > K.reel) ready(f, .2); }
    else if (f.mode === 'rest') { if (f.t > f.free) ready(f, DRAW); }
    else if (f.mode === 'home') home(f, l, d, gone);
    else if (gone || f.out > K.out || d > K.lost) leave(f);
    else hunt(f, d, a);
    f.y = land.height(f.x, f.z); solid(f);
  }
  function ready(f, wait) { const [a, b] = f.angry ? K.angry : K.wait; become(f, 'hunt'); f.wait = wait + a + random() * (b - a); }
  function sleep(f) {
    if (hero.hp <= 0 || w.resting || abs(hero.y - f.y) > 5) { solid(f); return; } const d = away(lair(f)), v = hero.speed, head = shape.headAt(f, spot), near = hypot(hero.x - head.x, hero.z - head.z);
    const hears = d < (v > 6.5 ? K.loud : v >= QUIET.speed ? K.heard : K.quiet), sees = near < K.seen && abs(bend(to(head) - head.yaw)) < K.sees && land.clear(head.x, head.z, hero.x, hero.z, hero.y + 1.2);
    if (hears || sees) wake(f); solid(f);
  }
  function hunt(f, d, a) {
    const near = d < SERPENT.raised.low, [inner, outer] = K.ring, clear = open(f); f.high = clamp(f.high + (near ? 1 : -1) * SERPENT.raised.rate * STEP); look(f, past(f, a), K.look); f.wait -= STEP;
    if (f.wait <= 0 && near) {
      if (!f.next || (f.meant += STEP) > 1.6) { f.next = choose(f, d, a); f.meant = 0; }
      if (f.next && begin(f, f.next, d, a)) return;
    }
    const s = Math.sign(bend(f.way - a)) || f.side; let want = a, speed = K.speed;
    if (!near) speed = K.chase; else if (!clear) want = a + s * .8; else if (f.next && f.next !== 'lash') speed = d > 3 ? K.speed : K.drift;   // it turns in on him
    else if (d > outer + .8) want = a + s * .35; else { want = a + s * (PI / 2 + clamp(((inner + outer) / 2 - d) * .9, -1, 1)); speed = d < inner - .6 ? K.speed : K.drift; }   // round him, its body in an arc behind it
    go(f, want, speed);
  }
  // Back along its own way into the coil, healing; whoever comes after it is met.
  function home(f, l, d, gone) {
    f.hp = min(f.most, f.hp + K.heal * STEP); f.high = clamp(f.high - SERPENT.raised.rate * STEP); look(f, f.back === null ? past(f, f.way) : f.way, K.look);
    if (!gone && d < K.near && away(l) < SERPENT.lair.leash) { become(f, 'hunt'); f.aware = true; f.wait = .6; return; }
    if (!land.lair) return; const c = land.lair.coil;
    if (f.back === null || f.back < -8.5) {   // to a place out on the straight way in, or along that way once it is on it
      const m = c(0), u = (f.x - m.x) * sin(m.a) + (f.z - m.z) * cos(m.a), v = (f.x - m.x) * cos(m.a) - (f.z - m.z) * sin(m.a);   // along the way in (below 0: before the coil) and beside it
      const on = u < -4.5 && abs(v) < 2 || u < -2.2 && abs(v) < 1.2 && abs(bend(f.way - m.a)) < 1, out = c(-7.5), aim = on || f.back === -9 ? c(min(-.2, u + 2)) : out;   // near that place it turns in along the line: the place itself may lie inside its own circle
      if (on) f.back = -9; else if (f.back === -9 && u > -1) f.back = null;
      if (f.back === -9 && u > -2.2 && abs(v) < .3 && abs(bend(f.way - m.a)) < .5) { f.back = u; f.off = v; } else go(f, atan2(aim.x - f.x, aim.z - f.z), K.speed);
      if (f.t > 40 && (d > 60 || outside(view(), hero, f))) f.back = SERPENT.body;   // it could not get there, and nobody looks
    } else {
      f.back = min(SERPENT.body, f.back + K.speed * STEP); const p = c(f.back); f.off = (f.off ?? 0) * (1 - 1.6 * STEP); f.x = p.x + cos(p.a) * f.off; f.z = p.z - sin(p.a) * f.off; f.way = bend(p.a); shape.lay(f); f.speed = K.speed;
    }
    if (f.back >= SERPENT.body - EPS) { become(f, 'asleep'); shape.rest(f); Object.assign(f, { face: f.way, hp: f.most, balance: K.balance, calm: true, angry: false, back: null, last: ['', ''] }); say('beast-sleeps', at(f)); }
  }

  /* ---------- it is solid ---------- */
  // Keeps somebody (o: x, z, y, his half width) out of its body, its neck and its head; over a coil he can leap. most: so far at once.
  function push(f, o, size, most = .25) {
    if (f.mode === 'dead') return false; let moved = false; const long = shape.headAt(f, spot).long, out = (p, r, under, top) => { if (o.y > top - .08 || o.y + 1.6 < under) return; const dx = o.x - p.x, dz = o.z - p.z, d = hypot(dx, dz) || .01, over = r + size - d; if (over > 0) { const n = min(over, most); o.x += dx / d * n; o.z += dz / d * n; moved = true; } };
    if (hypot(o.x - f.x, o.z - f.z) > SERPENT.long + 1) return false;
    for (let d = 13; d > 0; d -= .3) { const p = shape.alongAt(f, d, tmp); if (abs(o.x - p.x) > 1.2 || abs(o.z - p.z) > 1.2) continue; out(p, p.r, p.y - .9 * p.r, p.y + .9 * p.r); }
    for (const m of [.25, .6]) { const p = shape.before(f, m, tmp); out(p, .2, p.y - .2, p.y + .2); } return moved;
  }
  function solid(f) {
    if (hero.hp > 0 && hero.clip !== 'finish' && push(f, hero, .3)) land.push(hero, .38, hero.y);
    for (const o of w.foes) if (o !== f && !FOES[o.kind]?.great && o.kind !== 'talos' && o.mode !== 'dead' && o.mode !== 'asleep' && o.mode !== 'gripped' && hypot(o.x - f.x, o.z - f.z) < 16) push(f, o, FOES[o.kind].size);
  }

  /* ---------- the finisher ---------- */
  // Where he stands for it: beside the skull, on his own side of it, never on its neck. null when it does not lie dazed near him.
  function finishAt(f) {
    if (f.mode !== 'dazed') return null; const p = shape.before(f, .12, {}), h = shape.headAt(f, spot); if (hypot(p.x - hero.x, p.z - hero.z) - .45 > FINISH.near || abs(p.y - hero.y) > FINISH.tall) return null;
    const off = bend(to(p) - h.yaw), a = h.yaw + (off < 0 ? -1 : 1) * clamp(abs(off), 1, 1.9); return { x: p.x + sin(a) * FINISH.standBeast, z: p.z + cos(a) * FINISH.standBeast, face: a + PI, at: { x: p.x, y: p.y, z: p.z } };
  }
  return { shape, create, wake, move, parts, harm, lose, grip, release, died, push, finishAt, middle: (f, out = {}) => shape.before(f, MID, out) };
}
