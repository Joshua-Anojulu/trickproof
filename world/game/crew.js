// The twenty-nine dead men of the black ship, once Kestor knows what they want (chapter two, from the beat 'boy' on). They go to their knees instead of dying. He can give a man on his knees his blood: the man drinks it, has his life back
// for as long as he needs to go home, and walks to the black ship. The others of his camp lower their spears. Halios, who steered them, will not drink before his men. And what the blood does once so many have knelt.
// No graphics and no chance here; rules.js calls it only while tries.crew is on. The words are in story2.js, the ways home in homeward.js. What is saved: own.knelt, own.freed, own.struck, own.truce, own.halios.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { FINISH, FOES, outside } from './fight.js';
import { HOMEWARD } from './homeward.js';
import { oarAt } from './shore.js';

// costs: health. step: seconds in which he walks up to the man. flows: from here on it is given. still: until then no foe begins a blow. stand: how far from the man's middle he stands. calm: how near E works at one in truce.
export const GIVE = { costs: 10, step: .35, flows: .6, time: 1.9, safe: .3, still: 1.3, stand: 1.05, standBrute: 1.3, calm: 1.9, waits: .9 };
// kneels: so long a man of the ship stays on his knees. deaf: so long no blow counts there, or whoever strikes quickly would never see that there is a choice; first: the very first time; and that first man waits on his knees as long as Kestor is within `waits` metres. keeps: Halios, who will not drink before his men, looks at what he has been given.
// lives: from here on in `drink` his life comes back. spared: so long into a truce nothing breaks it. thrown: seconds from the shove until he stands again, flies: of those in the air, far: metres.
export const MAN = { kneels: 5, deaf: .5, first: 1.2, waits: 30, keeps: 1.3, drink: 2.1, lives: 1.1, risen: .9, walk: 1.3, fades: .9, refuses: 1.4, spared: 2.5, hush: 8, thrown: 1.7, flies: .45, far: 3, gone: 34, limit: 96 };
export const POWER = { deep: 2, throw: 6, blade: 12 };   // so many have knelt to him (story2.js, KNELT)
export const STEERSMAN = 'theatre 0';
const CREW = 29;
export const HELD = new Set(['calm', 'drink', 'risen', 'home', 'fades', 'refuses', 'thrown']);   // the modes this file moves a man in; every other one is minds.js's
const KEEPS = new Set([...HELD, 'kneel', 'gripped', 'stand', 'rise', 'dead']);   // a truce waits for the end of these

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, bend = a => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (from, to, most) => from + clamp(bend(to - from), -most, most);
const camp = name => name.slice(0, name.indexOf(' ')), ship = name => !!name && Object.hasOwn(HOMEWARD, camp(name));

// What a save says of them, made safe. named: whether there is such a man. Everything is left out while it is empty, so a journey without them is written as it always was.
export function cleanCrew(o, named) {
  const told = o.story.includes('boy'), list = v => told && Array.isArray(v) ? [...new Set(v.filter(n => typeof n === 'string' && ship(n) && named(n)))] : [], put = (key, v, ok) => { delete o[key]; if (ok) o[key] = v; };
  const men = list(o.freed), freed = men.filter(n => n !== STEERSMAN || o.story.includes('dark') && men.length >= CREW), knelt = [...new Set([...list(o.knelt), ...freed])], truce = told && Array.isArray(o.truce) ? [...new Set(o.truce.filter(id => Object.hasOwn(HOMEWARD, id)))] : [];
  put('freed', freed, freed.length); put('knelt', knelt, knelt.length); put('struck', o.struck, told && Number.isSafeInteger(o.struck) && o.struck > 0); put('truce', truce, truce.length); put('halios', o.halios, told && (['calm', 'waits'].includes(o.halios) || ['knees', 'pours', 'down'].includes(o.halios) && o.story.includes('dark') && !o.story.includes('stands') && !o.story.includes('lies')));
}

// names: camp and place of each foe (rules.js). minds, ways: minds.js, paths.js. lets: a man of a camp is out of it (a task may be done with that). bleeds(n): so much health gone, without a wound. onward(f): whom the lock goes to after f. heel: vein.js: at the giant's heel nobody walks home.
export function createCrew({ w, own, hero, land, camps, names, say, go, ready, begun, minds, ways, seen, ground, on, lets, bleeds, onward, heel }) {
  const all = camps.flatMap(c => c.foes.map((kind, i) => c.id + ' ' + i)).filter(ship), told = id => own.story.includes(id), begins = () => on() && told('boy');
  const one = f => begins() && ship(names.get(f)), far = f => Math.hypot(f.x - hero.x, f.z - hero.z), size = f => FOES[f.kind].size, named = n => w.foes.find(f => names.get(f) === n), count = key => own[key]?.length ?? 0;
  const soldier = f => f.kind !== 'brute' && one(f), left = () => all.filter(n => n !== STEERSMAN && !own.freed?.includes(n)).length;   // left: how many of his men the steersman still waits for
  const red = () => on() && told('stands') && !told('gone'), power = id => on() && !red() && count('knelt') >= POWER[id];   // red: the giant stands again, and Kestor's strength sleeps until he has gone and come back
  const deaf = f => one(f) && f.mode === 'kneel' ? heel.deaf(f) ?? (count('knelt') ? MAN.deaf : MAN.first) : 0;
  const first = () => begins() && !count('knelt') && w.foes.some(f => f.mode === 'kneel' && one(f) && far(f) < MAN.waits);   // nobody has knelt to him yet, and now one does: the others hold back until he has made up his mind
  const patience = f => !one(f) ? null : !count('knelt') && far(f) < MAN.waits ? Infinity : MAN.kneels;

  /* ---------- who knelt, who is gone ---------- */
  let spoke = -1e9, fought = -1e9; const tell = (type, more) => { spoke = w.clock; say(type, more); };   // when one of them was last spoken of, and when there was last a fight
  // Nobody drinks or speaks, and what was last said of them has been read: room for the next thing.
  const hush = () => (w.clock - spoke) * STEP >= MAN.hush && !w.foes.some(f => f.freed && (f.mode === 'drink' || f.mode === 'risen'));
  function kneels(name) { if (own.knelt?.includes(name)) return; (own.knelt ??= []).push(name); tell('knelt', { name, n: count('knelt') }); }
  // A man of the ship has died: by the finishing blow (knees), or as a man dies.
  function slain(f, knees) { if (!one(f)) return; own.struck = (own.struck ?? 0) + 1; if (knees) kneels(names.get(f)); tell('struck', { name: names.get(f), n: own.struck }); }
  // On waking the land (rules.js): true: this place stays empty for good.
  const empty = n => begins() && (!!own.freed?.includes(n) || n === STEERSMAN && own.halios === 'waits');
  function settles(f) { const n = names.get(f); if (begins() && (own.truce?.includes(f.camp) && soldier(f) || n === STEERSMAN && own.halios === 'calm')) { lowers(f); f.t = 60; } }
  const harmless = (c, i) => { const n = c.id + ' ' + i; return begins() && ship(n) && (heel.night() || empty(n) || (c.foes[i] === 'brute' ? n === STEERSMAN && own.halios === 'calm' : !!own.truce?.includes(c.id))); };   // this man of that camp would do him nothing (in the night at the heel none of them is at home)

  /* ---------- truce ---------- */
  function lowers(f) { const was = hero.lock === f.id; minds.cut(f, 'calm'); Object.assign(f, { aware: false, calm: true, balance: FOES[f.kind].balance, guard: false, bored: 0, vx: 0, vz: 0 }); delete f.roams; if (was) hero.lock = onward(f); }
  function truce(id, quiet = false) {
    if (own.truce?.includes(id) || !camps.find(c => c.id === id).foes.some((kind, i) => kind !== 'brute' && !own.freed?.includes(id + ' ' + i))) return; (own.truce ??= []).push(id);
    const men = w.foes.filter(f => f.camp === id && !f.freed && f.mode !== 'dead' && soldier(f)); tell('truce', { camp: id, men: men.length, ...quiet && { quiet } });
  }
  const bound = f => told('sail') && f.camp === 'wreck' || !!f.ahead;   // since the red ship came in nobody fights beside her, and nobody strikes at Halios where he waits by the giant (vein.js): a blade goes past them
  const open = () => w.danger > 0 || (w.clock - fought) * STEP < MAN.spared ? [] : w.foes.filter(f => f.mode === 'calm' && f.t >= MAN.spared && !bound(f));   // whom a stroke meets although he has lowered his spear: nobody while there is a fight, nor just after it
  function breaks(f) {
    const n = names.get(f), men = n === STEERSMAN ? [f] : w.foes.filter(o => o.camp === f.camp && o.mode === 'calm' && soldier(o)); if (n === STEERSMAN) delete own.halios; else { own.truce = own.truce.filter(id => id !== f.camp); if (!own.truce.length) delete own.truce; }
    for (const o of men) minds.cut(o, 'idle'); say('truce-broken', { camp: f.camp }); minds.notice(f); for (const o of men) if (!o.aware) minds.notice(o);
  }

  /* ---------- the gift ---------- */
  // The man E would mean now: one on his knees before all, else one in truce, or one who comes to drink from the giant. wont: Halios has said once, in the last fight, that he will not; E means nothing beside him then until he is down for the last time.
  const OFFERS = new Set(['kneel', 'calm', 'thirst', 'sips']);
  function offers() {
    if (!begins() || hero.air || hero.hp <= 0) return null; let best = null, bd = 99;
    for (const f of w.foes) {
      if (f.freed || !OFFERS.has(f.mode) || !one(f) || f.mode === 'kneel' && heel.deaf(f) > f.t || f.wont && !heel.last(f)) continue; const knees = f.mode === 'kneel', d = far(f) - size(f);
      if (d > (knees ? FINISH.near : GIVE.calm) || Math.abs(f.y - hero.y) >= FINISH.tall || !seen(f)) continue; const o = d + (knees ? 0 : 9); if (o < bd) { bd = o; best = f; }
    }
    if (!best) return null; const knees = best.mode === 'kneel', steers = names.get(best) === STEERSMAN; return { what: 'man', id: best.id, name: '', x: best.x, y: best.y, z: best.z, knees, steers, shield: !steers && !!FOES[best.kind].tears && !best.bare, drinks: steers && drinks(), ...red() && { red: true } };
  }
  const kneeler = () => { const o = offers(); return !!o?.knees; };
  // Where he stands to give: before the man on his own side, or where there is room round him.
  function place(f) {
    const r = FOES[f.kind].big ? GIVE.standBrute : GIVE.stand, a = Math.atan2(hero.x - f.x, hero.z - f.z);
    for (const off of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const x = f.x + Math.sin(a + off) * r, z = f.z + Math.cos(a + off) * r, o = { x, z }; land.push(o, .38, f.y);
      if (Math.hypot(o.x - x, o.z - z) < .2 && land.steep(o.x, o.z) < .9 && Math.abs(ground(o.x, o.z, f.y + .3) - f.y) < FINISH.step && Math.abs(ground(o.x, o.z, f.y + .3) - hero.y) < .8 && land.clear(o.x, o.z, hero.x, hero.z, hero.y + 1)) return o;
    }
    return { x: hero.x, z: hero.z };
  }
  function takes(n) {
    const h = hero, f = w.foes.find(f => f.id === n.id); if (!f || f.freed) return; const name = names.get(f); h.face = Math.atan2(f.x - h.x, f.z - h.z);
    if (f.ahead) { say('refuses', { id: f.id, left: 0, calls: false, ahead: true }); return; } if (name === STEERSMAN && f.camp !== 'heel' && !drinks()) { asks(f); return; } if (red()) { say('gives-not', { id: f.id, why: 'red' }); return; }   // red blood gives nobody anything
    if (name === STEERSMAN && f.camp === 'heel' && !heel.last(f)) { say('refuses', { id: f.id, left: left(), calls: false, heel: true }); f.wont = true; minds.release(f); return; } if (FOES[f.kind].tears && !f.bare && name !== STEERSMAN) { say('gives-not', { id: f.id, why: 'shield' }); return; } if (h.hp <= GIVE.costs && !w.harmless && !heel.last(f)) { say('gives-not', { id: f.id, why: 'costs' }); return; }   // the last man at the heel he is never sent away from
    const p = place(f), stood = f.mode !== 'kneel'; minds.cut(f, 'drink'); Object.assign(f, { freed: true, aware: false, calm: true, guard: false, given: 0, vx: 0, vz: 0 }); if (stood) f.stood = true; if (name === STEERSMAN && left() > 0) f.keeps = true;
    begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; h.give = { id: f.id, fromX: h.x, fromZ: h.z, x: p.x, z: p.z, paid: false }; h.face = Math.atan2(f.x - p.x, f.z - p.z); h.safe = Math.max(h.safe, GIVE.time + GIVE.safe); h.safeBy = 'finish';
    go('gives'); say('gives', { id: f.id, name, kind: f.kind, x: f.x, y: f.y, z: f.z });
  }
  function giving(input) {
    const h = hero, G = h.give, f = G && w.foes.find(f => f.id === G.id); if (!f) { delete h.give; ready(input); return; }
    if (h.t - STEP < GIVE.step) { const u = smooth(h.t / GIVE.step); h.x = G.fromX + (G.x - G.fromX) * u; h.z = G.fromZ + (G.z - G.fromZ) * u; }
    if (!G.paid && h.t >= GIVE.flows) {
      G.paid = true; const n = names.get(f); if (!w.harmless) bleeds(GIVE.costs); if (f.keeps) own.halios = 'pours'; else { (own.freed ??= []).push(n); if (n === STEERSMAN) delete own.halios; } if (own.ended) { delete own.ended[n]; if (!Object.keys(own.ended).length) delete own.ended; }
      if (h.lock === f.id) h.lock = onward(f); tell('given', { id: f.id, name: n, n: count('freed'), left: left(), keeps: !!f.keeps }); kneels(n); if (f.keeps) { /* he only carries it */ } else if (f.camp === camp(n)) { truce(f.camp); lets(f); } else if (all.every(m => camp(m) !== camp(n) || own.freed.includes(m))) lets({ camp: camp(n) });
    }
    if (h.t >= GIVE.time) { delete h.give; ready(input); }
  }
  // Once the night at the heel is over and all his men are home, the steersman drinks too.
  const drinks = () => left() === 0 && (told('stands') || told('lies'));
  // E before the steersman. While his men sleep round him he calls them and gets up; after that he says how many are still out there, and fights no more. When all are home he goes ahead to the giant.
  function asks(f) {
    const n = left(), men = w.foes.filter(o => o.camp === f.camp && o !== f && o.mode === 'asleep' && soldier(o)), calls = n > 0 && own.halios !== 'calm' && men.length > 0; if (f.mode === 'kneel') kneels(STEERSMAN); if (hero.lock === f.id) hero.lock = null;
    minds.cut(f, 'refuses'); Object.assign(f, { aware: false, hp: Math.max(f.hp, Math.round(f.most / 3)), balance: FOES[f.kind].balance, guard: false, calls }); if (!calls) own.halios = n ? 'calm' : 'waits';
    if (calls) men.forEach((o, i) => { o.duel = false; minds.rise(o, .5 + i * .3); say('rise', { x: o.x, y: o.y, z: o.z }); }); tell('refuses', { id: f.id, left: n, calls });
  }

  /* ---------- a shove that throws ---------- */
  // weak: at the giant's heel they weigh nothing.
  function throws(f, weak = false) { if (!weak && (f.kind !== 'shade' && f.kind !== 'archer' || !power('throw') || minds.armed(f))) return false; minds.cut(f, 'thrown'); f.flee = Math.atan2(f.x - hero.x, f.z - hero.z); f.vx = f.vz = 0; say('thrown', { id: f.id, x: f.x, y: f.y, z: f.z }); return true; }

  /* ---------- moving ---------- */
  // One step of so many metres a second this way, as minds.js moves a foe: out of walls, not off a brink. Answers whether he got anywhere.
  function goes(f, a, speed) { const x = f.x, z = f.z; f.speed = speed; minds.put(f, x + Math.sin(a) * speed * STEP, z + Math.cos(a) * speed * STEP); return Math.hypot(f.x - x, f.z - z) > speed * STEP * .25; }
  function settle(f) { const y = land.ground(f.x, f.z, f.y + .1), fast = 9 * STEP; f.y += clamp(y - f.y, -fast, fast); }
  // The corner of his way he goes to first: the end of the stretch he is nearest to.
  function joins(f) {
    const p = HOMEWARD[f.camp]; let best = 1e9, leg = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], u = clamp(((f.x - p[i]) * dx + (f.z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(p[i] + dx * u - f.x, p[i + 1] + dz * u - f.z); if (d < best) { best = d; leg = i / 2 + 1; } } return leg;
  }
  function home(f) {
    const p = HOMEWARD[f.camp], last = p.length / 2; f.leg ??= joins(f); if (f.leg >= last && !f.oar) f.oar = 1 + w.foes.filter(o => o.oar).length + (w.oars ?? 0);   // at the ship: the next oar that stands free is his
    if (f.leg + 1 < last && (w.tick + f.id) % 30 === 0) { const k = (f.leg + 1) * 2, X = p[k], Z = p[k + 1]; if (Math.hypot(X - f.x, Z - f.z) < 24 && ways.free(f.x, f.z, f.y, X, Z, land.height(X, Z), size(f) + .1, 0, true)) f.leg++; }   // the corner after this one lies open before him: straight to it
    const o = f.leg < last ? { x: p[f.leg * 2], z: p[f.leg * 2 + 1] } : oarAt(f.oar - 1), d = Math.hypot(o.x - f.x, o.z - f.z); if (d < (f.leg < last ? .8 : .45)) { if (f.leg >= last) { f.mode = 'fades'; f.t = 0; return; } f.leg++; return; }
    const a = ways.chase(f, size(f), o.x, o.z, land.height(o.x, o.z), { what: 'leg' + f.leg, near: .7 }) ?? Math.atan2(o.x - f.x, o.z - f.z); f.face = turn(f.face, a, 2.2 * STEP);
    // Held up by a steep bank or a stone the way finder lets pass: a step to one side of it, the side he took last; and after three seconds of that he makes for the next corner.
    const side = f.side ?? 1; let free = false; for (const off of [0, .7 * side, 1.4 * side, -.7 * side, -1.4 * side]) if (goes(f, a + off, MAN.walk)) { free = !off; if (off) f.side = Math.sign(off); break; }
    f.snag = free ? Math.max(0, f.snag - STEP) : f.snag + STEP; if (f.snag > 3) { f.snag = 0; f.leg++; if (f.leg > last) { f.mode = 'fades'; f.t = 0; } }
  }
  function move(f) {
    const d = far(f), to = Math.atan2(hero.x - f.x, hero.z - f.z); f.t += STEP; f.flash -= STEP; f.speed = 0; f.guard = false;
    if (f.mode === 'drink') { f.face = turn(f.face, to, 9 * STEP); f.given = f.keeps ? 0 : smooth((f.t - MAN.lives) / (MAN.drink - MAN.lives)); if (f.t >= (f.keeps ? MAN.keeps : MAN.drink)) { f.mode = 'risen'; f.t = 0; f.given = f.keeps ? 0 : 1; delete f.stood; tell('speaks', { id: f.id, name: names.get(f), x: f.x, y: f.y, z: f.z, ...f.camp === 'heel' && { heel: true }, ...names.get(f) === STEERSMAN && { steers: true, keeps: !!f.keeps } }); } }
    else if (f.mode === 'risen') { f.face = turn(f.face, to, 2 * STEP); if (f.t >= MAN.risen && !heel.turns(f)) { f.mode = 'home'; f.t = 0; f.unarmed = true; } }
    else if (f.mode === 'home') home(f);
    else if (f.mode === 'refuses') { f.face = turn(f.face, to, 4 * STEP); if (f.t >= MAN.refuses) { const calls = f.calls; delete f.calls; if (calls) { minds.cut(f, 'idle'); minds.notice(f); } else if (own.halios === 'waits') { f.freed = true; f.mode = 'fades'; f.t = 0; } else lowers(f); } }
    else if (f.mode === 'thrown') { const u = f.t / MAN.flies; if (u < 1) { const v = 2 * MAN.far / MAN.flies * (1 - u); minds.put(f, f.x + Math.sin(f.flee) * v * STEP, f.z + Math.cos(f.flee) * v * STEP); } if (f.t >= MAN.thrown) { minds.cut(f, 'wait'); f.wait = .3; } }
    else if (f.mode === 'calm') {   // he stands where he lowered his spear and looks at Kestor; left alone he goes back to his post
      const away = Math.hypot(f.x - f.home.x, f.z - f.home.z), near = d < 9 && Math.abs(hero.y - f.y) < 4 && hero.hp > 0; f.hp = Math.min(f.most, f.hp + 40 * STEP);
      if (f.t > 6 && away > 1.2 && d > 5) { const a = minds.wayHome(f) ?? Math.atan2(f.home.x - f.x, f.home.z - f.z); f.face = turn(f.face, a, 3 * STEP); goes(f, a, MAN.walk); } else if (near) f.face = turn(f.face, to, 1.2 * STEP);
    }
    settle(f);
  }
  // Once a tick, before anybody thinks: men in truce put their spears down as soon as they can, and whoever goes home is let out of the world where nobody sees him go.
  function step() {
    if (!begins()) { delete w.oars; return; } if (w.danger > 0) fought = w.clock;
    const k = w.foes.find(f => f.id === hero.lock); if (k && k.mode === 'kneel' && k.t <= 2 * STEP && one(k) && !heel.last(k) && !(FOES[k.kind].tears && !k.bare)) hero.lock = onward(k, true) ?? hero.lock;   // he is out of it for now: the hold goes on to the next who stands, so that the next press is for him
    if (own.truce) for (const f of w.foes) if (!f.freed && !KEEPS.has(f.mode) && own.truce.includes(f.camp) && soldier(f)) { if (f.mode === 'asleep') { if (far(f) < 30) { minds.rise(f, 0); f.aware = false; f.calm = true; } } else lowers(f); }
    const gone = w.foes.filter(f => f.freed && (f.mode === 'fades' ? f.t >= MAN.fades : f.mode === 'home' && (far(f) > MAN.limit || far(f) > MAN.gone && outside(w.view ?? hero.face, hero, f)))); if (gone.length) { w.foes = w.foes.filter(f => !gone.includes(f)); if (gone.some(f => f.id === hero.lock)) hero.lock = null; }
    w.oars = Math.max(0, count('freed') - w.foes.filter(f => f.freed && f.camp !== 'heel' && own.freed?.includes(names.get(f))).length);
  }
  // How many of each camp have not been let go: for the map.
  const still = () => { const out = {}; if (begins()) for (const n of all) if (!own.freed?.includes(n) && !(n === STEERSMAN && own.halios === 'waits')) out[camp(n)] = (out[camp(n)] ?? 0) + 1; return out; };
  // For tests and the page's hooks: how things stand; and a man set on his knees, let go or struck without a fight.
  const read = () => ({ on: begins(), knelt: count('knelt'), freed: count('freed'), left: left(), struck: own.struck ?? 0, truce: [...own.truce ?? []], halios: own.halios ?? null, oars: w.oars ?? 0, red: red(), powers: Object.keys(POWER).filter(power), walking: w.foes.filter(f => f.freed).map(f => ({ name: names.get(f), mode: f.mode, t: +f.t.toFixed(2), x: +f.x.toFixed(1), z: +f.z.toFixed(1), leg: f.leg ?? null })) });
  function set({ knelt, freed, struck, truce: camps, halios } = {}) {
    const some = v => typeof v === 'number' ? all.filter(n => n !== STEERSMAN).slice(0, v) : v, put = (key, v) => { if (v?.length || v > 0) own[key] = v; else delete own[key]; };
    if (freed !== undefined) { put('freed', [...some(freed)]); w.foes = w.foes.filter(f => !own.freed?.includes(names.get(f))); } if (knelt !== undefined) put('knelt', [...some(knelt)]); put('knelt', [...new Set([...own.knelt ?? [], ...own.freed ?? []])]);
    if (struck !== undefined) put('struck', struck); if (camps !== undefined) put('truce', [...camps]); if (halios !== undefined) put('halios', halios); for (const f of w.foes) if (names.has(f)) settles(f); step(); return read();
  }
  const kneel = n => { const f = named(n); if (!f || !one(f)) return null; if (f.mode === 'asleep') { f.aware = true; f.calm = false; } f.hp = 1; f.bare ||= f.kind === 'brute'; minds.kneel(f); return f; };
  return { one, all, red, power, deaf, first, slain, kneels, empty, settles, harmless, hush, truce, open, breaks, bound, offers, kneeler, takes, giving, throws, move, step, read, set, kneel, left, patience, still };
}
