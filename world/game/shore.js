// The landing place beside the black ship, as rules (chapter two): the oars of the men who are home stand in the sand there; one morning the red ship comes in behind Leukon's boat and lies beside the wreck; and
// where her herald is, Medon, who came with her (w.guests), and Leukon while he is away from the village (w.people, away). At the end Kestor pushes her in, or goes aboard. Also here: the talks at Philinna's fire that begin by themselves (w.tells).
// No graphics and no chance; rules.js calls it only while tries.crew is on. The pictures are in real/redship.js and real/guests.js, the words in story2.js, the scenes in chapter.js. Saved are only the beats (own.story): sail, beach, asked.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { ALTARS } from './places.js';
import { fire, LIES, STANDS } from './story2.js';

export const WRECK = { x: -262, z: 236, turn: 2.3 };   // the black ship (village.js, PROPS)
// Twenty-nine oars in two rows on the bare sand south-west of the wreck, along her. Filled from the middle outwards, so that three look like a beginning and not like a corner.
const ROWS = [[-6, 15], [-7.6, 14]], c = Math.cos(WRECK.turn), s = Math.sin(WRECK.turn);
export const OARS = ROWS.flatMap(([b, n]) => Array.from({ length: n }, (_, i) => { const k = i % 2 ? (i + 1) / 2 : -i / 2, a = (k + (n % 2 ? 0 : -.5)) * 1.5; return { x: WRECK.x + a * c + b * s, z: WRECK.z + b * c - a * s, a, b }; }));
export const oarAt = k => OARS[Math.max(0, Math.min(OARS.length - 1, k))];

export const SHIP = {
  knelt: 6, from: 5.6, to: 15,   // so many men have knelt to him, and it is a day between these hours: she comes
  // Metres still to go. far: here she is first seen; off: or here, if he is looking that way; waits: here she lies off until he is within `comes` metres of the landing place, so that he sees her in.
  far: 240, off: 520, waits: 90, comes: 120,
  rows: 1.5, tows: 2.4, hurries: 3.2, eases: .12, gathers: .35,   // metres a second: far out, on the last stretch, and where nobody has seen her yet; how she slows and gathers way
  near: 7, leaves: 12, cut: .5,   // so near her bow the talk begins; it may begin again once he has been so far away; so long after it began, in the dark of the picture, Medon and Leukon are ashore
  // The last morning, if she is fast in the sand: seconds of pushing, metres she goes out; how near E works at her bow, and at her side to go aboard.
  push: 5, out: 6.5, bow: 2.4, side: 3.1,
  dusk: 17.8, dawn: 5.6,   // from dusk to dawn Medon is at Philinna's fire
};
// The talks at her fire. near: they begin when he is this near, in peace; far: they wait while he is further off than that; late: the hour after which Medon begins none, so that no dawn takes him away in the middle of a line. A line stands so many seconds (still) and one more for every so many letters; E turns it, but not in its first `turns`.
export const TELLS = { near: 13, far: 18, late: 3, still: 2, letters: 18, turns: .35, sits: 5, steps: 130 };   // sits: seconds he waits by the fire for Medon until it grows dark for a moment and he is there; steps: Philinna speaks of the giant's steps while he is this near to her fire
// The middle of her hull and the way her bow points as she lies: bow first in the sand, west of the wreck's stern. at(a, b): so far ahead of it, so far to her port side.
export const BERTH = { x: -268.39, z: 259.85, turn: 2.876 };
const fore = Math.sin(BERTH.turn), side = Math.cos(BERTH.turn); export const at = (a, b = 0) => ({ x: BERTH.x + fore * a + side * b, z: BERTH.z + side * a - fore * b });
// Her way in, metre by metre back from the berth: straight out of it, then in a wide bow to the south-west.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), bend = a => Math.atan2(Math.sin(a), Math.cos(a)), heads = left => { const u = clamp((left - 18) / 32); return BERTH.turn + (2.356 - BERTH.turn) * u * u * (3 - 2 * u); };
const LANE = [[BERTH.x, BERTH.z]]; for (let i = 1; i <= 541; i++) { const t = heads(i - .5), [x, z] = LANE[i - 1]; LANE.push([x - Math.sin(t), z - Math.cos(t)]); }
export function lane(left) { const l = clamp(left, 0, 540), i = Math.floor(l), u = l - i, [ax, az] = LANE[i], [bx, bz] = LANE[i + 1]; return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, turn: heads(l) }; }
// Where the two stand: before her bow, Medon turned to whoever comes down the beach; and he alone across the fire from Philinna.
// The morning after a night in which he let the giant lie: the mark of another keel, beyond the boat, where the sand rises as it does under her own.
export const MARK = { x: -278.4, z: 254.7, turn: 3.076 };
export const PLACES = { sand: { ...at(9.6, -2.6), face: 2.35 }, beside: { ...at(10.2, .4), face: 2.2 }, hearth: { x: -100.4, z: 261.7, face: -2.15 } };
// Which way the sea lies from an altar: where the lamp apart from the others stands (chapter.js).
export const SEAWARD = { 'a-watch': [600, 0], 'a-temple': [600, 0], 'a-bay': [-1000, -200] }, HERS = [-520, -40], HEARTH = { x: -102, z: 260.6 };   // and Philinna's fire
export const seaFrom = id => SEAWARD[id] ?? HERS;
// What stops his feet once she lies there: her hull and Leukon's boat, drawn up beside her. High for his feet, low for the eye.
const NONE = -1e9, HULL = [{ a: -.5, b: 0, w: 2.9, d: 8.2, high: 4, see: 1.7 }, { a: 5, b: 0, w: 1.5, d: 2.8, high: 4, see: 2.2 }, { a: -5.45, b: 0, w: 1.9, d: 1.7, high: 4, see: 1.7 }, { a: 5.6, b: 5.2, w: 1.5, d: 4.4, turn: .38, high: 2.6, see: .8 }];
function hull(land) {
  if (land.redShip) return land.redShip;
  const made = HULL.map(({ a, b, w, d, turn = 0, high, see }) => { const p = at(a, b), y = Math.max(0, land.height(p.x, p.z)), o = { ...p, w, d, turn: BERTH.turn + turn, top: NONE, eyeTop: NONE, wall: true }; return { o, top: y + high, eye: y + see }; }); for (const m of made) land.addSolid(m.o); return land.redShip = made;
}

// truce(camp): the men there lower their weapons for good; vein: the night at the heel, which knows where Medon stands there; nudge(x, z): the hero is set aside by so much.
// hush(): nobody of the twenty-nine drinks or speaks just now, and what was last said of them has been read.
export function createShore({ w, own, land, hero, say, go, ready, begun, nudge, truce, hush, vein, on }) {
  const told = id => own.story.includes(id), leukon = w.people.find(p => p.id === 'fisher'), HOME = leukon && { x: leukon.x, y: leukon.y, z: leukon.z, face: leukon.face }, bow = at(8), far = p => Math.hypot(hero.x - p.x, hero.z - p.z);
  const post = HOME && (land.near?.(HOME.x, HOME.z) ?? []).find(o => o.r && o.wall === false && Math.hypot(o.x - HOME.x, o.z - HOME.z) < .01), high = post && (post.high ??= post.top);
  let speed = 0, met = null, close = false, stays = false, held = 0, medon = null, unseen = {}, fresh = false, gathers = null;   // gathers: seconds since the talk of the last morning began
  w.ship = null; w.guests = []; if (post && post.top !== high) { post.top = high; land.solidCount++; }
  if (land.redShip) hulls(false);
  function hulls(up) { let changed = false; for (const m of hull(land)) { const top = up ? m.top : NONE; if (m.o.top !== top) { m.o.top = top; m.o.eyeTop = up ? m.eye : NONE; changed = true; } } if (changed) land.solidCount++; }
  const calm = () => w.danger === 0 && hero.hp > 0 && !hero.air && !w.resting && !w.talk;

  /* ---------- what he does not see ---------- */
  // A man or a sail may only come or go where he is not looking: far off, behind the eye, or behind a hill or a house.
  const covers = (ex, ez, y, x, z, top) => { const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz); for (let l = 3; l < d - 1; l += 3) if (land.height(ex + dx * l / d, ez + dz * l / d) > y + (top - y) * l / d) return true; return d < 150 && !land.clear(ex, ez, x, z, Math.max(y, top) - .4); };
  function hidden(x, z, away = 150, high = 1.8) {
    const dx = x - hero.x, dz = z - hero.z, d = Math.hypot(dx, dz), view = w.view ?? hero.face; if (d > away) return true; if (d < 9) return false; if (Math.abs(bend(Math.atan2(dx, dz) - view)) > 1.25) return true;
    const top = Math.max(land.height(x, z), 0) + high, bx = hero.x - Math.sin(view) * 4.5, bz = hero.z - Math.cos(view) * 4.5; return covers(hero.x, hero.z, hero.y + 1.7, x, z, top) && covers(bx, bz, Math.max(hero.y, land.height(bx, bz)) + 2.4, x, z, top);
  }
  // Both places have been out of his sight for half a second.
  function slips(id, from, to) { const ok = !!w.resting && far(from) > 45 && far(to) > 45 || hidden(from.x, from.z) && hidden(to.x, to.z); unseen[id] = ok ? (unseen[id] ?? 0) + STEP : 0; return unseen[id] >= .5; }

  /* ---------- the red ship ---------- */
  function sets(left, state = 'comes') { const p = state === 'comes' ? lane(left) : at(-out()); w.ship = Object.assign(w.ship ?? {}, { left, x: p.x, y: 0, z: p.z, turn: p.turn ?? BERTH.turn, state, sail: .1, speed, berth: BERTH }); }
  const out = () => { const u = clamp(held / SHIP.push); return SHIP.out * u * u * (3 - 2 * u); };
  function lands() { speed = 0; sets(0, 'lies'); hulls(true); }
  function comes() {   // one sixtieth of a second of her way in
    const s = w.ship, near = far(bow) < SHIP.comes; if (near) stays = true; const stop = stays || s.left < SHIP.waits - 1 ? 0 : SHIP.waits, room = s.left - stop, top = s.left > SHIP.far || near && s.left > SHIP.waits ? SHIP.hurries : s.left > SHIP.waits ? SHIP.rows : SHIP.tows;
    speed = room < .02 ? 0 : Math.min(top, speed + SHIP.gathers * STEP, Math.sqrt(2 * SHIP.eases * room) + .12); const left = Math.max(stop, s.left - speed * STEP); if (left > .02) { sets(left); return; }
    lands(); say('ship', { how: 'lies', x: at(6).x, z: at(6).z });
  }
  // Whoever stands in her way is set aside before she comes to him.
  function clears() { const s = w.ship, dx = hero.x - s.x, dz = hero.z - s.z, f = Math.sin(s.turn), g = Math.cos(s.turn), on = dx * f + dz * g, by = dx * g - dz * f, over = 1.85 - Math.abs(by); if (over > 0 && on > -7 && on < 9 && hero.y < 3) { const n = Math.min(over, .07) * (by < 0 ? -1 : 1); nudge(g * n, -f * n); } }

  /* ---------- Medon, and Leukon away from home ---------- */
  // Beside the altar where he rests: Medon behind him, his back to the sea.
  function besideAltar() {
    const a = ALTARS.find(o => o.id === own.altar) ?? ALTARS[0], [sx, sz] = seaFrom(a.id), sea = Math.atan2(sx - a.x, sz - a.z), up = land.height(a.x, a.z); let best = null, least = Infinity;
    for (const off of [0, .5, -.5, 1, -1, 1.4, -1.4]) for (const d of [3.4, 4.2]) { const p = { x: a.x - Math.sin(sea + off) * d, z: a.z - Math.cos(sea + off) * d }, score = land.steep(p.x, p.z) + .1 * Math.abs(off) + .3 * Math.abs(land.height(p.x, p.z) - up) + (far(p) < 1.8 ? 9 : 0) + (land.push({ ...p }, .6) ? 9 : 0); if (score < least) { least = score; best = p; } }
    return { ...best, face: bend(sea + Math.PI) };
  }
  function medonAt() {
    if (!told('sail')) return null; if (!told('beach')) return met >= SHIP.cut ? 'sand' : 'mast'; if (told('shore') || told('lies') || told('gone') || told('stands')) return 'sand';
    if (told('dark')) return vein.herald() ? 'heel' : medon?.place ?? 'hearth'; if (told('fire')) return w.resting && (medon?.place === 'altar' || kneels > 3 && own.held !== undefined) ? 'altar' : 'hearth'; if (w.tells?.id === 'fire') return 'hearth'; return own.hour >= SHIP.dusk || own.hour < SHIP.dawn ? 'hearth' : 'sand';
  }
  const leukonAt = () => !told('sail') || told('gone') ? 'home' : !told('beach') ? met >= SHIP.cut ? 'beside' : 'boat' : told('shore') || told('lies') ? 'beside' : 'home';   // in the last scene the page shows him at the steering oar (chapter.js, sails)
  const boat = () => { const s = w.ship, f = Math.min(20.5, s.left + 14); return { x: s.x + Math.sin(s.turn) * f, z: s.z + Math.cos(s.turn) * f, y: 0, face: s.turn }; }, aboard = a => { const s = w.ship; return { x: s.x + Math.sin(s.turn) * a, z: s.z + Math.cos(s.turn) * a, y: 1, face: s.turn }; };
  const spot = place => place === 'mast' ? aboard(.4) : place === 'boat' ? boat() : place === 'heel' ? vein.herald() : place === 'altar' ? besideAltar() : place === 'home' ? HOME : PLACES[place];
  const put = (o, p, place) => { Object.assign(o, { x: p.x, z: p.z, y: p.y ?? land.height(p.x, p.z), face: p.face, turn: p.face }); if (o === medon) o.place = place; else { o.back = null; if (place === 'home') delete o.away; else o.away = place; if (post) { const top = place === 'home' ? high : NONE; if (post.top !== top) { post.top = top; land.solidCount++; } } } };
  let kneels = 0;
  function people(force) {
    kneels = w.resting ? kneels + STEP : 0; const m = medonAt(); if (!m) { if (medon) { medon = null; w.guests = []; } } else {
      if (!medon) { medon = { id: 'medon', name: 'Medon', x: 0, y: 0, z: 0, face: 0, turn: 0, state: 'idle', look: null, gesture: 'none', toward: null, since: 0, place: null }; w.guests = [medon]; }
      if (m === 'mast') put(medon, spot(m), m); else if (m !== medon.place) { const to = spot(m), now = force || !medon.place || medon.place === 'mast' || m === 'altar' || waited(m); if (now || slips('medon', medon, to)) { put(medon, to, m); unseen.medon = 0; medon.gesture = m === 'altar' ? 'leans' : 'none'; medon.since = 0; } }
      const T = w.tells?.id === 'fire' ? w.tells : null, near = T ? T.to === 'hero' : far(medon) < 6 && hero.hp > 0 && medon.gesture !== 'leans' && m !== 'mast', at = near ? { x: hero.x, y: hero.y + 1.6, z: hero.z } : T && keeper ? { x: keeper.x, y: keeper.y + 1.4, z: keeper.z } : null;   // while they talk he looks at her, and at Kestor when he means him
      medon.state = T ? 'talk' : near ? 'heed' : 'idle'; medon.look = at; const to = at ? Math.atan2(at.x - medon.x, at.z - medon.z) : medon.face; medon.turn += clamp(bend(to - medon.turn), -1.6 * STEP, 1.6 * STEP);
      medon.since += STEP; opens = Math.max(0, opens - STEP); const v = m === 'heel' ? vein.read() : null; if (v?.phase === 'nine' && v.line === 2 && medon.gesture !== 'lifts' && !raised) { raised = true; medon.gesture = 'lifts'; medon.since = 0; } if (v?.phase !== 'nine') raised = false; if (medon.gesture === 'lifts' && medon.since > 3) { medon.gesture = 'none'; medon.since = 0; } if (medon.gesture === 'leans' && told('dark')) { medon.gesture = 'none'; medon.since = 0; }
    }
    if (!leukon) return; const l = leukonAt(), was = leukon.away ?? 'home'; if (l === 'boat') put(leukon, spot(l), l); else if (l !== was) { if (force || was === 'boat' || slips('leukon', leukon, spot(l))) { put(leukon, spot(l), l); unseen.leukon = 0; } }
  }
  let raised = false, waits = 0, opens = 0;   // opens: so long the picture still takes to open again, and nobody speaks
  // Kestor sits by her fire and waits for him there, and so he can never come unseen: after a few seconds it grows dark for a moment (chapter.js), and when it opens Medon is there.
  function waited(m) { if (m !== 'hearth' || !TALKS.fire.hour() || told('fire') || far(HEARTH) > TELLS.far || !calm()) { waits = 0; return false; } const was = waits; waits += STEP; if (was < TELLS.sits && waits >= TELLS.sits) say('ship', { how: 'evening', x: HEARTH.x, z: HEARTH.z }); if (waits < TELLS.sits + SHIP.cut + .1) return false; waits = 0; opens = 1.6; return true; }
  const stand = () => { for (const p of [medon, leukon]) if (p && (p === medon ? p.place !== 'mast' : p.away === 'beside') && Math.abs(hero.y - p.y) < 1.8) { const dx = hero.x - p.x, dz = hero.z - p.z, l = Math.hypot(dx, dz) || .01, over = .73 - l; if (over > 0) nudge(dx / l * Math.min(over, .15), dz / l * Math.min(over, .15)); } };

  /* ---------- the talks at the fire ---------- */
  // Nobody asks him to press a key for these. Each begins when he comes near in peace, and goes on at the line where it stopped when he walked off or was attacked. w.tells: the line that stands now.
  const keeper = w.people.find(p => p.id === 'keeper'), said = id => !!own.talked?.keeper?.two?.includes(id), marks = id => { const k = own.talked.keeper; if (!said(id)) (k.two ??= []).push(id); };
  const TALKS = {
    fire: { due: () => told('beach') && !told('fire') && medon?.place === 'hearth' && opens <= 0 && (tale?.id === 'fire' || TALKS.fire.hour()), hour: () => own.hour >= SHIP.dusk || own.hour < TELLS.late, lines: () => fire(own.struck > 0), ends: () => { own.story.push('fire'); say('beat', { id: 'fire' }); } },
    steps: { due: () => told('stands') && !told('shore') && !said('steps') && w.foes.some(f => f.risen && f.round?.state === 'goes' && Math.hypot(f.x - HEARTH.x, f.z - HEARTH.z) < TELLS.steps), lines: () => [STANDS.keeper], ends: () => marks('steps') },
    lies: { due: () => told('lies') && !told('gone') && !said('lies'), lines: () => LIES.keeper(said('knelt')), ends: () => marks('lies') },
  };
  let tale = null, used = false;   // tale: { id, line, t }
  function talks(input) {
    const d = Math.hypot(hero.x - HEARTH.x, hero.z - HEARTH.z), id = keeper && d < (w.tells ? TELLS.far : TELLS.near) && w.danger === 0 && hero.hp > 0 && !w.resting && !w.talk && (w.tells || !hero.air) ? Object.keys(TALKS).find(id => TALKS[id].due()) : null; if (tale && (!TALKS[tale.id].due() || id && id !== tale.id)) tale = null;
    const pressed = !!input?.use && !used; used = !!input?.use; if (!id) { if (w.tells) { w.tells = null; if (tale) tale.t = 0; } return; }
    tale ??= { id, line: 0, t: 0 }; const all = TALKS[id].lines(), l = all[tale.line]; if (!w.tells || w.tells.line !== tale.line) { w.tells = { id, line: tale.line, of: all.length, who: l.who, text: l.text, to: l.to ?? null, since: 0 }; if (l.gesture && l.who === 'keeper') Object.assign(keeper, { gesture: l.gesture, since: 0, toward: medon ? { x: medon.x, z: medon.z } : null }); say('tells', { id, line: tale.line, who: l.who }); }
    tale.t += STEP; w.tells.since = tale.t; if (tale.t < TELLS.still + l.text.length / TELLS.letters && !(pressed && tale.t > TELLS.turns)) return;
    tale.t = 0; if (++tale.line < all.length) return; w.tells = null; tale = null; delete hero.ask; TALKS[id].ends();   // the press that turned the last line opens nothing else
  }

  /* ---------- what E means here ---------- */
  const line = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * u - p.x, a.z + dz * u - p.z); };
  const fast = () => told('lies') && held < SHIP.push;
  function offers() {
    if (!on() || !w.ship || hero.air || w.tells) return null; if (told('asked') && !told('gone') && w.ship.state === 'lies') { const p = at(6.9 - out()); if (fast() ? far(at(7.45 - out())) < SHIP.bow : line(hero, at(1.5 - out()), at(6.5 - out())) < SHIP.side) return { what: 'ship', id: fast() ? 'push' : 'aboard', name: '', x: p.x, y: Math.max(0, land.height(p.x, p.z)), z: p.z }; }
    return medon && ['sand', 'hearth'].includes(medon.place) && far(medon) < 2.4 && Math.abs(hero.y - medon.y) < 1.5 ? { what: 'guest', id: 'medon', name: medon.name, x: medon.x, y: medon.y, z: medon.z } : null;
  }
  function takes(n) {
    if (n.what === 'guest') { hero.face = Math.atan2(n.x - hero.x, n.z - hero.z); if (w.danger > 0) { say('talk-not-now'); return; } if (medon.place === 'sand' && (!told('beach') || (told('shore') || told('lies')) && !told('asked'))) { if (told('beach')) gathers = 0; say('ship', { how: 'meets', x: medon.x, z: medon.z }); return; } say('guest', { id: 'medon', place: medon.place }); return; }
    if (w.danger > 0) { say('talk-not-now'); return; } if (n.id === 'aboard') { say('ship', { how: 'aboard', x: n.x, z: n.z }); return; }
    const p = at(7.45 - out()); begun(0); Object.assign(hero, { combo: 0, comboLeft: 0, vx: 0, vz: 0, face: bend(BERTH.turn + Math.PI), push: { fromX: hero.x, fromZ: hero.z, x: p.x, z: p.z, up: 0 } }); go('pushes'); say('ship', { how: 'pushes', x: n.x, z: n.z });
  }
  // As long as E is held he leans on her bow, and she goes: first by hand's breadths, then all at once she is light.
  function pushing(input) {
    const h = hero, P = h.push, over = () => { delete h.push; ready(input); }; if (!P || !w.ship) { over(); return; } P.up = input.use ? 0 : P.up + STEP;
    if (h.t > .35 && P.up <= .12) held = Math.min(SHIP.push, held + STEP); const p = at(7.45 - out()), u = clamp(h.t / .35), k = u * u * (3 - 2 * u); h.x = P.fromX + (p.x - P.fromX) * k; h.z = P.fromZ + (p.z - P.fromZ) * k; h.y = land.ground(h.x, h.z, h.y + .3); h.face = bend(BERTH.turn + Math.PI); if (held > 0) { hulls(false); sets(0, 'lies'); }
    if (held >= SHIP.push) { say('ship', { how: 'afloat', x: at(-out()).x, z: at(-out()).z }); over(); return; } if (P.up > .12 || w.danger > 0 || h.want || h.t > .6 && Math.hypot(input.x, input.z) > .2) over();
  }

  /* ---------- one sixtieth of a second ---------- */
  function step(input) {
    if (!on()) { delete w.tells; delete w.keels; if (w.ship) { w.ship = null; hulls(false); } if (medon) { medon = null; w.guests = []; } if (leukon?.away) put(leukon, HOME, 'home'); return; }
    if (told('boy') && !told('sail') && w.clock % 30 === 0 && (own.knelt?.length ?? 0) >= SHIP.knelt && own.held === undefined && own.hour >= SHIP.from && own.hour < SHIP.to && calm() && hush() && !(leukon && far(leukon) < 45 && !hidden(leukon.x, leukon.z))) { own.story.push('sail'); say('beat', { id: 'sail' }); }
    if (told('sail') && !w.ship) begins(); fresh = true; if (told('lies') && !told('gone')) w.keels ??= [MARK]; else delete w.keels;
    if (w.ship) {
      if (w.ship.state === 'comes') { comes(); clears(); } if (told('gone') && held) { held = 0; lands(); }
      const talks = w.ship.state === 'lies' && (!told('beach') || (told('shore') || told('lies')) && !told('asked')), d = far(told('beach') ? PLACES.sand : at(8)); if (d > SHIP.leaves) close = false;
      if (talks && d < SHIP.near && calm() && !close) { close = true; say('ship', { how: told('beach') ? 'meets' : 'ashore', x: bow.x, z: bow.z }); if (told('beach')) gathers = 0; else met ??= 0; } if (met !== null && !told('beach')) met += STEP;
      if (gathers !== null && (gathers += STEP) >= SHIP.cut) { gathers = null; people(true); }   // on the last morning, too, whoever is not there yet comes in the dark of the picture
    }
    people(false); stand(); talks(input);
  }
  // She is there from now on. In a journey opened again she lies off already.
  function begins() { truce('wreck'); if (told('beach')) { lands(); people(true); return; } stays = false; speed = SHIP.rows; const p = lane(SHIP.far); sets(fresh ? hidden(p.x, p.z, 900, 5) ? SHIP.far : SHIP.off : SHIP.waits); }
  // The land has filled again (rules.js, wakeLand): he has rested, fallen or gone by smoke, and nobody has seen who went where.
  const wakes = () => { if (on() && w.ship) people(true); };
  const read = () => ({ ship: w.ship && { state: w.ship.state, left: w.ship.left, speed, out: out(), x: w.ship.x, z: w.ship.z }, medon: medon && { place: medon.place, x: medon.x, z: medon.z, gesture: medon.gesture }, leukon: leukon && (leukon.away ?? 'home'), met, held, fast: fast() });
  // For tests and the page's addresses: how far out she is, or how long he has pushed.
  function set({ left, pushed } = {}) { if (told('sail') && !w.ship) begins(); if (Number.isFinite(left) && told('sail') && !told('beach')) { met = null; close = false; stays = false; if (left > 0) { hulls(false); sets(clamp(left, .1, 540)); } else lands(); } if (Number.isFinite(pushed) && w.ship) { held = clamp(pushed, 0, SHIP.push); lands(); } return read(); }
  return { step, offers, takes, pushing, wakes, read, set };
}
