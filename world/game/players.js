// People who fight the small foes: one who answers every blow well, one beginner, and ten who know a single trick.
// The balance lab (tools/duel.mjs) plays them against each other's results, and the autopilot (guide.js) fights as 'mixed'.
// They press the same buttons as a person and see only what a person sees: how a foe stands, the shape on the ground, the flash, the knock, distances, the bars, an arrow coming and its gleam.
// They never read when a blow will land, and everything about a foe reaches them late, by a person's reaction.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { CHARGE, FOES, LEAD, MOVES } from './fight.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), bend = a => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.abs(bend(a - b));
const dice = seed => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// Seconds from seeing a thing to pressing the button, how much that varies, and what the browser and the screen add.
export const REACTION = { usual: { mean: .24, spread: .05 }, beginner: { mean: .40, spread: .10 }, screen: .05, fastest: .15 };
// The right answers to each blow (table d of the fight spec), and how often the mixed player picks each: the better ones more often.
export const ANSWERS = {
  king: { over: { turn: 4, side: 1, roll: 1 }, thrust: { turn: 4, side: 1, roll: 1 }, second: { turn: 4, roll: 1 }, wheel: { back: 4, roll: 1 } },
  shade: { thrust: { turn: 4, side: 3, roll: 1, block: 1 }, held: { turn: 4, roll: 1, side: 1 }, double: { block: 4, roll: 1 }, sweep: { jump: 4, back: 1, roll: 1 } },
  brute: { thrust: { turn: 4, side: 3, roll: 1 }, second: { turn: 3, side: 1, roll: 1 }, sweep: { jump: 4, roll: 1 }, bash: { back: 3, roll: 2 }, rush: { side: 4, roll: 1 } },
  archer: { arrow: { block: 3, turn: 3, side: 3, roll: 1 }, swat: { block: 3, roll: 1 } },
  serpent: { strike: { turn: 4, side: 2, roll: 1 }, double: { block: 4, roll: 1 }, lash: { jump: 4, roll: 1 }, rear: { roll: 3, side: 2 } },
};
// Arrows he sees: flying at him (closing) and nearer than this.
export const ARROWS_SEEN = 22;
export const STYLES = {
  masher: 'walks in, strikes without pause, never defends', roller: 'rolls at the flash, two strokes or a heavy', blocker: 'shield up, answers after each block',
  turner: 'only turns and strokes', stroller: 'circles, strikes after a miss', hopper: 'jumps and strikes, over and over', spinner: 'only heavy blows',
  backer: 'strikes, walks backwards, steps in again', shover: 'shoves, then heavy, over and over', leaver: 'runs off until they give up, then comes back quietly and strikes from behind',
  mixed: 'the right answer four times in five, and every blow in its place', beginner: 'rolls late, two strokes, drinks late',
};

/* ---------- eyes ---------- */
// What he knows of each foe. A change of pose, a flash or a raised shield reaches him after one reaction, places and bars after the usual one.
// The training man is nobody's foe outside a lesson: not seen as one. An archer's drawn bow is no flash: the arrow gleams in flight.
// Each arrow flying at him is seen as a blow of its own (list.arrows: kind 'archer', blow 'arrow', serial 'a' + its number), its coming and its gleam one reaction late.
function createEyes(roll, { mean, spread }) {
  const known = new Map(), flying = new Map(), normal = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(6.2832 * roll()), LATE = Math.round((mean + REACTION.screen) / STEP);
  const reaction = () => Math.round((Math.max(REACTION.fastest, mean + spread * normal()) + REACTION.screen) / STEP);
  return (w, reach) => {
    const h = w.hero;
    for (const f of w.foes) {
      if (f.kind === 'talos' || f.mode === 'asleep' || FOES[f.kind].never && !f.aware || Math.hypot(f.x - h.x, f.z - h.z) > 70) { known.delete(f.id); continue; }
      let s = known.get(f.id);
      const o = f.kind === 'serpent' ? w.beasts.middle(f) : f;   // of the serpent he watches the head
      if (!s) known.set(f.id, s = { id: f.id, kind: f.kind, size: f.kind === 'serpent' ? .45 : FOES[f.kind].size, sign: '', coming: [], trail: [], mode: 'idle', blow: null, serial: 0, flashed: -999, changed: w.tick,
        now: null, count: 0 });
      s.trail.push([o.x, o.y, o.z, f.hp, f.balance, f.face]); if (s.trail.length > LATE) s.trail.shift(); [s.x, s.y, s.z, s.hp, s.balance, s.face] = s.trail[0];
      const b = f.blow, lit = !!b?.lit && !b.quiet; if (b !== s.now) { s.now = b; if (b) s.count++; } const sign = [f.mode, b ? s.count : 0, lit, b?.landed, b?.run, f.guard, f.bare, f.aware].join();
      if (sign !== s.sign) {
        s.sign = sign; const last = s.coming.length ? s.coming[s.coming.length - 1].at : 0;
        s.coming.push({ at: Math.max(last, w.tick + reaction()), mode: f.mode, blow: b?.id ?? null, serial: b ? s.count : 0, n: b?.n ?? 0, lit, landed: !!b?.landed, run: !!b?.run,
          guard: f.guard, bare: f.bare, aware: f.aware });
      }
      while (s.coming.length && s.coming[0].at <= w.tick) {
        const next = s.coming.shift(), flash = next.lit && !(s.lit && s.serial === next.serial), fresh = next.serial !== s.serial && next.blow;
        if (next.mode !== s.mode) s.changed = w.tick; Object.assign(s, next); if (flash) s.flashed = w.tick;
          if (fresh) { s.told = w.tick; s.answer = null; s.done = 0; s.wary = !!FOES[s.kind]?.tears && (s.blow === 'thrust' || s.blow === 'second') && (s.bare || s.strings) && roll() < .6;
          if (next.n > 1) s.strings = true; }
      }
      s.d = Math.hypot(s.x - h.x, s.z - h.z); s.to = Math.atan2(s.x - h.x, s.z - h.z); s.reachable = !reach || reach(w, f);
    }
    for (const id of known.keys()) if (!w.foes.some(f => f.id === id)) known.delete(id);
    const seen = [...known.values()].filter(s => s.mode !== 'dead' && s.reachable); seen.arrows = arrows(w, h); return seen;
  };
  // An arrow: seen one reaction after it leaves the bow coming his way, its gleam one reaction after the gleam, its end (it met him, missed, stopped, or turned away) likewise.
  function arrows(w, h) {
    for (const a of w.arrows) {
      const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, coming = !a.back && !a.met && (a.vx * dx + a.vz * dz) / d > 0; let s = flying.get(a.n);
      if (!s) { if (!coming || d > ARROWS_SEEN) continue; flying.set(a.n, s = { id: 'a' + a.n, arrow: a.n, kind: 'archer', size: 0, aware: true, mode: 'unseen', blow: null, serial: 0, n: 0,
        lit: false, landed: false, flashed: -999, trail: [], coming: [], sign: '' }); }
      s.trail.push([a.x, a.z]); if (s.trail.length > LATE) s.trail.shift(); s.ends = 0;
      const sign = [!!a.lit, !coming].join(); if (sign !== s.sign) { s.sign = sign; const last = s.coming.length ? s.coming[s.coming.length - 1].at : 0;
        s.coming.push({ at: Math.max(last, w.tick + reaction()), mode: 'blow', blow: 'arrow', serial: s.id, n: 1, lit: !!a.lit, landed: !coming }); }
    }
    for (const [n, s] of flying) {
      if (!s.ends && !w.arrows.some(a => a.n === n)) { s.ends = 1; s.coming.push({ at: Math.max(s.coming.length ? s.coming[s.coming.length - 1].at : 0, w.tick + reaction()), mode: 'blow', blow: 'arrow',
        serial: s.id, n: 1, lit: s.lit, landed: true, gone: true }); }
      while (s.coming.length && s.coming[0].at <= w.tick) {
        const next = s.coming.shift(); if (next.gone) { flying.delete(n); break; } if (next.lit && !s.lit) s.flashed = w.tick; if (s.serial !== next.serial) { s.told = w.tick; s.answer = null; s.done = 0; }
        Object.assign(s, next);
      }
      if (s.trail.length) { const [x, z] = s.trail[0]; s.d = Math.hypot(x - h.x, z - h.z); s.to = Math.atan2(x - h.x, z - h.z); }
    }
    return [...flying.values()].filter(s => s.mode === 'blow' && flying.has(s.arrow));
  }
}

/* ---------- a player ---------- */
// open(w, angle): the nearest way that is free of walls and edges. room(w, angle): metres free that way. edge(w, angle): a drop that way. reach(w, foe): can he be fought from here?
// skill: how often mixed is right. flasks: false for a player who never drinks. answer, target and opening: for the exam of one single answer to one blow (style 'exam').
export function createPlayer(style = 'mixed', seed = 1, { open = (w, a) => a, room = () => 9, edge = () => false, reach = null, skill = .8, flasks = true, answer = null,
  target = null, opening = 'strokes' } = {}) {
  const roll = dice(seed * 7919 + 17), eyes = createEyes(roll, style === 'beginner' ? REACTION.beginner : REACTION.usual);
  const me = { tap: 0, side: 1, plan: null, until: 0, hold: null, guard: false, guardAt: -99, lockAt: 0, turned: 0, blows: 0, mood: 0, moodAt: 0, drinkAt: 0, last: '' };
  let h, w, tick, list, t, out;

  /* ---------- hands ---------- */
  const go = (a, more) => Object.assign(out, { x: Math.sin(a), z: Math.cos(a) }, more), stand = more => Object.assign(out, { x: 0, z: 0 }, more);
  // One press about eight times a second at most, as fast as a person taps.
  const tap = (key = 'attack', every = 7) => { if (tick - me.tap >= every) { me.tap = tick; out[key] = true; } return out; };
  const shield = () => { out.guard = true; if (!me.guard) out.guardTap = true; return out; };
  const pick = o => { const all = Object.entries(o); let r = roll() * all.reduce((n, [, v]) => n + v, 0); for (const [k, v] of all) if ((r -= v) < 0) return k; return all[0][0]; };
  const busy = () => h.clip in MOVES && h.clip !== 'plunge' || h.clip === 'charge', striking = () => h.clip in MOVES;
  const edgeTo = s => s.d - s.size;   // how far his blade must reach
  // Sideways round a foe, the same way round as long as there is room.
  function sideways(s, lean = 0) { const way = k => s.to + k * (1.57 - lean); if (edge(w, way(me.side)) || room(w, way(me.side)) < 1.6) me.side *= -1; return open(w, way(me.side)); }
  // A roll past him, so that he stays near enough to strike after it; straight away only when there is no room.
  function dodge(s, off = 1.2) {
    const a = [me.side, -me.side].map(k => s.to + k * off).find(a => !edge(w, a) && room(w, a) >= 2) ?? open(w, s.to + Math.PI); return go(a, { dodge: true });
  }
  function drink(below = .45, near = 3.2) {
    if (!flasks || h.flasks <= 0 || h.hp >= w.max.hp * below || tick < me.drinkAt || h.air) return false;
    if (list.some(s => s.aware && s.mode === 'blow' && !s.landed && (s.d < 5 || s.blow === 'rush')) || list.some(s => s.aware && s.d < near && !calmed(s))) return false;
      me.drinkAt = tick + 20; out.drink = true; return true;
  }
  // From the flash to the blow it is always the same beat, so he knows when it has passed and need not see it first. s.wary: this time he waits for the knock, in case another blow follows.
  const BEAT = Math.round((LEAD - (style === 'beginner' ? 0 : REACTION.usual.mean + REACTION.screen) + .05) / STEP);
  // With the shield up he waits until he feels the blow on it.
  const passed = s => s.mode === 'blow' && s.lit && !(s.blow === 'double' && s.n === 1) && !s.wary && (s.felt === s.serial || tick - s.flashed > BEAT + (s.answer === 'block' || s.answer === 'turn' || s.blow === 'rush' ? 8 : 0));
  const OPEN = new Set(['rest', 'knock', 'opened', 'reel', 'dazed', 'kneel', 'stagger', 'torn', 'stand']), calmed = s => OPEN.has(s.mode) || passed(s) || s.mode === 'blow' && s.landed && !s.wary;
  // Blows on their way: a foe's within reach, and every arrow he sees (the archer's drawn bow itself is none: its arrow is).
  const threats = () => list.filter(s => s.aware && s.mode === 'blow' && !s.landed && s.blow !== 'arrow' && !passed(s) && s.d < (s.blow === 'rush' ? 14 : s.kind === 'serpent' ? 9 : s.lit ? 5.2 : 6.5))
    .concat(list.arrows.filter(s => !s.landed && !passed(s))).sort((a, b) => b.lit - a.lit || a.d - b.d);

  /* ---------- answering one blow ---------- */
  // Does what this answer asks at this moment. Answers true when his hands are taken.
  function reply(s, how) {
    const since = tick - s.flashed, again = since < 14 && (!s.done || tick - s.done > 8);   // pressed once more if the first press was swallowed by a stroke
    if (how === 'none') return false;
    if (how === 'early') { if (!s.done) { s.done = tick; dodge(s); return true; } return false; }   // the mistake of rolling at the first movement
    if (how === 'side') { if (busy() && !s.lit) return false; go(sideways(s)); return true; }   // keeps walking from the first movement until it has passed
    if (how === 'block') { if (s.lit || striking() || tick - s.told > 6) { if (!h.air) shield(); if (s.d > 4 && !s.arrow) go(s.to); return true; } return false; }
    if (!s.lit) { wait(s, how); return true; }
    if (how === 'roll') { if (again && h.clip !== 'roll') { s.done = tick; dodge(s); } return true; }
    if (how === 'back') { if (again && h.clip !== 'backstep') { s.done = tick; stand({ dodge: true }); } return true; }
    if (how === 'turn') { if (!s.done) { s.done = tick; me.guard = false; } if (tick - s.done < 26) shield(); return true; }
    if (how === 'jump') { if (!s.done && !h.air) { s.done = tick; go(s.to, { jump: true }); } return true; }
    return false;
  }
  // Before the flash: stands ready where the answer works, and does not begin a stroke he cannot get out of. An arrow he waits for standing: running at it would bring it before its gleam had its time.
  function wait(s, how) { if (s.arrow) stand(); else if (how === 'jump' && s.d > 2.6) go(s.to); else if (how === 'turn' && s.d > 3.6) go(s.to); else if (s.d > 4.5) go(sideways(s)); else stand(); }
  // In the air over a sweep, or on purpose: the falling blow, as soon as it can be struck.
  function fallOn(s) { if (h.air && h.airTime > .28 && h.clip !== 'plunge') { go(s.to); out.attack = true; return true; } return h.air; }

  /* ---------- striking ---------- */
  // Walks to him and strikes as long as it pays. blow: 'strokes', 'heavy', 'full' (charged), 'held' (a stroke, then the heavy out of it).
  function attack(s, blow = 'strokes', least = 12) {
    if (h.clip === 'charge' || h.clip === 'heavy' && h.t <= CHARGE.at) { out.heavyHold = blow === 'full' && !h.full; return go(s.to); }
    if (s.mode === 'kneel' || s.mode === 'dazed') return edgeTo(s) > 1.8 ? go(s.to, { sprint: s.kind === 'archer' && s.d > 4 && h.stamina > 20 }) : tap();
    const near = blow === 'strokes' || blow === 'held' ? 2.3 : 3.6; if (edgeTo(s) > near) return go(s.to, { sprint: s.d > 7 && h.stamina > 60 }); go(s.to);
    if (h.stamina < least && !striking()) return stand(); if (blow === 'strokes') return tap();
    if (blow === 'held') { if (h.clip === 'attack1' || h.clip === 'attack2') { out.hold = true; return out; } if (!busy()) { tap(); out.hold = true; } return out; }
    if (!busy() || h.t > .3 && h.clip !== 'heavy') { tap('heavy'); out.heavyHold = blow === 'full'; } return out;
  }
  function nearest(of = list) { return of.filter(s => s.aware).sort((a, b) => a.d - (a.mode === 'kneel' || a.mode === 'dazed' ? 5 : 0) - (b.d - (b.mode === 'kneel' ? 5 : 0)))[0]; }
  // The lock: pressed when there is none, and flicked over to the foe he means when that one stays another.
  function lock() {
    if (tick < me.lockAt || !t || t.d > 18) return; const now = w.target(); if (now && now.id === t.id) return;
    me.lockAt = tick + 24; if (!now) out.lock = true; else if (roll() < .5) out.next = Math.sign(bend(Math.atan2(now.x - h.x, now.z - h.z) - t.to)) || 1;
  }

  /* ---------- the ways to play ---------- */
  const ways = {
    // Every one of them finishes a foe who kneels: the same button does it.
    masher() { drink(.35, 0); if (edgeTo(t) > 2.4 && !striking()) return go(t.to); go(t.to); return tap('attack', 6); },
    spinner() { if (drink()) return; if (edgeTo(t) > 4 && !striking()) return go(t.to); go(t.to); tap('heavy', 6); },
    hopper() {
      if (drink()) return; if ((t.mode === 'kneel' || t.mode === 'dazed') && !h.air) return attack(t); if (h.air) { fallOn(t); return go(t.to); } const flash = threats().find(s => s.lit);
        if (flash && !flash.done) { flash.done = tick; return go(t.to, { jump: true }); }
      if (edgeTo(t) > 3.4) return go(t.to); if (h.stamina > 20) return go(t.to, { jump: tick % 6 === 0 }); go(open(w, t.to + Math.PI));
    },
    roller() {
      for (const s of threats()) if (reply(s, s.answer = 'roll')) return; if (drink()) return; const n = list.filter(s => s.aware && edgeTo(s) < 2.6).length;
      if (calmed(t) && (t.mode !== 'rest' || me.blows < 2 || busy())) return strokes(2, n > 1 ? 'heavy' : 'strokes'); if (canPress(t)) return strokes(2, n > 1 ? 'heavy' : 'strokes'); hang(t);
    },
    beginner() {
      for (const s of threats()) if (s.lit && reply(s, s.blow === 'wheel' ? 'back' : 'roll')) return; if (drink(.25, 2.2)) return;
      if (threats().some(s => s.d < 3.4) && !striking()) return stand(); strokes(2, 'strokes');
    },
    blocker() {
      const due = threats(); if (h.answerLeft > 0 && h.clip === 'guardhit' && !due.some(s => s.lit)) { shield(); return tap(); } if (striking()) { out.guard = true; return; }
      // between two blows the shield comes down, or he never gets his breath back
      if (!due.length && drink()) return; if (t.mode === 'kneel' || t.mode === 'dazed') return attack(t); if (!due.length && h.stamina < 45) return hang(t, 4.6);
      if (due.some(s => s.blow === 'rush')) { shield(); return; } if (!due.length && canPress(t)) return attack(t); shield(); if (t.d > 2.6) go(t.to);
    },
    turner() {
      for (const s of threats()) if (reply(s, s.answer = 'turn')) return; if (drink()) return; if (h.clip === 'turned') return tap();
        if (calmed(t) || canPress(t)) return strokes(3, 'strokes'); hang(t);
    },
    stroller() {
      if (t.kind === 'king') me.side = 1;
      const due = threats()[0]; if (due && !busy()) return go(sideways(due)); if (drink()) return; if (calmed(t) || t.kind === 'archer' && canPress(t)) return strokes(3, 'strokes'); go(sideways(t, t.d > 3.4 ? .6 : t.d < 2.6 ? -.5 : 0));
    },
    backer() {
      const due = threats()[0]; if (due) { if (!busy()) go(open(w, due.to + Math.PI)); return; } if (drink()) return; if (calmed(t) || me.blows < 2 && canPress(t)) return strokes(2, 'strokes');
      if (t.d < 4.4) return go(open(w, t.to + Math.PI)); me.blows = 0; if (t.d > 5.4) go(t.to);
    },
    shover() {
      if (drink()) return; if (t.mode === 'kneel' || t.mode === 'dazed') return attack(t); if (t.mode === 'opened' || h.clip === 'shove' && h.t > .2) { go(t.to); return tap('heavy', 5); } if (h.clip === 'heavy') return;
      if (edgeTo(t) > 1.9) { go(t.to); if (t.d < 4) shield(); return; } if (h.stamina < 30) { shield(); return go(open(w, t.to + Math.PI)); } shield(); go(t.to); if (h.guard) tap('attack', 10);
    },
    leaver() {
      return go(open(w, t.to + Math.PI), { sprint: h.stamina > 25 });
    },
    mixed() { mixed(); },
    exam() { exam(); },
  };
  // Strokes while it pays: at most so many in a row, then a breath.
  function strokes(most, blow) { if (me.blows >= most && !busy() && t.mode !== 'kneel' && t.mode !== 'dazed' && t.mode !== 'reel') return hang(t); return attack(t, blow); }
  // May he walk up and strike this foe now? A shade without a raised shield, a bronze-shield who has lost his, or an archer (no shield) who is not swatting.
  const canPress = s => s.kind === 'archer' ? h.stamina > 28 && (s.mode === 'wait' || s.mode === 'walk' || s.mode === 'idle' || s.mode === 'rest' || s.mode === 'blow' && s.blow === 'arrow')
    : h.stamina > (s.kind === 'shade' ? 28 : 45) && (s.kind === 'shade' ? !s.guard : s.bare) && (s.mode === 'wait' || s.mode === 'walk' || s.mode === 'idle');
  // Waits for him at a good distance, gets his breath back, walks a little round him.
  function hang(s, at = FOES[s.kind]?.tears ? 3.5 : 3) {
    if (busy()) return; if (tick > me.moodAt) { me.moodAt = tick + 40 + Math.floor(roll() * 60); me.mood = roll(); if (roll() < .3) me.side *= -1; }
    if (s.d < at - .5) go(open(w, s.to + 2.5 * me.side)); else if (s.d > at + 1.2) go(s.to + .35 * me.side); else if (me.mood < .5) go(sideways(s)); else stand();
  }

  /* ---------- the one who can do everything ---------- */
  function mixed() {
    if (h.air) { const under = list.find(s => s.aware && s.d < 4.5); if (under) fallOn(under); return; }
    const due = threats(); for (const s of due) {
      if (!s.answer) {
        const right = ANSWERS[s.kind]?.[s.blow] ?? { roll: 1 };
          s.answer = roll() < skill ? pick(right) : ['early', 'none', 'side', 'block', 'roll'][Math.floor(roll() * 5)];
        // two at once: no walking round one of them
        if (s.answer === 'side' && due.length > 1) s.answer = 'roll'; if ((s.answer === 'block' || s.answer === 'turn') && h.stamina < 36) s.answer = 'roll';
      }
      if (reply(s, s.answer)) return;
    }
    if (h.clip === 'guardhit' && h.answerLeft > 0 && !due.length) { out.guard = true; return tap(); }   // the answer
    // he reels long enough for the full heavy, begun at once
    if (h.clip === 'turned' && (FOES[t.kind]?.tears || t.kind === 'serpent') && h.stamina > 42 && me.turned < .6) { me.full = true; tap('heavy'); out.heavyHold = true; return go(t.to); }
    const near = list.filter(s => s.aware && edgeTo(s) < 3.2).length, foe = t.kind;
    if (h.clip === 'charge' || h.clip === 'heavy' && h.t <= CHARGE.at) { out.heavyHold = me.full && !h.full; return go(t.to); }
    if (t.mode === 'kneel' || t.mode === 'dazed') return attack(t); if (drink(.55)) return;
    if (flasks && h.flasks > 0 && h.hp < w.max.hp * .45 && !calmed(t) && !busy() && !due.length && h.stamina > 10) return go(open(w, t.to + Math.PI), { sprint: true });   // hurt: makes room to drink
    if (foe !== 'king' && w.has('bolt') && h.favour >= 50 && t.d > 3 && t.d < 12 && !due.length && !busy()) return stand({ call: true });
    if (t.mode === 'reel') { if ((FOES[foe]?.tears || foe === 'serpent') && h.stamina > 42 && (h.clip === 'turned' || tick - t.changed < 10)) { me.full = true; tap('heavy'); out.heavyHold = true; return go(t.to);
      } return attack(t); }
    if (t.mode === 'opened' && FOES[foe]?.tears && h.stamina > 32 && me.blows < 1) { me.full = false; return attack(t, 'heavy'); }
    if (calmed(t) || canPress(t)) {
      if (me.moodAt < tick) { me.moodAt = tick + 120; me.mood = roll(); }
      if (near > 1 && h.stamina > 30) { me.full = false; return attack(t, me.mood < .5 ? 'held' : 'heavy'); }
      // out of the sprint: the lunge
      if (!busy() && t.mode !== 'kneel' && h.stamina > 55 && (t.d > 4.6 || h.speed > 6.6 && edgeTo(t) > 1.5)) { go(t.to, { sprint: true }); if (h.speed > 6.6 && edgeTo(t) < 4.2) tap();
        return; }
      return strokes(3, me.mood < .15 && h.stamina > 60 ? 'held' : 'strokes');
    }
    if (foe === 'king' && !t.bare && t.guard) { me.side = -1;
      if (bend(t.to + Math.PI - t.face) > .4) return stand();
      return go(sideways(t, t.d > 3.4 ? .6 : 0)); }
    if (foe === 'brute' && !t.bare && t.guard && t.mode === 'wait' && h.stamina > 60 && me.mood < .4 && t.d < 4.5) {   // he hides behind his shield: shove it aside
      if (edgeTo(t) > 1.7) { if (t.d < 3.4) shield(); return go(t.to); } shield(); go(t.to); if (h.guard) tap('attack', 12); return;
    }
    if (foe === 'shade' && near > 1 && h.stamina > 30) { me.full = false; return attack(t, 'heavy'); }
    if (foe === 'shade' && t.guard && h.stamina > 40 && t.d < 7) { if (edgeTo(t) > 1.7) { if (t.d < 3.4) shield(); return go(t.to); } shield(); go(t.to); if (h.guard) tap('attack', 12); return; }
    hang(t);
  }

  /* ---------- one single answer, for the lab's exam ---------- */
  // Waits for the blow, gives the one answer he knows, then the one opening he was told, until the foe is ready again.
  function exam() {
    if (h.air) { if (answer === 'jump') fallOn(t); return; } const due = threats();
      if (due.length) { me.done = due[0].blow; for (const s of due) if (reply(s, s.answer = answer?.[s.blow] ?? answer)) return; return; }
    if (!me.met) { if ((t.mode === 'blow' && t.landed || me.done && calmed(t)) && (!target || me.done === target)) me.met = true; else if (w.only === 'rush') return stand();
      else if (t.d > 3 && t.kind !== 'archer') return go(t.to); else return stand(); }
    if (t.mode === 'blow' && !t.landed && !passed(t) && !busy()) return stand();
    if (h.clip === 'guardhit' && h.answerLeft > 0 || h.clip === 'turned' && opening === 'strokes') { out.guard = h.clip === 'guardhit'; return tap();
      } if (calmed(t) || busy() || t.landed) attack(t, opening);
  }

  /* ---------- each tick ---------- */
  return world => {
    w = world; h = w.hero; tick = w.tick; out = { x: 0, z: 0 }; list = eyes(w, reach); const was = me.last; me.last = h.clip + h.plays;
    if (was !== me.last) {
      if (h.clip === 'turned') me.turned = roll(); if (h.clip === 'guardhit' || h.clip === 'turned') { const s = list.filter(s => s.mode === 'blow' && s.lit && s.d < 5).sort((a,
        b) => a.flashed - b.flashed)[0]; if (s) s.felt = s.serial; }
      if (h.clip in MOVES) me.blows++; else if (h.clip === 'roll' || h.clip === 'backstep' || h.clip === 'guardhit' || h.clip === 'turned' || h.clip === 'hurt' || h.clip === 'floored' || h.clip === 'crash' || h.clip === 'sunk' || h.clip === 'wakes') me.blows = 0;
    }
    if (striking()) me.struck = tick; else if (tick - (me.struck ?? 0) > 36) me.blows = 0; t = nearest(); if (h.hp <= 0) return out;
    // mixed takes the archers first: one within 16 m is his foe, unless another kneels near him
    if (style === 'mixed' && t) { const bow = nearest(list.filter(s => s.kind === 'archer' && s.d < 16)); if (bow && !(t.mode === 'kneel' && t.d < 4)) t = bow; }
    if (!t) { const s = sneak(); if (!s) { me.guard = false; return null; } } else { if (t.id !== me.target) { me.target = t.id; me.blows = 0; } ways[style](); if (style !== 'leaver') lock(); }
    // Nobody sets off from a standstill onto a drawn bow: the arrow would come before its gleam had its time. Already running, he keeps on (the archer then lowers it).
    if ((out.x || out.z) && h.speed < 4 && !h.air && list.some(s => s.kind === 'archer' && s.mode === 'blow' && s.blow === 'arrow' && !s.landed && s.d > 4.6 && s.d < 17
      && Math.cos(Math.atan2(out.x, out.z) - s.to) > .5)) Object.assign(out, { x: 0, z: 0, sprint: false, jump: false });
    const seen = w.target(); out.view = seen ? Math.atan2(seen.x - h.x, seen.z - h.z) : t ? t.to : h.face; me.guard = !!out.guard; return out;
  };
  // The leaver, when they have given up: waits far off until they stand still again, walks round out of their sight to their backs, and strikes from there.
  function creep() {
    const s = list.filter(s => !s.aware && s.mode === 'idle').sort((a, b) => a.d - b.d)[0]; if (!s) return null;
      const [x, , z] = s.trail[s.trail.length - 1], walks = Math.hypot(x - s.x, z - s.z) > .05; if (walks) { me.calm = tick; return s.d < 24 ? go(s.to + Math.PI) && s : s; }
    const a = Math.atan2(h.x - s.x, h.z - s.z), round = bend(a - s.face);
      if (s.d < 34 && s.d > 4 && Math.abs(round) < 2.4 && s.d > 16) { go(a + Math.sign(round || 1) * 1.6, { sprint: true }); return s; }
    if (Math.abs(round) < 1.75 && s.d > 3 && s.d < 16) { go(a); return s; } if (s.d < 17 && tick - (me.calm ?? 0) < 60 * 21) return s; go(s.to); if (s.d < 12) shield();
      if (edgeTo(s) < 1.6) tap(); return s;
  }
  // Nobody has noticed him yet, and one of them looks the other way: he walks up behind his shield, quietly, and finishes him.
  function sneak() {
    if (style === 'leaver') return creep(); if (style !== 'mixed') return null;
      const off = s => gap(Math.atan2(h.x - s.x, h.z - s.z), s.face), s = list.filter(s => !s.aware && !FOES[s.kind].never && s.mode === 'idle' && s.d < 13 && off(s) > 1.7).sort((a, b) => a.d - b.d)[0];
      if (!s) return null;
    if (s.d < 9) shield(); go(s.to); if (edgeTo(s) < 1.6) tap(); return s;
  }
}
