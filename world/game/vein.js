// The heel of the fallen giant, the night his vein is filled again (chapter two, from the beat 'dark' to 'stands' or 'lies'). Everybody Kestor let go comes back and pours in what he gave them; those he did not let go come and drink it out again;
// at nine breaths of ten Halios stands before the heel. With the tenth the nail goes back in, and the giant gets up (rise.js). All that night no man of the ship is anywhere else on the island.
// No graphics and no chance here; rules.js calls it only while tries.crew is on. Places are metres in the giant's own frame, as in pull.js: x to his left, z ahead. Saved: own.breaths, own.poured, own.held and own.son; how far the night has come (phase) is not.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { FOES, healthOf } from './fight.js';
import { NAIL, SHED, beside, pullAt, solidsOf } from './pull.js';
import { STEERSMAN } from './crew.js';
import { ALTARS } from './places.js';

export const VEIN = {
  hole: [-1.08, .08], high: .58, foot: [-1.05, 0],   // where the nail was drawn from the heel, how high over his ground, and the middle of that foot
  breaths: 10, nine: 9, near: 25, far: 45,   // the men begin when Kestor is this near, and wait while he is further off than far
  // The file. pours: a man at the vein, seconds; lands: when his breath is in; next: when the one behind him sets out; first, apart: metres from the vein to the second man, and from man to man; most: so many of them come at once. Metres a second: pace.
  pours: 1.6, lands: .9, next: 1.0, first: 2.0, apart: 1.5, most: 9, pace: 1.3,
  // Those with empty hands. They come with the first breath that is in it. four: at once; night: in one night; every: seconds from one to the next; from: metres off where they come out of the dark (gathers: seconds of it); sips: seconds for one breath. thirst: metres a second. room: metres they keep from each other.
  four: 4, night: 12, every: 2, from: 13, gathers: .9, thirst: 1.25, sips: 2.5, room: .8,
  // His own blood. step: seconds in which he walks up; breath: seconds for one; costs: health for one, and he keeps more than that; reach: metres from which E finds the vein.
  step: .35, breath: 2.4, costs: 10, reach: 1.7,
  words: 11.4, lines: 3, again: 1.6, bars: 2.3, comes: 3, struck: 5, deaf: 1.5,   // at nine: the seconds of what is said (story2.js, HEEL) and in how many lines; when he has heard it already; how far before the heel Halios stands; he fights once Kestor comes this near, or strikes this near; and so long no press counts when he is on his knees for the last time
  wakes: 200, tier: 3, more: 1.5,   // from how far off an altar is his from nine on; Halios in his last fight: his tier, and how much health more
  sets: 1.4, takes: .35, home: 1.05, drives: [1, .5814, .2326, 0], beats: 1.75,   // the nail: seconds until he stands again, when it leaves the ground and when it is in the hole; how far it stands out after each blow (pull.js, pullAt); how near a blow must fall
};
// Places at the vein, on the side where nothing of him lies: on a ring round the foot, at so many radians from straight behind it towards his right. OWN is Kestor's; whoever drinks takes his place while he is not there.
const on = a => [VEIN.foot[0] - Math.sin(a) * .88, VEIN.foot[1] - Math.cos(a) * .88];
export const OWN = on(.68), SPOTS = [on(-.36), on(-1.32), OWN], WATCHES = [on(-.75), on(.2), on(1.1)].map(([x, z]) => [VEIN.foot[0] + (x - VEIN.foot[0]) * 2.9, (z - VEIN.foot[1]) * 2.9]);
export const RING = { x: -4.6, z: -2.6, r: 8.4 }, HERALD = [-8.4, 3.4], BESIDE = [-5.4, 4.9];   // where the others stand and look on, round a middle on the open side; where Medon and Halios wait
export const AT_HEEL = new Set(['file', 'pours', 'gathers', 'thirst', 'sips', 'ring']);   // the modes this file moves a man in
const DONE = new Set(['last', 'own', 'full', 'drives']), STILL = new Set(['waits', 'nine', 'bars', 'duel', 'last', 'own', 'full', 'drives']);   // what does not begin anew when he goes away; when nobody drinks any more
const BLADE = new Set(['attack1', 'attack2', 'attack3', 'heavy', 'lunge', 'answer', 'shove', 'plunge', 'shoot']);   // Kestor's clips that Halios takes for an answer
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, bend = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + clamp(bend(to - from), -most, most);

// What a save says of it, made safe. Runs after cleanCrew.
export function cleanVein(o) {
  const told = id => o.story.includes(id), dark = told('dark') && o.slain.includes('talos'), night = dark && !told('stands') && !told('lies'), h = o.held, still = told('fire') && !told('lies') && !told('shore') && !told('gone'), put = (key, v, ok) => { delete o[key]; if (ok) o[key] = v; };
  const n = o.breaths, poured = night && Array.isArray(o.poured) ? [...new Set(o.poured.filter(n => n === STEERSMAN || o.freed?.includes(n)))] : []; put('breaths', n, night && Number.isSafeInteger(n) && n > 0 && n <= VEIN.breaths); put('poured', poured, poured.length > 0); put('held', h, still && Number.isFinite(h) && (h >= 17.5 && h < 24 || h >= 0 && h < 5)); put('son', true, dark && o.son === true);
}

// crew: crew.js. recruit: a foe as rules.js makes them. named(f, n): he is this man. kindOf(n): what he is. kills(f): the finishing blow would end him. stands(f): the third blow has fallen on the nail, and he gets up.
export function createVein({ w, own, hero, land, crew, minds, recruit, named, nameOf, kindOf, kills, say, go, ready, begun, bleeds, stands, on }) {
  const told = id => own.story.includes(id), night = () => on() && told('dark') && !told('stands') && !told('lies'), body = () => w.foes.find(f => f.kind === 'talos' && f.mode === 'dead' && f.kept);
  let V = null;   // the night as it stands; null while there is none
  const here = (f, [x, z]) => beside(f, x, z), breaths = () => own.breaths ?? 0, mine = f => f.camp === 'heel', men = () => w.foes.filter(mine), halios = () => w.foes.find(f => mine(f) && f.steers), tells = (how, more = {}) => say('heel', { how, breaths: breaths(), ...V?.at, ...more });
  const to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);

  /* ---------- who is there ---------- */
  const free = (x, z, r = .5) => !land.push({ x, z }, r, land.height(x, z)) && land.steep(x, z) < .8 && land.height(x, z) > .4;
  // A place beside him where somebody can stand: that one, or the nearest free ground round it that is about as high as his, never under his arm.
  function room(b, [x, z]) {
    const good = p => free(p.x, p.z) && Math.abs(land.height(p.x, p.z) - b.y) < 1.6, at = here(b, [x, z]); if (good(at)) return at;
    for (const r of [1.2, 2.2, 3.2, 4.4]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = [x + Math.sin(a) * r, z + Math.cos(a) * r], p = here(b, q); if (q[0] < -4.2 && good(p)) return p; } return at;
  }
  function comes(n, p, mode, more = {}) {
    const kind = kindOf(n), f = recruit(kind, p, VEIN.tier, { camp: 'heel', face: p.face ?? to(p, V.at), mode, bare: kind === 'brute', hp: 1, ...more }); f.y = land.height(f.x, f.z); w.foes.push(f); named(f, n); return f;
  }
  // The file stands from the vein outwards, bending a little: in the first direction in which every place of it is good ground.
  function line(b) {
    const [sx, sz] = SPOTS[0], out = (a, k) => { const far = VEIN.first + VEIN.apart * k, u = a + .035 * k; return beside(b, sx + Math.sin(u) * far, sz + Math.cos(u) * far); };
    const a = [2.8, 2.6, 3.0, 2.4, 3.2, 3.5, 3.8].find(a => Array.from({ length: VEIN.most }, (_, k) => out(a, k)).every(p => free(p.x, p.z))) ?? 2.8; return k => out(a, k);
  }
  function onlooker(b, k, n) { const a = -3.9 + (k + .5) / Math.max(n, 4) * 3.4, at = (u, v) => beside(b, RING.x + Math.sin(a + u) * (RING.r + v), RING.z + Math.cos(a + u) * (RING.r + v)), [u, v] = [[0, 0], [0, -1.4], [0, 1.4], [.13, 0], [-.13, 0], [.13, -1.4], [-.13, 1.4]].find(o => { const p = at(...o); return free(p.x, p.z) && Math.abs(land.height(p.x, p.z) - b.y) < 2.2; }) ?? [0, 0], p = at(u, v); return { ...p, face: to(p, V.at) }; }
  // They have come together: the ones he let go in a file, Halios by the giant's shoulder. Called when the beat is told, and whenever the land fills again.
  function gather() {
    const was = V; V = null; w.foes = w.foes.filter(f => !mine(f)); if (told('dark') && own.held !== undefined) w.foes = w.foes.filter(f => !crew.one(f)); const b = night() && body(); if (!b) return; const p = here(b, VEIN.hole), poured = own.poured ?? [], file = (own.freed ?? []).filter(n => !poured.includes(n) && n !== STEERSMAN);
    V = { phase: breaths() >= VEIN.breaths ? 'full' : 'waits', t: 0, at: { x: p.x, y: b.y + VEIN.high, z: p.z }, line: line(b), been: [], next: 0, woken: breaths() > 0, off: false, heard: was?.heard ?? false, said: was?.said ?? false, nail: null, from: 1, blows: 0, hit: 9, used: true, own: here(b, OWN) };
    file.slice(0, VEIN.most).forEach((n, k) => { const q = V.line(k); comes(n, { ...q, face: to(q, p) }, 'file', { freed: true, unarmed: true, given: 1, slot: k }); });
    file.slice(VEIN.most, VEIN.most + 3).forEach((n, k) => { const stand = onlooker(b, k + 1, 6); comes(n, stand, 'ring', { freed: true, unarmed: true, given: 1, stand }); });
    // The page closed, or a rest, while Halios knelt there: he kneels there still. While he was pouring: he pours.
    if (own.halios === 'knees') { const q = bars(b); own.breaths = VEIN.nine; Object.assign(comes(STEERSMAN, q, 'kneel', { steers: true, knows: true, most: Math.round(healthOf('brute', VEIN.tier) * VEIN.more) }), { balance: 0 }); }
    else if (breaths() === VEIN.nine && (own.halios === 'pours' || own.freed?.includes(STEERSMAN) && !poured.includes(STEERSMAN))) { V.phase = 'last'; comes(STEERSMAN, bars(b), 'file', { steers: true, freed: true, unarmed: true, slot: -1 }); }
    else if (!own.freed?.includes(STEERSMAN) && own.halios !== 'down' && breaths() < VEIN.breaths) { const q = room(b, BESIDE), stand = { ...q, face: to(q, p) }, hp = Math.round(healthOf('brute', VEIN.tier) * VEIN.more); comes(STEERSMAN, stand, 'ring', { steers: true, knows: true, bare: false, hp, most: hp, stand }); }
    w.paths?.keep(w.foes);
  }
  // All his men are home: he has gone ahead, and stands beside the giant with lowered spear until that night. Nobody is his foe there.
  function ahead() { const b = own.halios === 'waits' && on() && !told('stands') && !told('lies') && !men().some(f => f.ahead) && body(); if (!b) return; const p = room(b, BESIDE), q = here(b, VEIN.hole), most = healthOf('brute', VEIN.tier); comes(STEERSMAN, { ...p, face: to(p, q) }, 'calm', { ahead: true, knows: true, calm: true, bare: false, hp: most, most, t: 60 }); w.paths?.keep(w.foes); }
  // Who has not been let go, lies nowhere struck down, and has not come yet tonight, in the order of the camps.
  const thirsty = () => crew.all.filter(n => n !== STEERSMAN && !own.freed?.includes(n) && own.ended?.[n] !== 'dead' && !V.been.includes(n));
  function dark(b) {   // the next one, out of the dark on the open side of the heel, where Kestor is not
    const n = thirsty()[0]; let best = null, bd = -1; for (let i = 0; i < 12; i++) { const a = 1.7 + (V.been.length * 5 + i) % 12 * .28, p = beside(b, VEIN.hole[0] + Math.sin(a) * VEIN.from, VEIN.hole[1] + Math.cos(a) * VEIN.from), d = Math.min(Math.hypot(p.x - hero.x, p.z - hero.z), 14); if (d > bd + .5 && free(p.x, p.z, .8)) { bd = d; best = p; } }
    if (n && best) { V.been.push(n); comes(n, { ...best, face: to(best, V.at) }, 'gathers', { side: V.been.length }); }
  }
  function fades(f) { minds.cut(f, 'fades'); f.aware = false; f.freed = f.unarmed = true; if (hero.lock === f.id) hero.lock = null; }

  /* ---------- breaths ---------- */
  function fills(how, more) { own.breaths = Math.min(DONE.has(V.phase) ? VEIN.breaths : VEIN.nine, breaths() + 1); tells(how, more); }   // the tenth only once Halios has had his say
  function drinks(f) { if (breaths() <= 0) return; if (own.breaths > 1) own.breaths--; else delete own.breaths; tells('drunk', { id: f.id }); }
  const comers = () => men().filter(f => f.mode === 'file' || f.mode === 'pours' && !f.paid).length, most = () => V.phase === 'own' ? VEIN.breaths : STILL.has(V.phase) ? 0 : VEIN.nine - (V.phase === 'file' ? comers() : 0);   // how full Kestor himself can make it now: he does not take the place of a man who has come to pour

  /* ---------- Kestor at the heel ---------- */
  function offers() {
    const b = V && body(), sets = V?.phase === 'full'; if (!b || hero.air || hero.hp <= 0 || w.danger > 0 || !sets && breaths() >= most() || Math.abs(hero.y - b.y) > 1.5) return null;
    const p = here(b, sets ? [NAIL.x, NAIL.z] : OWN); return Math.min(Math.hypot(p.x - hero.x, p.z - hero.z), Math.hypot(V.at.x - hero.x, V.at.z - hero.z) - .4) > VEIN.reach ? null : { what: 'vein', id: sets ? 'sets' : 'blood', name: '', x: V.at.x, y: V.at.y, z: V.at.z };
  }
  function takes(n) {
    const h = hero, b = body(), sets = n.id === 'sets', p = here(b, sets ? [NAIL.x, NAIL.z] : OWN); if (!sets && h.hp <= VEIN.costs && !w.harmless) { say('gives-not', { id: 'vein', why: 'costs' }); return; }
    begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; land.push(p, .38, h.y); h.vein = { fromX: h.x, fromZ: h.z, x: p.x, z: p.z, n: 0, up: 0 }; h.face = sets ? b.face + NAIL.turn : to(p, V.at); go(sets ? 'sets' : 'bleeds'); tells(sets ? 'lifts' : 'opens');
  }
  const steps = (h, B) => { if (h.t - STEP < VEIN.step) { const u = smooth(h.t / VEIN.step); h.x = B.fromX + (B.x - B.fromX) * u; h.z = B.fromZ + (B.z - B.fromZ) * u; } };
  // His hand over the vein as long as E is down (input.use: world.js, player): a breath every `breath` seconds. It ends when he lets go, walks, leaps, rolls, is hurt, or has no blood to spare.
  function bleeding(input) {
    const h = hero, B = h.vein, over = () => { delete h.vein; ready(input); }; if (!V || !B) { over(); return; } steps(h, B); B.up = input.use ? 0 : B.up + STEP;
    if (breaths() >= most() || B.up > .12 || h.want || h.t > VEIN.step + .3 && Math.hypot(input.x, input.z) > .2) { over(); return; }
    if (h.t - VEIN.step < (B.n + 1) * VEIN.breath) return; B.n++; if (!w.harmless) bleeds(VEIN.costs); fills('bled'); if (h.hp <= VEIN.costs && !w.harmless) { say('gives-not', { id: 'vein', why: 'costs' }); over(); }
  }
  // He takes the nail up from the ground and sets it in the hole.
  function setting(input) { const h = hero; if (!V || !h.vein) { delete h.vein; ready(input); return; } steps(h, h.vein); if (V.phase === 'full' && h.t >= VEIN.home) { V.nail = 1; phase('drives'); } if (h.t >= VEIN.sets) { delete h.vein; ready(input); } }
  // The night at the heel is over, one way or the other. Halios goes back to his stone seat and waits there for whoever of his men is still out: also if he had gone ahead, or was struck down here (the dead of this island do not stay down).
  // own.son: he was struck down here, before his father's eyes; only what Medon says asks for it (story2.js).
  function over() { delete own.breaths; delete own.poured; if (own.halios === 'down') own.son = true; if (own.halios === 'down' || own.halios === 'knees') delete own.halios; else if (own.halios === 'waits' || own.halios === 'pours') own.halios = 'calm'; }
  const taken = () => V?.phase === 'drives' || hero.clip === 'sets' && hero.t >= VEIN.takes;   // it does not lie there any more
  const near = () => V?.phase === 'drives' && Math.hypot(V.at.x - hero.x, V.at.z - hero.z) < VEIN.beats;
  const draws = () => near() ? to(hero, V.at) : null;   // it draws his strokes, as it did when he struck it loose (rules.js, aim)
  // A blow of his that comes down where the nail stands out of the heel: the shield drives it in, and so does the heavy; anything else only rings on it. Answers whether it met it.
  function meets(name) {
    if (!near() || Math.abs(bend(to(hero, V.at) - hero.face)) > .9) return false; if (name !== 'shove' && name !== 'heavy') { tells('rings'); return true; } const b = body();
    V.from = V.nail; V.nail = VEIN.drives[++V.blows]; V.hit = 0; w.freeze = Math.max(w.freeze, 5); tells('driven', { blow: V.blows }); if (V.nail > 0) return true;
    for (const f of men()) fades(f); over(); V = null; stands(b); return true;
  }

  /* ---------- the men ---------- */
  const places = f => f.mode === 'thirst' || f.mode === 'sips' || f.mode === 'pours' || f.mode === 'file' && f.slot < 0, held = k => k === 2 && Math.hypot(hero.x - V.own.x, hero.z - V.own.z) < .75;
  function spot(f, k) { if (f.spot !== undefined && f.spot !== null && !held(f.spot)) return f.spot; const all = men().filter(o => o !== f && places(o)); return f.spot = k.find(k => !held(k) && !all.some(o => o.spot === k)) ?? null; }
  // Where he kneels who carries blood: a place that is free, or a thirsty man makes room for him. Null while three others pour: he waits a step behind them.
  function lets(f) {
    const k = spot(f, [0, 1, 2]); if (k !== null) return k; const o = men().find(o => (o.mode === 'thirst' || o.mode === 'sips') && Number.isInteger(o.spot) && !held(o.spot)); if (!o) return null;
    f.spot = o.spot; o.spot = null; if (o.mode === 'sips') { o.mode = 'thirst'; o.t = 0; } return f.spot;
  }
  // The bronze is solid for them too: his leg, his arm, the nail beside it.
  function clear(f, b = body()) {
    if (!b || f.through) return; const r = FOES[f.kind].size * .7; for (const [x, z, R] of limbs()) { const p = beside(b, x, z), dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || .01, over = R + r - d; if (over > 0) { f.x += dx / d * over; f.z += dz / d * over; } }
  }
  function apart(f) { if (f.through) return; for (const o of men()) { if (o === f || o.mode === 'dead' || o.mode === 'fades') continue; const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || .01, over = Math.min(VEIN.room - d, .02); if (over > 0) minds.put(f, f.x + dx / d * over, f.z + dz / d * over); } }
  // The way round him, for whoever has him between himself and where he wants to go: from corner to corner of a ring that stands clear of all his limbs (in his frame), the shorter way. Answers where to walk now: p itself once nothing of him is between.
  const CORNERS = [[-1, -1.7], [-3.5, -.4], [-4.3, 2.6], [-3, 4.9], [0, 6.6], [3, 5.9], [5, 3.4], [3.6, .4], [1.2, -.9]], limbs = () => taken() ? solidsOf('bowed', 1) : [...solidsOf('bowed', 1), SHED];
  const inFrame = (b, p) => { const c = Math.cos(b.face), s = Math.sin(b.face), x = p.x - b.x, z = p.z - b.z; return [x * c - z * s, x * s + z * c]; };
  function skirts(b, f, p) {
    const r = FOES[f.kind].size * .7 - .04, list = limbs(), from = inFrame(b, f), goal = inFrame(b, p), n = CORNERS.length;
    const open = (u, v) => { const dx = v[0] - u[0], dz = v[1] - u[1], l = dx * dx + dz * dz || 1; return list.every(([x, z, R]) => { const k = clamp(((x - u[0]) * dx + (z - u[1]) * dz) / l); return Math.hypot(u[0] + dx * k - x, u[1] + dz * k - z) > Math.min(R + r, Math.hypot(u[0] - x, u[1] - z), Math.hypot(v[0] - x, v[1] - z)) - 1e-6; }); };
    if (open(from, goal)) return p; const ends = CORNERS.map(c => open(c, goal)); let best = null, least = Infinity;
    CORNERS.forEach((c, i) => { if (!open(from, c)) return; for (const s of [1, -1]) { let far = Math.hypot(c[0] - from[0], c[1] - from[1]); for (let k = 0, j = i; k < n; k++) { const q = CORNERS[j]; if (ends[j] && far + Math.hypot(q[0] - goal[0], q[1] - goal[1]) < least) { least = far + Math.hypot(q[0] - goal[0], q[1] - goal[1]); best = c; } j = (j + s + n) % n; far += Math.hypot(CORNERS[j][0] - q[0], CORNERS[j][1] - q[1]); } } });
    return best ? here(b, best) : p;
  }
  // Which way Halios steps in the last fight when the giant lies between him and Kestor; null where nothing of him does (minds.js).
  const bends = f => { const b = V && mine(f) && body(), q = b ? skirts(b, f, hero) : hero; return q === hero ? null : to(f, q); };
  // Whoever carries blood to the vein gets there, whatever stands in his way, for the whole night hangs on it: has he not moved for a second and a half, he goes through the others and the bronze, and after four he is there.
  function comesOn(f, p) { const o = f.mark; if (!o || Math.hypot(f.x - o.x, f.z - o.z) > .4) { f.mark = { x: f.x, z: f.z, t: 0 }; return; } if ((o.t += STEP) > 1.5) f.through = true; if (o.t > 4) { f.x = p.x; f.z = p.z; } }
  function walks(f, p, speed, near = .12) {
    const d = Math.hypot(p.x - f.x, p.z - f.z); if (d < near) return true; const b = body(), q = b && !f.through ? skirts(b, f, p) : p, a = (d > 1.5 && w.paths?.on ? w.paths.chase(f, FOES[f.kind].size, q.x, q.z, land.height(q.x, q.z), { what: 'heel', near: .3 }) : null) ?? to(f, q); f.face = turn(f.face, a, 4 * STEP); f.speed = Math.min(speed, d / STEP); minds.put(f, f.x + Math.sin(a) * f.speed * STEP, f.z + Math.cos(a) * f.speed * STEP); return false; }
  const looks = f => { f.face = turn(f.face, to(f, V.at), 3 * STEP); };
  function move(f) {
    const b = body(); f.t += STEP; f.flash -= STEP; f.speed = 0; f.guard = false; if (!V || !b) return;
    if (f.mode === 'file') {   // in his place in the file; or his turn has come, or he has just drunk: to the vein
      if (f.slot < 0) {
        const k = lets(f), p = here(b, k === null ? WATCHES[f.id % 3] : SPOTS[k]); if (k === null) { delete f.mark; if (walks(f, p, VEIN.pace, .6)) looks(f); }
        else { comesOn(f, p); if (walks(f, p, VEIN.pace, .2)) { f.mode = 'pours'; f.t = 0; delete f.mark; delete f.through; tells('kneels', { id: f.id, first: !V.said }); V.said = true; } }
      } else if (walks(f, V.line(f.slot), VEIN.pace)) looks(f);
    } else if (f.mode === 'pours') {
      looks(f); if (!f.paid && f.t >= VEIN.lands) { f.paid = true; const name = nameOf(f); if (!own.poured?.includes(name)) (own.poured ??= []).push(name); if (own.halios === 'pours' && f.steers) own.halios = 'calm'; fills('poured', { id: f.id, name }); } if (f.t >= VEIN.pours) fades(f);
    } else if (f.mode === 'gathers') { if (f.t >= VEIN.gathers) { f.mode = 'thirst'; f.t = 0; } }
    else if (STILL.has(V.phase) && (f.mode === 'thirst' || f.mode === 'sips')) { f.mode = 'ring'; f.t = 0; f.spot = f.stand = null; }
    else if (f.mode === 'thirst') {
      const k = spot(f, V.phase === 'file' ? [1, 2] : [1, 2, 0]); if (k === null) { if (walks(f, here(b, WATCHES[f.id % 3]), VEIN.thirst, .6)) looks(f); } else if (walks(f, here(b, SPOTS[k]), VEIN.thirst, .25)) { f.mode = 'sips'; f.t = 0; }
    } else if (f.mode === 'sips') { looks(f); if (held(f.spot)) { f.mode = 'thirst'; f.t = 0; f.spot = null; } else if (f.t >= VEIN.sips) { f.t = 0; drinks(f); } }
    else if (f.mode === 'ring') { f.stand ??= onlooker(b, men().indexOf(f), men().length); if (walks(f, f.stand, VEIN.pace, .25)) f.face = turn(f.face, V.phase === 'duel' ? to(f, hero) : f.stand.face ?? to(f, V.at), 2 * STEP); }
    apart(f); clear(f, b); f.y += clamp(land.ground(f.x, f.z, f.y + .1) - f.y, -9 * STEP, 9 * STEP);
  }

  /* ---------- the night ---------- */
  function phase(name, more) { V.phase = name; V.t = 0; tells(name, more); }
  // Nine of ten are in it: everything stops. If he falls now he wakes at the altar nearest to the heel, not where he rested before.
  function nine() { hero.lock = null; const a = ALTARS.filter(a => own.lit.includes(a.id)).map(a => ({ id: a.id, d: Math.hypot(a.x - V.at.x, a.z - V.at.z) })).sort((a, b) => a.d - b.d)[0]; if (a && a.d < VEIN.wakes) own.altar = a.id; phase('nine'); }
  // Halios bars the heel: where he stands then, and from where he fights.
  const bars = b => { const p = here(b, [VEIN.hole[0] - VEIN.bars * .8, VEIN.hole[1] - VEIN.bars * .6]); return { x: p.x, z: p.z, face: to({ x: V.at.x, z: V.at.z }, p) }; };
  // Once a tick, before anybody moves.
  function step(input) {
    if (!night()) { if (V || men().some(f => f.mode !== 'fades' && !f.ahead)) { V = null; w.foes = w.foes.filter(f => !mine(f) || f.mode === 'fades'); } if (own.halios === 'waits') ahead(); return; }
    if (!V || !body()) { gather(); if (!V) return; } const b = body(), all = men(), H = halios(), away = Math.hypot(hero.x - V.at.x, hero.z - V.at.z), pressed = input.use && !V.used; V.t += STEP; V.hit += STEP; V.used = !!input.use; V.own = here(b, OWN);
    for (const f of all) if (!f.steers && !f.freed && (f.mode === 'wait' || f.mode === 'walk' || f.mode === 'idle')) { minds.cut(f, 'thirst'); f.aware = false; f.spot = null; }   // up from his knees, or from his back: he wants to drink, and nothing else
    if (V.phase === 'waits') { if (away < VEIN.near && hero.hp > 0) { if (own.halios === 'knees' && H) phase('last', { id: H.id, left: crew.left() }); else if (breaths() >= VEIN.nine) { if (H) nine(); else phase('own'); } else phase(all.some(f => f.mode === 'file') ? 'file' : 'thirst', { out: thirsty().length }); } return; }
    if (away > VEIN.far && !DONE.has(V.phase) && hero.hp > 0) { V.phase = 'waits'; if (H) { minds.cut(H, 'ring'); H.aware = false; H.stand = null; H.hp = H.most; } for (const f of all) if (f.mode === 'thirst' || f.mode === 'sips') { f.mode = 'ring'; f.spot = f.stand = null; } return; }
    if (V.phase === 'file' || V.phase === 'thirst') {
      // The gold in him draws the others: as soon as there is a breath in it they come, also while the file still pours.
      V.woken ||= breaths() > 0; V.next -= STEP; if (V.woken) { for (const f of all) if (f.mode === 'ring' && !f.freed && !f.steers) { f.mode = 'thirst'; f.stand = null; } if (V.next <= 0 && V.been.length < VEIN.night && all.filter(f => !f.freed && !f.steers && f.mode !== 'dead').length < VEIN.four) { V.next = VEIN.every; dark(b); } }
      const file = all.filter(f => f.mode === 'file').sort((a, b) => a.slot - b.slot), pours = all.filter(f => f.mode === 'pours');
      if (breaths() >= VEIN.nine) { if (!pours.length && !file.some(f => f.slot < 0) && !all.some(f => f.freed && (f.mode === 'drink' || f.mode === 'risen')) && hero.clip !== 'gives') { for (const f of file) { f.mode = 'ring'; f.stand = null; } nine(); } return; }
      if (V.phase === 'file' && !file.some(f => f.slot < 0) && !pours.some(f => f.t < VEIN.next) && breaths() + pours.filter(f => !f.paid).length < VEIN.nine) { if (file.length) for (const f of file) f.slot--; else if (!pours.length) phase('thirst', { out: thirsty().length }); }
    } else if (V.phase === 'nine') {
      if (!H) { phase('own'); return; } H.stand = bars(b); const all = V.heard ? VEIN.again : VEIN.words, one = VEIN.words / VEIN.lines; if (pressed && !V.heard) V.t = (Math.floor(V.t / one) + 1) * one;   // E: the next line
      if (V.t >= all - 1e-6 && (V.t > all + 6 || Math.hypot(H.x - H.stand.x, H.z - H.stand.z) < 1.5)) { V.heard = true; V.off = false; phase('bars', { id: H.id }); }
    } else if (V.phase === 'bars') {   // He stands there and waits: Kestor may drink, mend, even rest first. It begins when he comes, having been further off, or strikes.
      if (!H) { phase('own'); return; } H.stand = bars(b); const d = Math.hypot(H.x - hero.x, H.z - hero.z); V.off ||= d > VEIN.comes + 1; if (hero.hp > 0 && (V.off && d < VEIN.comes || d < VEIN.struck && BLADE.has(hero.clip))) { minds.cut(H, 'idle'); H.home = { x: H.stand.x, z: H.stand.z }; H.calm = false; minds.notice(H); phase('duel', { id: H.id }); }
    } else if (V.phase === 'duel') { if (!H) { own.halios = 'down'; phase('own', { struck: true }); } else if (H.mode === 'kneel' && H.bare && kills(H)) { own.halios = 'knees'; phase('last', { id: H.id, left: crew.left() }); } }
    else if (V.phase === 'last') { if (breaths() >= VEIN.breaths) phase('full', { given: true }); else if (!H || H.mode === 'dead') { own.halios = 'down'; phase('own', { struck: true }); } }
    if (V.phase === 'own' && breaths() >= VEIN.breaths) phase('full');
  }
  const last = f => !!f.steers && own.halios === 'knees';   // on his knees before the heel Halios takes what he would not take before his men
  // A man who has drunk at the heel turns round and pours it in. Answers whether that is so.
  function turns(f) { if (!V || !mine(f)) return false; f.mode = 'file'; f.t = 0; f.slot = -1; f.spot = null; f.unarmed = true; return true; }
  // For tests and addresses: so many breaths are in it, or this part of the night begins now.
  function set({ breaths: n, phase: name, heard } = {}) { if (n !== undefined) { if (n > 0) own.breaths = Math.min(n, VEIN.breaths); else delete own.breaths; gather(); } if (V && heard !== undefined) V.heard = heard; if (V && name) phase(name); return read(); }
  // For the page and the look. line: which of the lines at nine is being said. nail: metres it stands out of the heel, or null while it lies on the ground; hit: seconds since the last blow on it. herald: where Medon stands.
  const read = () => V && { phase: V.phase, t: V.t, line: V.phase === 'nine' && !V.heard ? Math.min(VEIN.lines - 1, Math.floor(V.t / (VEIN.words / VEIN.lines))) : null, breaths: breaths(), at: V.at, came: V.been.length, left: thirsty().length, blows: V.blows, taken: taken(), nail: V.nail === null ? null : pullAt(V.nail).out * (V.nail ? 1 : 0), from: pullAt(V.from).out, hit: V.hit };
  const herald = () => { const b = V && body(); if (!b) return null; const p = room(b, HERALD); return { x: p.x, z: p.z, face: to(p, V.at) }; };
  return { night, gather, holds: f => AT_HEEL.has(f.mode), safe: f => f.mode === 'gathers' || f.mode === 'ring', deaf: f => last(f) ? VEIN.deaf : null, move, step, offers, takes, bleeding, setting, taken, draws, meets, last, turns, clear, bends, patience: f => last(f) ? Infinity : null, read, set, over, herald };
}
