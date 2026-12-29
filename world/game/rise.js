// The bronze giant gets up again (chapter two): from the third blow on the nail until he stands in the surf beside the red ship and looks out to sea, where he stays. From the beat 'stands' on he is nobody's foe (f.risen).
// He goes the road of his rounds backwards, by the lake and the theatre, past the village, and down to the beach round the black ship. What the page draws him by is f.round, as on his rounds (rounds.js, walker.js).
// No graphics and no chance here; rules.js calls it only while tries.crew is on. Nothing of it is saved: whoever opens the page again after 'stands' finds him in the surf.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { at, LENGTH } from './rounds.js';
import { beside, solidsOf } from './pull.js';

export const RISE = {
  up: 14, frees: 3.2,   // seconds until he stands upright, and so long the bronze is solid as he knelt
  // Then he turns to a hero within `near` metres, for `finds` seconds at most, and looks down at him for `looks`, before he goes.
  near: 24, finds: 6, looks: 2.6,
  // How he walks: metres a second; how he gathers way and stops; how fast he turns, walking and on the spot; how far ahead on his way he looks.
  pace: 3.6, go: 2.4, stop: 3, turn: .46, spin: 1.05, gathers: 3.2, ahead: 9, behind: 1.2,
  // For a hero right before his feet (so far to the side, so far ahead), unless he goes the same way, he stops and waits, `awaits` seconds; then he goes round him, `berth` metres off. Whoever goes with him, within `with` metres and the same way, needs only to walk: the hero keeps his pace, a little before him (`leads`).
  lane: 2.2, before: 5.9, awaits: 2.5, berth: 4.5, with: 14, leads: 3, spares: .1,
  // Who is by the sea long before him does not wait for all of it: within `comes` metres of the place where he will stand. Unseen for `unseen` seconds he goes on from the furthest place of his way that nobody has seen for as long, `last` metres before the sea at least.
  comes: 170, unseen: 5, last: 90, shy: 14,
  arrives: 12,   // on his last metres he waits for nobody and goes round nobody: whoever stands where he will stand is set aside by his feet
};
// Where he stands in the end: up to his shins in the water, twenty-four metres from the red ship, his face to the open sea.
export const SURF = { x: -292, z: 249.5, face: -1.2 };
// Down from his road to there, every six metres (workshop, tosea.mjs): three metres and more from every rock and trunk, sixty from Philinna's fire.
const DOWN = [[19.1, 169.5], [13.4, 171.4], [7.6, 173], [1.8, 174.6], [-3.9, 176.2], [-9.7, 177.8], [-15.5, 179.4], [-21.3, 181], [-27.1, 182.6], [-32.8, 184.2], [-38.6, 185.8], [-44.4, 187.5], [-50.2, 189.1], [-56, 190.7], [-61.8, 191.9], [-67.7, 192.9], [-73.6, 194], [-79.5, 195.1], [-85.4, 196.2], [-91.3, 197.3], [-97.2, 198.3], [-103.2, 199.4], [-109.1, 200.5], [-114.8, 202.1], [-120.4, 204.2], [-126.1, 206.2], [-131.3, 209], [-136.4, 212.3], [-141.3, 215.7], [-145.8, 219.7], [-150.2, 223.7], [-154.2, 228.2], [-158.4, 232.4], [-163.9, 234.8], [-169.8, 235], [-175.7, 234.6], [-180.8, 231.4], [-185.9, 228.3], [-191, 225.2], [-196.1, 222], [-201.3, 218.9], [-206.6, 216.2], [-212.2, 214.1], [-217.9, 212.4], [-223.8, 211.4], [-229.5, 212], [-234.3, 215.3], [-240, 217.1], [-246, 217], [-252, 217], [-258, 217], [-264, 217], [-270, 217.1], [-274.6, 220.8], [-278.6, 225.3], [-281.5, 230.5], [-284.3, 235.8], [-287.2, 241.1], [-290, 246.4], [-292, 249.5]];
const FROM = 844;   // the metre of his round where DOWN begins
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), bend = a => Math.atan2(Math.sin(a), Math.cos(a));
const TURNS = Math.floor((LENGTH - 30 - FROM) / 6); export const WAY = [...Array.from({ length: TURNS }, (_, i) => { const p = at(FROM + 6 * (TURNS - i)); return [p.x, p.z]; }), ...DOWN];
const LONG = WAY.map(() => 0); for (let i = 1; i < WAY.length; i++) LONG[i] = LONG[i - 1] + Math.hypot(WAY[i][0] - WAY[i - 1][0], WAY[i][1] - WAY[i - 1][1]);
export const FAR = LONG[LONG.length - 1];   // his whole way, metres
// The place so many metres along it, and the metre of it that lies nearest to a place, looked for from metre s on, not further than `most` metres.
export function onWay(s) { s = clamp(s, 0, FAR); let i = 1; while (i < WAY.length - 1 && LONG[i] < s) i++; const u = (s - LONG[i - 1]) / (LONG[i] - LONG[i - 1]), [ax, az] = WAY[i - 1], [bx, bz] = WAY[i]; return { x: ax + (bx - ax) * u, z: az + (bz - az) * u }; }
export function metreOf(x, z, s = 0, most = FAR) {
  let best = s, bd = Infinity; for (let i = 1; i < WAY.length; i++) { if (LONG[i] < s || LONG[i - 1] > s + most) continue; const [ax, az] = WAY[i - 1], [bx, bz] = WAY[i], dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(ax + dx * u - x, az + dz * u - z), m = LONG[i - 1] + (LONG[i] - LONG[i - 1]) * u; if (d < bd - 1e-9 && m >= s - 1e-9 && m <= s + most) { bd = d; best = m; } } return best;
}

// talos: his numbers in rules.js; parts(f): where his feet are; nudge(x, z): the hero is set aside by so much; sole(f): where a step comes down; hidden(x, z): does the hero not see him there (rounds.js).
export function createRise({ w, own, land, say, talos, parts, nudge, sole, hidden, on }) {
  const { hero } = w, R = RISE, told = id => own.story.includes(id), giant = () => w.foes.find(f => f.risen), far = f => Math.hypot(hero.x - f.x, hero.z - f.z), to = (f, p) => Math.atan2(p.x - f.x, p.z - f.z);
  let went = 0;   // how fast he went a tick ago
  const looks = (r, how, until = 99) => { if (r.look === how) return; r.look = how; r.lt = 0; r.until = until; };
  const round = state => ({ state, m: 0, dir: -1, t: 0, s: 0, look: 0, lt: 0, until: 0, since: 99, bend: 0, sway: 0, stamp: 0, side: 1, turns: false, unseen: 0, spot: -1, spots: 0, waited: 0, passes: false, goes: null });
  // The third blow: the same giant who knelt there gets up.
  function begins(f) { for (const k of ['lies', 'firm', 'shed', 'kept', 'side', 'landed']) delete f[k]; delete own.felled; Object.assign(f, { risen: true, mode: 'rises', t: 0, hp: f.most ?? talos.hp, speed: 0, aware: false, strain: 0, beat: .6, turning: 0, spin: 0, round: round('rises') }); if (hero.lock === f.id) hero.lock = null; }
  // The land has filled again (rules.js, wakeLand). was: the giant who was on his way. In a journey opened again he stands in the surf already.
  function stays(was) { if (!on() || !told('stands')) return; if (was) { w.foes.push(was); return; } const f = { id: -4, kind: 'talos', camp: 'watch', home: { x: SURF.x, z: SURF.z }, ...SURF, y: land.height(SURF.x, SURF.z), hp: talos.hp, most: talos.hp, risen: true, round: round('sea') }; w.foes.push(f); arrives(f); }
  function arrives(f) { Object.assign(f, { ...SURF, y: land.height(SURF.x, SURF.z), mode: 'patrol', t: 9, speed: 0, aware: false, strain: 0, beat: .6, turning: 0, spin: 0, flash: 0, pause: 0 }); Object.assign(f.round, { state: 'sea', s: FAR, t: 0, look: 0, lt: 0, turns: false, goes: null }); }

  /* ---------- his feet ---------- */
  // off: how much quicker or slower his feet go so that he comes to stand over both of them (rounds.js, together).
  const fits = (f, left) => { const miss = left / talos.speed - ((.6 - f.beat) % 1.2 + 1.2) % 1.2; return 1 - clamp((miss - 1.2 * Math.round(miss / 1.2)) * talos.speed / Math.max(left, .5), -.2, .2); };
  function stride(f, v, k = 1) { f.speed = v; f.x += Math.sin(f.face) * v * STEP; f.z += Math.cos(f.face) * v * STEP; const was = f.beat; f.beat = (f.beat + STEP * v / talos.speed * k) % 2.4; if (was < 1.2 && f.beat >= 1.2 || f.beat < was) say('giant-step', { x: f.x, z: f.z, ...sole(f) }); }
  const spin = (f, v) => { f.spin = (f.spin || 0) + clamp(v - (f.spin || 0), -R.gathers * STEP, R.gathers * STEP); f.face += f.spin * STEP; f.turning = f.spin; };
  // He stands, or comes to a stand first, and turns on the spot to what lies `off` radians round. Answers whether he stands with it before him.
  const brakes = f => { if (went <= .05) return false; f.spin = 0; stride(f, Math.max(0, went - R.stop * STEP), fits(f, went * went / 2 / R.stop)); return true; };
  function stand(f, off = 0) { const r = f.round; if (brakes(f)) return false; r.turns = Math.abs(off) > (r.turns ? .06 : .3); spin(f, r.turns ? clamp(off * 2.4, -R.spin, R.spin) : 0); return !r.turns && Math.abs(f.spin) < .05; }
  // Where the hero is on the straight line from him to q: so far to its left, so far along it.
  const along = (f, q) => { const l = Math.hypot(q.x - f.x, q.z - f.z) || 1, s = (q.x - f.x) / l, c = (q.z - f.z) / l, dx = hero.x - f.x, dz = hero.z - f.z; return { side: dx * c - dz * s, on: dx * s + dz * c, s, c }; };
  // Past a hero who does not get out of his way: beside him, on the side that is nearer and free.
  function rounds(f, q) {
    const r = f.round; if (!r.passes) return q; const p = along(f, q); if (p.on < -1 || p.on > 12 || Math.abs(p.side) > R.berth) return q;
    const on = Math.max(p.on, 3), at = k => { const o = p.side + k * R.berth; return { x: f.x + p.s * on + p.c * o, z: f.z + p.c * on - p.s * o }; }, first = r.by || (p.side > 0 ? -1 : 1); for (const k of [first, -first]) { const o = at(k); if (!land.push({ ...o }, 1.7) && land.steep(o.x, o.z) < .6) { r.by = k; return o; } } return q;   // by: the side he has chosen, and he keeps to it
  }
  // Along his way; the last metres so that he comes to rest where he will stand.
  function walks(f) {
    const r = f.round; r.s = metreOf(f.x, f.z, r.s, 40); const left = FAR - r.s, wide = Math.min(Math.hypot(...['x', 'z'].map(k => onWay(r.s)[k] - f[k])), 30), q = rounds(f, onWay(r.s + R.ahead + wide * .8)), dx = q.x - f.x, dz = q.z - f.z, off = bend(Math.atan2(dx, dz) - f.face), d = Math.hypot(dx, dz) || 1;
    if (went * went / 2 / R.stop + .02 >= Math.hypot(SURF.x - f.x, SURF.z - f.z) && left < 6) { r.state = 'sea'; r.t = 0; return stand(f); }
    r.turns = Math.abs(off) > (r.turns ? .05 : went < .05 ? .3 : R.behind); if (r.turns) { if (!brakes(f)) spin(f, clamp(off * 2.4, -R.spin, R.spin)); return false; }
    const v = Math.min(R.pace, went + R.go * STEP), t = clamp(2 * v * Math.sin(off) / d, -R.turn, R.turn); if (went < .05) f.beat = t > 0 ? 1.8 : .6; f.face += t * STEP; f.turning = f.spin = t; stride(f, v, left < 13 ? fits(f, left) : 1); return false;
  }

  /* ---------- the hero beside him ---------- */
  const ahead = f => { const dx = hero.x - f.x, dz = hero.z - f.z, s = Math.sin(f.face), c = Math.cos(f.face); return { side: dx * c - dz * s, on: dx * s + dz * c }; };
  function waits(f) {
    const r = f.round, clear = () => { r.waited = 0; r.passes = false; r.by = 0; return false; }; if (FAR - r.s < R.arrives) return clear();
    // Who walks before him and goes his way is not in his way, nor for a moment after he stops.
    r.along = Math.hypot(hero.vx, hero.vz) > 1.5 && Math.cos(Math.atan2(hero.vx, hero.vz) - f.face) > .8 ? .25 : Math.max(0, (r.along ?? 0) - STEP); if (r.along > 0) return clear();
    const p = along(f, onWay(r.s + R.ahead)), near = hero.hp > 0 && Math.abs(hero.y - f.y) < 3, before = near && Math.abs(p.side) < R.lane && p.on > -.5 && p.on < R.before + (went < .5 ? .6 : 0);
    if (!near || Math.hypot(p.side, p.on) > 9 || p.on < -1) clear(); else if (before) r.waited += STEP; else r.waited = Math.max(0, r.waited - STEP); if (r.waited >= R.awaits) r.passes = true; return before && !r.passes;
  }
  // His feet never throw him: they set him aside, as gently as they can.
  function legs(f, most = .16) { if (hero.hp <= 0 || Math.abs(hero.y - f.y) > 1.8) return; for (const p of parts(f)) { const dx = hero.x - p.x, dz = hero.z - p.z, l = Math.hypot(dx, dz) || .01, over = p.r * .8 + .35 + R.spares - l; if (over > 0) { const n = Math.min(over, most); nudge(dx / l * n, dz / l * n); } } }
  // How fast the hero goes who walks beside him, heading that way: null, and he goes as he likes.
  function pace(heading) { const f = giant(); if (!f || f.round.state !== 'goes' || f.speed < 1 || far(f) > R.with || Math.cos(heading - f.face) < .8) return null; const p = ahead(f); return clamp(f.speed + (R.leads - p.on) * .5, 2, 5.5); }
  // A blow of the hero or his bolt: it rings, and he does not heed it.
  function struck(f, e) { say('hit', { id: f.id, ...e, damage: 0, dead: false, kind: 'talos', strong: false, balance: 0, behind: false }); w.freeze = Math.max(w.freeze, 2); if (!e.bolt) hero.late = .25; }

  /* ---------- set down further on ---------- */
  function slips(f) {
    if (w.clock % 15) return; const r = f.round, near = Math.hypot(hero.x - SURF.x, hero.z - SURF.z) < R.comes, gone = 15 * STEP; r.unseen = near && hidden(f.x, f.z) ? r.unseen + gone : 0; if (!near || FAR - r.s < R.last + 40) return;
    if (r.spot >= 0) { const p = onWay(r.spot); r.spots = hidden(p.x, p.z) ? r.spots + gone : -1; if (r.spots < 0) r.spot = -1; }
    if (r.spot < 0) for (let s = FAR - R.last; s > r.s + 40; s -= 8) { const p = onWay(s); if (hidden(p.x, p.z)) { r.spot = s; r.spots = 0; break; } }
    if (r.spot >= 0 && r.spots >= R.unseen && r.unseen >= R.unseen) { const p = onWay(r.spot), q = onWay(r.spot + 4); Object.assign(f, { x: p.x, z: p.z, y: land.height(p.x, p.z), face: Math.atan2(q.x - p.x, q.z - p.z) }); r.s = r.spot; r.spot = -1; r.unseen = 0; }
  }

  /* ---------- one sixtieth of a second ---------- */
  function step(f) {
    const r = f.round; went = f.speed; f.speed = 0; f.turning = 0; f.t += STEP; f.flash = (f.flash ?? 0) - STEP; f.aware = false; r.t += STEP; r.lt += STEP; r.since += STEP; const d = far(f), be = (state, more) => { r.state = state; r.t = 0; r.turns = false; if (more) say('giant', { how: more, x: f.x, y: f.y, z: f.z }); };
    if (told('shore') && r.state !== 'sea') { arrives(f); return; }   // he has rested till morning: the walk is over
    if (r.state === 'rises') {
      if (f.t < R.frees) { for (const [x, z, R0, high] of solidsOf('bowed', 0)) { const p = beside(f, x, z), dx = hero.x - p.x, dz = hero.z - p.z, l = Math.hypot(dx, dz) || .01, over = R0 + .35 - l; if (over > 0 && hero.y - f.y < high - .1) { const n = Math.min(over, .15); nudge(dx / l * n, dz / l * n); } } } else legs(f, .04);
      if (f.t >= R.up) { f.mode = 'patrol'; f.t = 0; be('finds', 'up'); } return;
    }
    if (r.state === 'finds') {   // he turns to him who gave him his blood back, and looks down
      const off = d < R.near && hero.hp > 0 ? bend(to(f, hero) - f.face) : null, there = stand(f, off ?? 0); if (off === null || r.look !== 2 && r.t > R.finds) { looks(r, 0); r.since = 0; be('goes', 'goes'); } else if (r.look === 2) { if (r.lt >= R.looks) { looks(r, 0); r.since = 0; be('goes', 'goes'); } } else if (there || Math.abs(off) < .5) { looks(r, 2, R.looks); say('giant-looks', { how: 2, first: false }); }
    } else if (r.state === 'goes') {
      if (waits(f)) { looks(r, 2); stand(f); } else { looks(r, d < 45 ? 1 : 0); walks(f); } slips(f); if (r.state === 'sea') looks(r, 0);
    } else {   // in the surf
      const there = stand(f, went > .05 ? 0 : bend(SURF.face - f.face)); if (there && !r.there) { r.there = true; say('giant', { how: 'sea', x: f.x, y: f.y, z: f.z }); }
    }
    f.y += clamp(land.height(f.x, f.z) - f.y, -3 * STEP, 3 * STEP); legs(f);
    const q = r.state === 'goes' ? onWay(r.s + 24) : null; r.goes = q && { x: q.x, z: q.z };   // where he looks as he walks (walker.js)
  }
  const near = o => { const f = giant(); return !!f && Math.hypot(o.x - f.x, o.z - f.z) < R.shy; };
  const read = () => { const f = giant(); return f ? { id: f.id, state: f.round.state, t: f.mode === 'rises' ? f.t : f.round.t, left: FAR - f.round.s, x: f.x, y: f.y, z: f.z, face: f.face, speed: f.speed } : null; };
  // For tests and the page's addresses: on his feet at once, so many metres before the sea (0: in the surf). null when he is not there or has not got up.
  function set(left = 0) { const f = giant(); if (!f || !Number.isFinite(left)) return null; if (left <= 0) { arrives(f); return read(); } const s = clamp(FAR - left, 0, FAR), p = onWay(s), q = onWay(s + 4); Object.assign(f, { mode: 'patrol', x: p.x, z: p.z, y: land.height(p.x, p.z), face: Math.atan2(q.x - p.x, q.z - p.z), speed: 0 }); f.round = { ...round('goes'), s }; return read(); }
  return { begins, stays, step, pace, struck, near, read, set };
}
