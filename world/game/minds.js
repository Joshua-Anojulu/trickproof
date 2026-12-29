// What the small foes think and do: taking turns, choosing a blow, carrying it, waiting on a ring round the hero, losing their balance, giving up.
// The numbers are in fight.js. What a blow does to the hero is decided in rules.js (meet). No graphics, and chance only from the world's own random().
import { Math } from './exact.js';
import { TOMB } from './tomb.js';
import { STEP } from './sim.js';
import { ARCHER, ARROW, BALANCE, BLOWS, CARRY, CHOOSE, CRASH, FALLBACK, FOES, GIVE_UP, KNEELS_AT, LAST, LESSON, QUIET, READY, RING, SLIP, STOPS, STRING, TORN, TURNS, FINISH, escape, leadOf, outside, ticks } from './fight.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), angle = a => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.abs(angle(a - b));
const turn = (from, to, most) => from + clamp(angle(to - from), -most, most), EPS = 1e-6;
const TRAIL = 15, EVERY = Math.round(CHOOSE.circleTime / STEP / TRAIL);   // how the hero has circled: one number kept every few ticks
const CUTS = ['attack1', 'attack2', 'attack3', 'heavy'];   // what a shade slips away from
const HELPLESS = ['kneel', 'gripped', 'stand', 'torn'];   // his balance cannot be taken, and he does not flinch
const BRINK = .5;   // how far before a drop a foe stops, in metres
const HEELS = 24;   // running at a drop he sets his heels: so many metres a second he loses in a second
const SLIM = .6;    // how wide a bronze-shield is to stone (his body to others is .8): he turns his shoulder and goes between two columns
const EYES = 1.6;   // how high over his feet anybody's eyes are
// At night the dead do not sleep: from hour `from` to hour `to` the sleepers of the open camps are up and walk round their graves, one behind the other. Not those by the road, the first he ever meets, who "come up when you get near" (Myrto);
// nor the theatre's; nor foes set before him for a test (lab). far: how far out they go. speed: metres a second. apart: metres from one to the next. walk, stand: seconds of each in turn. near: rising nearer than this is heard.
// gone: at dawn each lies down once nobody can see him, or from this far. leash: this far from his grave he is still at home.
const NIGHT = { from: 19, to: 5, still: ['road', 'lab'], far: 5.5, speed: 1.1, apart: 2.4, walk: 11, stand: 4, near: 40, gone: 60, leash: 12 };
const asleep = f => f.mode === 'dead' || f.mode === 'asleep';

// meet(foe, blow, more): the blow arrives; answers 'hit', 'block', 'turned' or 'miss'. seen(foe): no wall between him and the hero. loose(foe, blow, booking): an archer lets his arrow go.
// lesson(): the lesson the training man gives now (w.drill), or null; end(): it ends. paths: the way round what is solid (paths.js), or null: then every foe walks straight as before.
// shy(foe): the bronze giant on his rounds is near him (rounds.js). patience(foe): how long he stays on his knees, or null for the usual time (crew.js). hush(): nobody comes in now, and they stand further back (crew.js, the first man who kneels). bends(foe): his way to the hero round the giant at whose heel he fights, or null (vein.js).
export function createMinds({ w, land, wakeKing, random, say, seen, meet, loose, lesson = () => null, end = () => {}, paths = null, hearing = () => QUIET, shy = () => false, patience = () => null, hush = () => false, bends = () => null }) {
  const hero = w.hero, view = () => w.view ?? hero.face, stop = n => { w.freeze = Math.max(w.freeze, n); };
  const at = f => ({ id: f.id, kind: f.kind, x: f.x, y: f.y, z: f.z }), far = f => Math.hypot(hero.x - f.x, hero.z - f.z);
  let crowd = [], alone = 0, asking = false, snags = 0;   // the foes awake and after him; how long none of them has been near; whether somebody waits for a turn; how often snagged() fired (tests)
  // Which way to step toward the hero, or home, when the straight way is not free (paths.js); null where it is free, and then he walks as he always did.
  // A way ends wherever today's walking takes over again: in reach of the blow he means (on his ring while he waits; an archer within his far), the line open.
  const reachOf = f => f.kind === 'archer' ? ARCHER.far - .2 : (f.turn?.id && BLOWS[f.kind][f.turn.id] ? Math.min(BLOWS[f.kind][f.turn.id].to, FOES[f.kind].ring) : FOES[f.kind].ring) - .2;
  // How wide he is to stone. In a rush a bronze-shield is as wide as his shield again (it swings before him while he draws back), and crashes into a column he only grazes.
  const girth = f => { const k = FOES[f.kind], b = f.blow; return f.kind !== 'brute' ? k.size : b?.id === 'rush' && !b.landed ? SLIM + (k.size - SLIM) * Math.min(1, b.t / b.runs) : SLIM; };
  const wayTo = f => bends(f) ?? (paths ? paths.chase(f, girth(f), hero.x, hero.z, hero.y, { what: 'hero', reach: reachOf(f), stop: FOES[f.kind].size + .35 }) : null);
  const wayHome = f => paths ? paths.chase(f, girth(f), f.home.x, f.home.z, land.ground(f.home.x, f.home.z, land.height(f.home.x, f.home.z) + .1), { what: 'home', near: 1, stop: 1 }) : null;
  const busy = () => hero.clip === 'finish' && hero.t < FINISH.still || hero.clip === 'gives' && hero.t < 1.3;   // over a man on his knees: nobody begins a blow at him now
  const closer = f => !!paths && paths.closer(f);   // he came nearer along his way: that counts as getting closer

  /* ---------- changing what he does ---------- */
  function become(f, mode) { f.mode = mode; f.t = 0; f.guard = false; if (mode === 'wait') f.queue = w.clock; }
  // He gives up his turn and what he had booked, and will wait a little before he asks again.
  function drop(f) {
    if (f.turn) { const [a, b] = f.kind === 'archer' ? ARCHER.wait : TURNS.wait[f.tier]; f.wait = f.turn.lap ? TURNS.overlap : a + random() * (b - a); } else f.wait = Math.max(f.wait, TURNS.wait[f.tier][0]);
    f.turn = null; f.blow = null; f.book = [];
  }
  function cut(f, mode) { drop(f); f.free = 0; become(f, mode); }
  // From the flash until just after contact nothing stops a blow but death, kneeling or a turn.
  const armed = f => { const b = f.blow; return !!b && b.lit && !(b.landed && b.t >= b.contact + BALANCE.after - EPS); };
  function kneel(f) { if (f.mode === 'kneel' || f.mode === 'gripped') return; cut(f, 'kneel'); f.balance = 0; say('kneels', at(f)); stop(STOPS.kneels);
    if (FOES[f.kind].never) return; const dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz) || 1, v = Math.max(0, KNEELS_AT[f.kind] - d) / KNEELS_AT.glide; f.vx = dx / d * v; f.vz = dz / d * v;   // the blow that does it does not throw him out of reach
  }
  // Takes balance from him, and brings him to his knees when none is left. Answers how much he lost.
  function lose(f, n) {
    if (asleep(f) || HELPLESS.includes(f.mode) || !(n > 0)) return 0; const was = f.balance; f.balance = Math.max(0, was - n); f.steady = 0; if (f.balance <= 0) kneel(f); return was - f.balance;
  }
  function open(f) { if (f.openWait > 0 || HELPLESS.includes(f.mode)) return false; cut(f, 'opened'); f.openWait = BALANCE.openAgain; say('opened', at(f)); stop(STOPS.opened); return true; }
  function reel(f) { cut(f, 'reel'); lose(f, FOES[f.kind].turned); }
  // A blow makes him flinch. strong: the full heavy, the full plunge and lightning, which stop even a bronze-shield's tell. able: this blow can do it to a bronze-shield at all.
  function flinch(f, { strong, able }) {
    if (asleep(f) || HELPLESS.includes(f.mode) || armed(f) || FOES[f.kind].big && (!(strong || able && f.mode !== 'blow') || f.flinchWait > 0)) return false;
    if (f.kind === 'shade' && f.tier > 0 && f.mode === 'blow' && !strong && !able) return false;   // drawn back for a blow, he takes a light stroke and strikes all the same
    f.flinchWait = BALANCE.flinchAgain; const left = { reel: LAST.reel, opened: LAST.opened, stagger: f.shaken }[f.mode] - f.t; if (left > BALANCE.flinch) return true;   // a blow never ends his opening sooner
    const free = f.mode === 'rest' || f.mode === 'knock' || f.mode === 'stagger' ? f.free : 0; cut(f, 'stagger'); f.shaken = BALANCE.flinch; f.free = free; return true;
  }
  const grip = f => cut(f, 'gripped'), release = f => { cut(f, 'stand'); };
  function tear(f) {
    f.bare = true; cut(f, 'torn'); f.balance = FOES[f.kind].balance; f.flee = Math.atan2(f.x - hero.x, f.z - hero.z); if (f.kind !== 'king') return say('bare', at(f));
    const c = TOMB.centre, face = f.face - Math.PI / 2, x = f.x - c.x + Math.sin(face) * FOES.king.cast, z = f.z - c.z + Math.cos(face) * FOES.king.cast;
    const scale = Math.min(1, (TOMB.chamber.r - FOES.king.size) / Math.hypot(x, z));
    w.tomb.shield = { x: c.x + scale * x, y: TOMB.F, z: c.z + scale * z, face };
    say('bare', { ...at(f), shield: w.tomb.shield });
  }
  // The second bronze-shield of a camp comes in when the first has fallen (or has kept him busy for RING.heldTime): one duel after the other, with the shades between.
  function callIn(f) { if (f.kind === 'brute') for (const o of w.foes) if (o !== f && o.camp === f.camp) o.later = false; }
  function rise(f, late) { f.mode = 'rise'; f.t = -late; f.aware = true; f.calm = false; f.trail.fill(f.round); }
  function notice(f) {
    const join = o => { o.aware = true; o.calm = false; o.bored = 0; o.since = 0; o.blind = 0; o.best = 99; o.atHome = 0; o.trail.fill(o.round); become(o, 'wait'); o.wait = random() * .5; };
    join(f); say('noticed', at(f)); for (const o of w.foes) if (o.camp === f.camp && o.mode === 'idle') join(o);
  }
  function died(f) {
    cut(f, 'dead'); f.speed = 0; callIn(f); if (f.kind !== 'brute') return;   // at the theatre the sleepers rise when the bronze-shield falls
    for (const o of w.foes) if (o.duel && o.camp === f.camp && o.mode === 'asleep') { rise(o, .15 + random() * .5); say('rise', { x: o.x, y: o.y, z: o.z }); }
  }
  function giveUp(f) { drop(f); f.since = 0; f.blind = 0; f.best = 99; f.bored = GIVE_UP.bored; become(f, 'idle'); f.aware = false; }

  /* ---------- choosing a blow ---------- */
  const circled = f => Math.abs(f.round - f.trail[(Math.floor(w.clock / EVERY) + 1) % TRAIL]), clanks = f => f.clanks.filter(c => w.clock - c < CHOOSE.clankTime / STEP).length;
  const habit = (f, name) => f.tier >= CHOOSE.habitTier && w.habits.filter(h => h === name).length >= 2, twice = f => f.knows ? 2 : 1;   // knows: Halios in his last fight weighs what he learnt double
  function fitsKing(f, b, d) {
    if (b.side === 'shield') {
      const a = angle(Math.atan2(hero.x - f.x, hero.z - f.z) - f.face), [lo, hi] = FOES.king.wheel;
      return d <= b.to && a >= lo && a <= hi;
    }
    return b !== BLOWS.king.over || Math.hypot(f.x - TOMB.centre.x, f.z - TOMB.centre.z) <= TOMB.chamber.r - FOES.king.wall;
  }
  function choose(f, d, unseen) {
    const list = BLOWS[f.kind], only = f.only ?? w.only, away = alone > CHOOSE.farTime || hero.clip === 'drink' || hero.clip === 'charge', fits = [];
    for (const id of READY[f.kind]) {
      const b = list[id]; if (b.follows || unseen && id !== 'thrust') continue;
      if (only) { if (only !== id) continue; } else if (f.tier < b.tier && id !== 'thrust' || f.duel && f.kind === 'shade' && id !== 'thrust') continue;
      if (f.bare && !b.bare || d < b.from || id === 'rush' && d > b.to) continue;
      if (!only && f.kind === 'king' && !fitsKing(f, b, d)) continue;
      let weight = b.weight;
      if (id === 'sweep') weight *= (circled(f) > CHOOSE.circled ? CHOOSE.circling : 1) * (habit(f, 'side') ? CHOOSE.habit * twice(f) : 1);
      if (id === 'bash') weight = f.hug > CHOOSE.hugTime || clanks(f) > 1 ? CHOOSE.hugging : habit(f, 'turn') ? CHOOSE.bashHabit * twice(f) : weight;
      if (id === 'rush' || id === 'held') weight *= away ? CHOOSE.away : 1;
      if (id === 'rush' && (habit(f, 'block') || habit(f, 'turn'))) weight *= CHOOSE.habit * twice(f);
      if (only) weight = 1; if (weight > 0) fits.push({ id, weight });
    }
    const fresh = fits.filter(o => !(f.last[0] === o.id && f.last[1] === o.id)), from = fresh.length ? fresh : fits; if (!from.length) return FALLBACK[f.kind];   // never the same three times running, unless nothing else fits
    let roll = random() * from.reduce((n, o) => n + o.weight, 0); for (const o of from) if ((roll -= o.weight) < 0) return o.id; return from[from.length - 1].id;
  }
  // One blow, ready to be carried: the numbers of fight.js with this foe's timing. glint: when it flashes. Both count from the start of its tell.
  function make(f, id, n, { long = false, again = false, unseen = false } = {}) {
    const { contact, early, long: late, again: second, stepAgain, tier, from, to, weight, follows, bare, ...b } = BLOWS[f.kind][id], lead = leadOf(f.tier), plain = long ? late : again ? second : f.tier === 0 && early || contact;
    if (id === 'arrow') {   // contact is the loose; the whole draw before it is longer for an archer outside the picture. The arrow gleams in flight, not the bow.
      const loose = plain * (unseen ? CARRY.unseen : 1);
      return { ...b, damage: Math.round(b.damage * FOES[f.kind].harder[f.tier]), id, n, t: 0, lead, glint: loose - b.draw, contact: loose, quiet: true, aimed: false, short: b.short ?? FOES[f.kind].short, until: b.short ?? FOES[f.kind].stop, behind: unseen, lit: false, landed: false, run: false, gone: 0, slow: 0, far: 0, met: false };
    }
    const before = (plain - lead) * (f.bare ? CARRY.bare : 1) * (unseen ? CARRY.unseen : 1), rush = id === 'rush';
    return { ...b, damage: Math.round(b.damage * FOES[f.kind].harder[f.tier]), id, n, t: 0, lead, glint: rush ? Infinity : before, contact: rush ? Infinity : before + lead, step: again ? stepAgain : b.step, short: b.short ?? FOES[f.kind].short, until: b.short ?? FOES[f.kind].stop, behind: unseen, lit: false, landed: false, run: false, gone: 0, slow: 0, far: 0, met: false };
  }
  // The whole string is settled before it begins, so that all its contacts can be booked.
  function plan(f, id, d, unseen) {
    const patient = habit(f, 'roll') || habit(f, 'turn'), long = () => f.tier > 1 && (patient || random() < STRING.longWait), list = [];
    list.push(make(f, id, 1, { long: id === 'held' && long(), unseen })); if (unseen) return list;
    if (id === 'double') list.push(make(f, id, 2, { again: true }));
    if (FOES[f.kind].tears && id === 'thrust' && (f.bare || f.tier > 1 || w.only === 'second') && READY[f.kind].includes('second')) {
      const most = STRING.most(f.bare, f.tier);
      while (list.length < most && (random() < STRING.second || w.only === 'second')) list.push(make(f, 'second', list.length + 1, { long: long() }));
    }
    if (id === 'bash' && f.tier > 1 && !w.only && random() < STRING.afterBash) list.push(make(f, 'thrust', 2));
    return list;
  }
  // When these blows would land, in ticks of the fight's clock. A rush is booked from its earliest to its latest moment.
  function booking(list, d) {
    const b = list[0]; if (b.id === 'arrow') { const at = b.contact + Math.max(0, d - ARROW.ahead) / b.speed; return [{ from: w.clock + ticks(at + b.book[0]), to: w.clock + ticks(at + b.book[1]) }]; }   // its likely arrival
    if (b.id === 'rush') return [{ from: w.clock + ticks(b.runs + Math.max(0, d - b.touch) / (b.speed + 8)), to: w.clock + ticks(b.runs + b.most / b.speed) }];
    let t = w.clock; return list.map(b => { t += ticks(b.contact); return { from: t, to: t }; });
  }
  // Arrows in flight keep their booking, also after the archer is struck or dead.
  const clash = (f, mine) => { const apart = ticks(TURNS.apart), near = a => mine.some(b => b.from < a.to + apart && a.from < b.to + apart);
    return crowd.some(o => o !== f && o.book.some(near)) || w.arrows.some(a => a.book && near(a.book)) || w.foes.some(o => o.kind === 'serpent' && o.book.some(near)); };
  function tell(f, b) { f.blow = b; b.t = 0; b.behind ||= outside(view(), hero, f, .8); say('tell', { ...at(f), y: f.y + 1.2, blow: b.id, n: b.n, behind: b.behind, stops: b.stops }); }
  function flash(f, b) { b.lit = true; b.behind ||= outside(view(), hero, f, .8); say('glint', { id: f.id, kind: f.kind, blow: b.id, n: b.n, behind: b.behind, stops: b.stops, x: f.x + Math.sin(f.face) * .8, y: f.y + 1.2, z: f.z + Math.cos(f.face) * .8 }); }
  function begin(f, mine) {
    const others = crowd.filter(o => o !== f && o.blow); if (others.length) { f.turn.lap = true; for (const o of others) if (o.turn) o.turn.lap = true; }
    f.book = mine; become(f, 'blow'); f.last = [f.last[1], f.turn.id]; f.since = 0; f.best = 99; tell(f, f.turn.list.shift());
  }

  /* ---------- turns ---------- */
  const points = () => w.foes.reduce((n, f) => n + (f.turn ? FOES[f.kind].points : 0), 0);
  // The side room is closed to the king. While the hero is in it he bars its door: he stands in the doorway itself (DOOR), and from there his spear reaches in so far (reach), with no step before it.
  // outsideDoor: from where he stands his spear does not get at the hero in there, who is too far in or behind the jamb. Then he takes no turn: he would only thrust in vain.
  const DOOR = { x: TOMB.centre.x, z: TOMB.side.z1 + .02, reach: BLOWS.king.thrust.reach + .25 };
  const barring = f => f.kind === 'king' && hero.z < TOMB.side.z1 && hero.y < TOMB.F + 3, outsideDoor = f => barring(f) && (far(f) > DOOR.reach || !seen(f) || !!paths && !paths.open(f, hero));
  // Once a tick, before anybody moves: who is here, what the hero has been doing, and who may come in next. The one who has waited longest goes first, and keeps his place until there is room for him.
  let back = false;   // they hold back (hush)
  function think(close) {
    crowd = close.filter(f => f.aware && f.kind !== 'talos' && f.kind !== 'serpent' && !asleep(f)); let near = 99; for (const f of crowd) near = Math.min(near, far(f)); alone = crowd.length && near > CHOOSE.far ? alone + STEP : 0;
    back = hush(); if (!crowd.length || hero.hp <= 0 || w.resting) return; if (back) { for (const f of crowd) if (f.mode === 'walk' && f.turn) cut(f, 'wait'); return; } let used = points();
    const ask = crowd.filter(f => f.kind !== 'archer' && !FOES[f.kind].never && f.mode === 'wait' && f.wait <= 0 && !f.later && !outsideDoor(f) && far(f) < TURNS.reach && Math.abs(hero.y - f.y) < 2.4).sort((a, b) => a.queue - b.queue || a.id - b.id);
    for (const f of ask) { if (!seen(f)) continue; const need = FOES[f.kind].points; if (used + need > TURNS.points[f.tier]) break; used += need; f.turn = { id: null, list: null, unseen: false, lap: false, age: 0, held: 0 }; become(f, 'walk'); } asking = ask.some(f => !f.turn);
    // The archers have one turn among them, beside the points: the one who has waited longest, ready and in range.
    if (crowd.some(f => f.kind === 'archer' && f.turn)) return;
    const archer = crowd.filter(f => f.kind === 'archer' && f.mode === 'wait' && f.wait <= 0 && !f.later && far(f) <= BLOWS.archer.arrow.to).sort((a, b) => a.queue - b.queue || a.id - b.id)[0];
    if (archer) { archer.turn = { id: null, list: null, unseen: false, lap: false, age: 0, held: 0 }; become(archer, 'walk'); }
  }

  /* ---------- moving ---------- */
  // Puts him where he wants to go if the land allows it: out of walls, not up or down a cliff, not into the sea.
  // He also stops half a metre before a drop: a push over the brink used to leave him on the steep side, where he could never climb back to his post.
  // In a blow his own step is not bent along a wall (it slid him along the goat pen's wall in the lunge): he stops at it, unless he stands in something already (not with ?paths=0).
  function put(f, x, z) {
    const o = { x, z }, r = girth(f); land.push(o, r, f.y);
    if (paths && f.mode === 'blow' && Math.hypot(o.x - x, o.z - z) > .005) { const here = { x: f.x, z: f.z }; if (!land.push(here, r, f.y)) return; }
    if (f.kind === 'king' && (f.mode === 'rise' || f.mode === 'lie' || o.z < TOMB.side.z1 || Math.hypot(o.x - f.home.x, o.z - f.home.z) > FOES.king.leash)) return;
    const far = Math.hypot(o.x - f.x, o.z - f.z) || 1, was = land.height(f.x, f.z), g = land.height(o.x, o.z);
    const more = 1 + BRINK / far, ahead = land.height(f.x + (o.x - f.x) * more, f.z + (o.z - f.z) * more);
    const home = Math.hypot(o.x - f.home.x, o.z - f.home.z) < Math.hypot(f.x - f.home.x, f.z - f.home.z);
    if (g > .1 && (Math.abs(g - was) < 1.25 * far && was - ahead < 1.25 * (far + BRINK) || land.steep(f.x, f.z) > 1.2 && (home || land.steep(o.x, o.z) < land.steep(f.x, f.z)))) { f.x = o.x; f.z = o.z; }   // already on the steep side: anything that leads off it
  }
  // Waiting: his place on the ring, with room to the next one and one gap left open. Answers the way to go and how fast.
  const ringOf = (f, k) => f.later || back ? RING.held : k.ring, runsIn = (f, d, k) => d > Math.max(RING.run, ringOf(f, k) + 1.2);   // far off his ring: he runs straight in
  function hover(f, d, to, k) {
    const ring = ringOf(f, k), b = to + Math.PI; if (runsIn(f, d, k)) return [to, k.run];
    let side = 0; const bear = o => Math.atan2(o.x - hero.x, o.z - hero.z), rest = crowd.filter(o => o !== f && o.mode !== 'kneel' && o.kind !== 'archer');
    for (const o of rest) { const a = angle(b - bear(o)); if (Math.abs(a) < RING.apart) side += (a || (f.id > o.id ? 1 : -1) * .01) < 0 ? Math.abs(a) - RING.apart : RING.apart - Math.abs(a); }
    { const a = angle(b - view() - Math.PI - (hero.lock ? RING.lens : 0)); if (Math.abs(a) < RING.sight) side += a < 0 ? Math.abs(a) - RING.sight : RING.sight - Math.abs(a); }   // not between the camera and the hero
    if (rest.length > 3) {   // a crowd: the two beside the widest gap keep it open
      const all = [...rest.map(bear), b].map(a => (angle(a) + Math.PI * 2) % (Math.PI * 2)).sort((x, y) => x - y); let most = 0, after = 0;
      all.forEach((a, i) => { const g = i ? a - all[i - 1] : a - all[all.length - 1] + Math.PI * 2; if (g > most) { most = g; after = a; } });
      if (most < RING.open) { if (gap(after, b) < .01) side += .3; else if (gap(after - most, b) < .01) side -= .3; }
    }
    const r = clamp(ring - d, -1, 1), s = clamp(side * 2, -1, 1), l = Math.hypot(r, s); return l < .15 ? [to, 0] : [Math.atan2(Math.sin(b) * r + Math.cos(b) * s, Math.cos(b) * r - Math.sin(b) * s), k.speed * RING.speed * Math.min(1, l * 1.6)];
  }
  // One sixtieth of a second of one foe.
  function move(f) {
    const k = FOES[f.kind], dx = hero.x - f.x, dz = hero.z - f.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz), level = Math.abs(hero.y - f.y) < 2.4;
    f.t += STEP; f.flash -= STEP; f.speed = 0; f.openWait -= STEP; f.flinchWait -= STEP; f.slipWait -= STEP; f.steady += STEP;
    if (f.steady > BALANCE.wait && f.mode !== 'kneel' && f.balance < k.balance) f.balance = Math.min(k.balance, f.balance + BALANCE.refill * STEP);
    if (f.kind === 'king') {
      if (f.mode === 'asleep') {
        if (level && d < 11 && hero.hp > 0 && !w.resting && underLid() && seen(f)) wakeKing();
        return;
      }
      if (f.mode === 'rise' || f.mode === 'lie') {
        const up = f.mode === 'rise', u = clamp(((up ? f.t : k.rise - f.t) - k.up) / (k.down - k.up));
        f.x = k.bed.x + u * (k.home.x - k.bed.x); f.y = k.bed.y - u * k.bed.high;
        if (f.t >= k.rise - EPS) {
          if (up) become(f, 'wait');
          else { become(f, 'asleep'); f.bare = false; f.hp = f.most; f.balance = k.balance; f.calm = true; w.tomb.shield = null; w.tomb.bar = false; say('king-lies', at(f)); }
        }
        return;
      }
    }
    if (f.mode === 'asleep') return sleep(f, d);
    if (k.never) return drill(f, d, to, k);
    if (!f.aware && (f.mode === 'wait' || f.mode === 'walk')) notice(f);   // struck before he knew of anybody (lying down, or just risen): he knows now
    if (f.aware && (f.mode === 'wait' || f.mode === 'walk' || f.mode === 'rest') && shy(f)) { giveUp(f); f.lame = true; if (hero.lock === f.id) hero.lock = null; return; }   // who comes so near the giant forgets the hero and goes home (idle), and the camera's hold on him goes too
    let mx = f.vx * STEP, mz = f.vz * STEP; f.vx *= .86; f.vz *= .86; const walk = (a, speed) => { mx += Math.sin(a) * speed * STEP; mz += Math.cos(a) * speed * STEP; f.speed = speed; };
    const away = Math.hypot(f.x - f.home.x, f.z - f.home.z), lost = hero.hp <= 0 || k.leash && Math.hypot(hero.x - f.home.x, hero.z - f.home.z) > k.leash || away > GIVE_UP.home || d > GIVE_UP.far, b = f.blow, x = f.x, z = f.z;
    if (f.aware) {   // what he notices about the hero
      if (d < 12) f.round += (dz * hero.vx - dx * hero.vz) / (d * d + .2) * STEP; if (w.clock % EVERY === 0) f.trail[Math.floor(w.clock / EVERY) % TRAIL] = f.round;
      f.hug = d < CHOOSE.hug ? f.hug + STEP : 0; if (f.later && (f.heldFor += STEP) > RING.heldTime) f.later = false;
    }

    if (f.slipWait <= 0 && f.kind === 'shade' && f.tier > 0 && (f.mode === 'wait' || f.mode === 'walk') && d < SLIP.near && CUTS.includes(hero.clip) && hero.t >= SLIP.after && hero.t < SLIP.after + .1 && gap(to + Math.PI, hero.face) < 1.3) slip(f, to);
    if (f.mode === 'gripped') { f.face = turn(f.face, to, Math.PI / FINISH.slide * STEP); f.vx = f.vz = 0; if (hero.clip !== 'finish' || hero.finish?.id !== f.id) release(f); return; }
    else if (f.mode === 'blow') {
      b.t += STEP;
      if (b.run) { if (!b.landed) walk(f.face, Math.min(b.speed, Math.sqrt(2 * HEELS * lip(f)))); }
      else if (!b.lit) {
        f.face = turn(f.face, to, (b.turn ?? CARRY.turn) * STEP);
        if (b.id !== 'rush') { if (d > b.until) walk(f.face, Math.min(k.follow, (d - b.until) / STEP)); else if (d < b.short) walk(to + Math.PI, Math.min(k.back, (b.short - d) / STEP)); }   // he makes room for his spear
      }
      else if (b.quiet) { if (!b.aimed) f.face = turn(f.face, to, CARRY.turn * STEP); }   // the archer: no step; he follows the hero with the bow until his aim is fixed
      else if (!b.landed && b.id !== 'rush') walk(f.face, Math.min(b.step / (ticks(b.lead) * STEP), Math.max(0, d - b.short) / STEP));
    }
    else if (f.kind === 'archer' && (f.mode === 'wait' || f.mode === 'walk' || f.mode === 'rest')) { if (archer(f, d, to, lost, k, walk)) return; }
    else if (outsideDoor(f) && (f.mode === 'wait' || f.mode === 'walk') && !lost) {
      if (f.turn) cut(f, 'wait');
      f.wait -= STEP;   // the approach to the side door counts toward his next turn
      // Struck from in there (learn) by one he does not get at, he takes his strength back, as on his bier: a heavy blow reaches further than his spear, and he cannot follow. Whoever only hides or drinks in there gives him none.
      if (f.wary > 0) { f.hp = Math.min(f.bare ? k.kept : f.most, f.hp + 40 * STEP); f.balance = Math.min(k.balance, f.balance + 40 * STEP); }
      const dist = Math.hypot(DOOR.x - f.x, DOOR.z - f.z); f.face = turn(f.face, to, k.pivot * STEP);
      if (dist > k.speed * STEP) walk(paths?.chase(f, k.size, DOOR.x, DOOR.z, TOMB.F, { what: 'door', near: .5 }) ?? Math.atan2(DOOR.x - f.x, DOOR.z - f.z), dist > .3 ? k.run : k.speed);   // near: a way ends in a cell half a metre wide (paths.js), the rest is straight on
    }
    else if (f.mode === 'wait') {
      if (lost) { giveUp(f); f.bored = 0; return; } f.wait -= STEP; const sees = level && seen(f), go = !sees || runsIn(f, d, k) ? wayTo(f) : null; f.face = turn(f.face, go ?? to, (k.recover ?? 6) * STEP);
      if (sees) { f.blind = 0; const [a, speed] = hover(f, d, to, k); if (speed) walk(go ?? a, speed); }   // running in to his ring, round what stands low between (the well): he sees over it, but cannot walk through it
      else if (closer(f)) { f.blind = 0; walk(go ?? to, d > RING.run ? k.run : k.speed); }   // on his way round to him
      else if ((f.blind = (f.blind ?? 0) + STEP) > GIVE_UP.time) { giveUp(f); return; } else walk(go ?? to, d > RING.run ? k.run : k.speed);   // he cannot get at him
    }
    else if (f.mode === 'walk') {
      if (lost) { giveUp(f); f.bored = 0; return; }
      const go = paths && !(f.turn?.id && d <= BLOWS[f.kind][f.turn.id].to && level && seen(f) && paths.open(f, hero)) ? wayTo(f) : null;   // within reach and nothing between: as always
      f.face = turn(f.face, go ?? to, (k.pivot ?? 6) * STEP); const speed = approach(f, d, to, level, k); if (f.mode === 'idle') return; if (speed && f.mode === 'walk') walk(go ?? to, speed);
    }
    else if (f.mode === 'idle') idle(f, d, to, away, k, walk);
    else if (f.mode === 'rise') { if (f.t > LAST.rise) { if (f.aware) { become(f, 'wait'); f.wait = random() * .5; } else become(f, 'idle'); } }
    else if (f.mode === 'stagger') { if (f.t > (f.shaken ?? BALANCE.flinch)) become(f, f.free > w.clock ? 'rest' : 'wait'); }
    else if (f.mode === 'knock') { if (f.t > LAST.knock) become(f, 'rest'); }
    else if (f.mode === 'rest') { if (f.kind !== 'king') f.face = turn(f.face, to, 2 * STEP); if (w.clock >= f.free) become(f, 'wait'); }
    else if (f.mode === 'opened' || f.mode === 'reel') { if (f.t > LAST[f.mode]) become(f, 'wait'); }
    else if (f.mode === 'kneel') { if (f.t > (patience(f) ?? (k.big ? LAST.kneelBrute : LAST.kneel))) release(f); }
    else if (f.mode === 'stand') { if (f.balance < k.balance / 2) f.balance = k.balance / 2; if (f.t > LAST.stand) become(f, 'wait'); }
    else if (f.mode === 'torn') { const u = clamp(f.t / LAST.torn); mx += Math.sin(f.flee) * TORN * 2 * (1 - u) / LAST.torn * STEP; mz += Math.cos(f.flee) * TORN * 2 * (1 - u) / LAST.torn * STEP; if (f.t > LAST.torn) { become(f, 'wait'); f.wait = .3; } }
    else become(f, 'wait');   // a mode nobody knows must not hold him for ever

    put(f, f.x + mx, f.z + mz); if (snagged(f, x, z)) return; const floor = land.ground(f.x, f.z, f.y + .1), fast = (f.speed > 6 ? 14 : 9) * STEP; f.y += clamp(floor - f.y, -fast, fast);
    if (f.mode === 'blow' && f.blow === b) carry(f, b, (f.x - x) * Math.sin(f.face) + (f.z - z) * Math.cos(f.face));
    const ready = f.mode === 'walk' || f.mode === 'wait', drawn = f.mode === 'blow' && !f.blow.lit; f.wary -= STEP;
    // The tall shield stays between them through a thrust. After a wheel it is swung clear.
    if (f.kind === 'king') {
      f.guard = !f.bare && (far(f) < 7 || hero.z < TOMB.side.z1) && (ready || f.mode === 'blow' || f.mode === 'knock' || f.mode === 'rest' && f.last[1] !== 'wheel');
      return;
    }
    f.guard = !f.bare && far(f) < 7 && (k.big ? ready || drawn : f.mode === 'wait' && f.tier >= k.shieldTier || f.wary > 0 && (ready || drawn));
  }
  // He wants to walk and does not get anywhere: after a while he gives up and goes home, and if he cannot do that either he is back at his post as soon as nobody looks.
  function snagged(f, x, z) {
    if (f.speed > 0 && Math.hypot(f.x - x, f.z - z) < f.speed * STEP * .25 && f.mode !== 'blow') f.snag += STEP; else f.snag = Math.max(0, f.snag - STEP * 2); if (f.snag < GIVE_UP.snag) return false;
    if (f.mode !== 'idle') { f.snag = 0; snags++; giveUp(f); f.lame = true; return true; }
    if (!outside(view(), hero, f) && far(f) < 25 && seen(f) && f.snag < GIVE_UP.snag * 4) return false; f.x = f.home.x; f.z = f.home.z; f.y = land.ground(f.x, f.z, f.kind === 'king' ? TOMB.F + 1 : undefined); f.snag = 0; snags++; return true;
  }
  // Out of the way of a stroke. Whether he does it is settled once for each stroke he sees.
  function slip(f, to) {
    if (random() >= SLIP.chance[f.tier]) { f.slipWait = SLIP.unready; return; } f.slipWait = SLIP.again; const v = SLIP.far / KNEELS_AT.glide; f.vx = -Math.sin(to) * v; f.vz = -Math.cos(to) * v; say('slip', at(f));
  }
  // Does the ground let him see the hero, eye to eye? A guard on a ledge does not look through the rock to its foot.
  function overGround(f) { const d = far(f), a = f.y + EYES, b = hero.y + EYES; for (let i = 1; i < d; i++) { const u = i / d; if (land.height(f.x + (hero.x - f.x) * u, f.z + (hero.z - f.z) * u) > a + (b - a) * u) return false; } return true; }
  function sleep(f, d) {
    if (d >= 11 && night(f.id % 4 * .015) && restless(f) && hero.hp > 0) return stir(f, d);   // at dusk one after the other, a second or two between
    if (f.duel || !(d < 11 && hero.hp > 0 && !w.resting && (d < 3 || seen(f)) && overGround(f))) return; rise(f, 0); say('rise', { x: f.x, y: f.y, z: f.z });
    for (const o of w.foes) if (o.camp === f.camp && o !== f) { if (o.mode === 'asleep') rise(o, .15 + random() * .5); else if (o.mode === 'idle' && !o.aware) notice(o); }   // those who stand guard hear it too
  }
  function underLid() { const lid = land.lid(hero.x, hero.z); return Number.isFinite(lid) && hero.y < lid; }
  function idle(f, d, to, away, k, walk) {
    if (f.kind === 'king') {
      f.hp = Math.min(f.most, f.hp + 40 * STEP);
      if (hero.hp > 0 && !w.resting && Math.abs(hero.y - f.y) < 2.4 && underLid() && far(f) < 11 && seen(f)) return notice(f);
      if (away > k.speed * STEP) {
        const a = wayHome(f) ?? Math.atan2(f.home.x - f.x, f.home.z - f.z);
        f.face = turn(f.face, a, 4 * STEP); walk(a, k.speed); f.atHome = 0;
      } else {
        f.face = turn(f.face, k.bed.face, STEP);
        if ((f.atHome += STEP) > GIVE_UP.calm) { Object.assign(f, f.home, { face: k.bed.face, atHome: 0 }); become(f, 'lie'); }
      }
      return;
    }
    if (night() && restless(f)) enlist(f); else if (f.roams && hero.lock !== f.id && (d > NIGHT.gone || d > 11 && outside(view(), hero, f))) return lieDown(f);
    f.aware = false; f.best = 99; f.bored -= STEP; const out = f.roams && night(), home = away <= (out ? NIGHT.leash : 1.5); if (home || f.bored < -20) f.lame = false;
    if (!home) { const a = Math.atan2(f.home.x - f.x, f.home.z - f.z), go = wayHome(f); f.face = turn(f.face, go ?? a, 4 * STEP); walk(go ?? a, f.roams && f.calm ? NIGHT.speed * 1.5 : k.speed); f.atHome = 0; }
    else { if (out && stroll(f, walk)); else if (f.post === null) f.face += Math.sin(f.t * .4 + f.id) * .004; else f.face = turn(f.face, f.post + Math.sin(f.t * .4 + f.id) * .12, STEP); if ((f.atHome += STEP) > GIVE_UP.calm) f.calm = true; }
    if ((!home || out) && f.hp < f.most) f.hp = Math.min(f.most, f.hp + 40 * STEP);
    if (hero.hp <= 0 || w.resting || away >= 30 || f.lame || shy(f)) return;   // lame: he could not get at the hero from here, so he walks home first
    const quiet = hearing(), sees = f.bored <= 0 && d < (gap(to, f.face) < 1.3 ? k.sight : hero.speed < quiet.speed ? quiet.hear : quiet.loud), back = !home && d < GIVE_UP.near && Math.abs(hero.y - f.y) < GIVE_UP.tall;
    if ((sees && overGround(f) || back) && seen(f)) notice(f);
  }
  /* ---------- the night ---------- */
  const night = (late = 0) => w.own.hour >= NIGHT.from + late || w.own.hour < NIGHT.to;
  const restless = f => f.kind === 'shade' && !f.duel && f.post === null && !NIGHT.still.includes(f.camp), fellows = f => w.foes.filter(o => o.camp === f.camp && restless(o));
  // Up out of the ground for the night, after nobody. Whoever is near hears it. roams: his place in the file, his own number: those of a camp are numbered one after the other, so each walks one place behind the last, however high the numbers have grown.
  function stir(f, d) { f.mode = 'rise'; f.t = 0; enlist(f); if (d < NIGHT.near) say('rise', { x: f.x, y: f.y, z: f.z, calm: true }); }
  const enlist = f => { f.roams ||= f.id; };
  // Dawn, and nobody looks: back in his grave, whole, as if he had never been up.
  function lieDown(f) { delete f.roams; Object.assign(f, { mode: 'asleep', t: 0, x: f.home.x, z: f.home.z, hp: f.most, balance: FOES[f.kind].balance, calm: true, bored: 0, atHome: 0, wait: 0, vx: 0, vz: 0 }); f.y = land.ground(f.x, f.z); }
  // The round of a camp: sixteen places about the middle of its graves, each as far out as the ground lets him go (dry, no steeper than he likes, no brink, nothing solid, not over a guard who stands there), and every step
  // from one to the next free too. Worked out from those who are there, and again when the land has filled anew (a number higher than any before): the guard who was slain that evening stands on his post again.
  const rounds = new Map();
  function roundOf(f) {
    let r = rounds.get(f.camp); if (r && f.id <= r.last) return r; const n = 16, out = [], all = fellows(f), posts = w.foes.filter(o => o.camp === f.camp && !restless(o)).map(o => o.home), c = { x: all.reduce((s, o) => s + o.home.x, 0) / all.length, z: all.reduce((s, o) => s + o.home.z, 0) / all.length };
    const at = (k, far) => ({ x: c.x + Math.sin(k * Math.PI * 2 / n) * far, z: c.z + Math.cos(k * Math.PI * 2 / n) * far }), room = FOES[f.kind].size + .15;
    const free = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(1, Math.ceil(l / .5)); let y = land.height(a.x, a.z);
      for (let i = 0; i <= m; i++) { const o = { x: a.x + (b.x - a.x) * i / m, z: a.z + (b.z - a.z) * i / m }, g = land.height(o.x, o.z); if (g < .6 || Math.abs(g - y) > .5 || land.steep(o.x, o.z) > .7 || posts.some(p => Math.hypot(p.x - o.x, p.z - o.z) < 2) || land.push(o, room, g)) return false; y = g; } return true; };
    for (let k = 0; k < n; k++) { let far = NIGHT.far; while (far > 0 && !free(c, at(k, far))) far -= .5; out.push(Math.max(0, far)); }
    for (let pass = 0; pass < 12; pass++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; while ((out[k] || out[q]) && !free(at(k, out[k]), at(q, out[q]))) { const i = out[k] >= out[q] ? k : q; out[i] = Math.max(0, out[i] - .5); } }
    const points = out.map((far, k) => at(k, far)), long = [0]; for (let k = 0; k < n; k++) { const a = points[k], b = points[(k + 1) % n]; long.push(long[k] + Math.hypot(b.x - a.x, b.z - a.z)); }
    rounds.set(f.camp, r = { points, long, last: Math.max(...w.foes.filter(o => o.camp === f.camp).map(o => o.id)) }); return r;
  }
  // One behind the other they go slowly round it, and now and then they stand. Where each should be hangs on the clock alone, a step ahead of him; he walks after that. False where there is no room for it, or while he stands.
  function stroll(f, walk) {
    const { points, long } = roundOf(f), all = long[long.length - 1]; if (all < 9) return false;
    const t = w.clock * STEP, once = NIGHT.walk + NIGHT.stand, s = (((Math.floor(t / once) * NIGHT.walk + Math.min(t % once, NIGHT.walk)) * NIGHT.speed - f.roams * NIGHT.apart) % all + all) % all;
    let k = 0; while (k < points.length - 1 && long[k + 1] <= s) k++; const a = points[k], b = points[(k + 1) % points.length], u = (s - long[k]) / (long[k + 1] - long[k] || 1), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
    const d = Math.hypot(x - f.x, z - f.z); if (d < .3) return false; let go = d > 2.5 && paths?.chase(f, FOES[f.kind].size, x, z, land.height(x, z), { what: 'round', near: 1 }) || Math.atan2(x - f.x, z - f.z);
    for (const o of w.foes) if (o !== f && o.camp === f.camp && o.mode !== 'asleep' && Math.hypot(o.x - f.x, o.z - f.z) < 1.8) { const a = angle(Math.atan2(o.x - f.x, o.z - f.z) - go); if (Math.abs(a) < 1.2) go += a < 0 ? a + 1.2 : a - 1.2; }   // round another who stands or walks across his way
    f.face = turn(f.face, go, 2.2 * STEP); walk(go, NIGHT.speed * Math.min(1.6, d)); f.t -= STEP * .3; return true;   // the picture sways him by f.t: slow steps, slow sway
  }
  // Metres of ground before him until it falls away as put() will not let him go (none within 2 m: Infinity).
  function lip(f) { const s = Math.sin(f.face), c = Math.cos(f.face), at = m => land.height(f.x + s * m, f.z + c * m); for (let m = 0; m <= 2; m += .25) if (at(m) - at(m + BRINK + .15) >= 1.25 * (BRINK + .15)) return m; return Infinity; }

  // It is his turn: he comes in at a run until his blow can start. Answers how fast he walks on.
  function approach(f, d, to, level, k) {
    const turn = f.turn, list = BLOWS[f.kind], clear = level && seen(f), unseen = outside(view(), hero, f); if (!turn) { become(f, 'wait'); return 0; }
    // He thinks again when his blow no longer fits, and now and then while the hero keeps away from him.
    turn.age += STEP; if (turn.id && (d < list[turn.id].from || unseen && turn.id !== 'thrust' || turn.age > CHOOSE.again && d > list[turn.id].to + 1)) turn.id = null;
    if (f.kind === 'king' && !w.only && turn.id && (!fitsKing(f, list[turn.id], d) || !f.bare && turn.id !== 'wheel' && fitsKing(f, list.wheel, d))) turn.id = null;
    if (!turn.id) { turn.id = choose(f, d, unseen); turn.list = null; turn.age = 0; } const b = list[turn.id];
    if (d < f.best - .4 || d < b.to + .6 && clear) { f.best = d; f.since = 0; } else if (closer(f)) f.since = 0; else if ((f.since += STEP) > GIVE_UP.time) { giveUp(f); return 0; }   // he cannot get closer: he gives up
    if ((turn.held += STEP) > TURNS.give && asking && d > b.to) { drop(f); become(f, 'wait'); return 0; }   // another is nearer: let him try
    if (d > b.to) return k.run; if (!clear || paths && !paths.open(f, hero)) return k.speed; if ((b.side !== 'shield' || w.only) && gap(to, f.face) > .5 || busy()) return 0;   // no blow begins with anything solid between them
    if (!turn.list || turn.unseen !== unseen) { turn.unseen = unseen; turn.list = plan(f, turn.id, d, unseen); }
    const mine = booking(turn.list, d); if (clash(f, mine)) return 0; begin(f, mine); return 0;
  }

  /* ---------- carrying a blow ---------- */
  // After he has moved: does it flash now, does it land now, is it over? along: how far he really came forward in this tick.
  function carry(f, b, along) {
    if (b.id === 'rush' && !b.landed) { rush(f, b, along); return; }
    if (b.quiet && !b.landed) { draw(f, b); return; }
    if (!b.lit) { if (b.t >= b.glint - EPS) flash(f, b); return; }
    if (!b.landed) { if (b.t >= b.contact - EPS) arrive(f, b); return; }
    if (b.t >= b.contact + CARRY.knock - EPS) { const free = f.free; cut(f, 'knock'); f.free = free; say('knock', at(f)); }
  }
  function arrive(f, b) {
    b.landed = true; f.book.shift(); f.free = w.clock + ticks(b.rest); say('foe-swing', { ...at(f), blow: b.id }); if (b.id === 'swat') f.swatBack = ARCHER.swatBack;
    const next = f.turn?.list[0], goes = next && !(b.id === 'bash' && far(f) > STRING.near) && !outsideDoor(f) && hero.hp > 0, how = meet(f, b, !!goes); if (f.blow !== b) return;
    // Swinging the tall shield into empty space costs balance if his opponent has stepped beyond its rim.
    if (b.overreach && how === 'miss' && escape(b, f, hero) === 'far') lose(f, b.overreach);
    if (how === 'turned') reel(f); else if (goes) { f.turn.list.shift(); tell(f, next); } else f.book = [];
  }
  function rush(f, b, along) {
    if (!b.run && b.t >= b.runs - EPS) { b.run = true; b.far = Math.min(b.most, far(f) + b.past); say('rush', at(f)); }
    else if (b.run) {
      b.gone += along; b.slow = along < CRASH.share * b.speed * STEP ? b.slow + 1 : 0;
      if (b.slow >= CRASH.ticks && lip(f) < 1) b.far = b.gone;   // nothing solid stopped him: the rush is over, he stands at the brink
      else if (b.slow >= CRASH.ticks) { cut(f, 'stagger'); f.shaken = LAST.crash; say('crash', at(f)); stop(STOPS.crash); lose(f, CRASH.balance); return; }
    }
    const d = far(f), a = Math.atan2(hero.x - f.x, hero.z - f.z), closing = Math.max(1, b.speed - (Math.sin(a) * hero.vx + Math.cos(a) * hero.vz)), left = Math.max(0, b.runs - b.t) + Math.max(0, d - b.touch) / closing;
    if (!b.lit && left <= b.lead + EPS) { flash(f, b); b.glint = b.t; b.contact = b.t + b.lead; return; }
    if (!b.run) return; const over = b.gone >= b.far, arrive = () => { say('foe-swing', { ...at(f), blow: b.id }); return meet(f, b, false); }; let struck = false;
    if (!b.met && b.lit && b.t - b.glint >= b.lead - b.sure - EPS && d <= b.touch + EPS && escape(b, f, hero) !== 'side') { b.met = true; struck = arrive() === 'hit'; }
    if (!struck && !over) return; if (!b.met && d > b.touch) arrive();   // he ran past: say how he was avoided
    if (!b.lit) { b.lit = true; b.glint = b.t - b.lead; } b.landed = true; b.run = false; b.contact = b.t; f.book = []; f.free = w.clock + ticks(b.rest);
  }
  /* ---------- the archer ---------- */
  // The bow's last stretch: the aim is fixed `aim` before the loose (at the hero's chest as he is then); a friend in the line then, and he does not loose.
  function draw(f, b) {
    if (!b.lit) { if (b.t >= b.glint - EPS) b.lit = true; return; }   // quiet: the gleam is the arrow's own, in flight
    if (!b.aimed && b.t >= b.contact - b.aim - EPS) {
      b.aimed = true; b.aimX = hero.x; b.aimY = hero.y + b.chest; b.aimZ = hero.z;
      // He lowers the bow with a friend in the line, or when the hero comes on so fast that the arrow would reach him before its gleam had its full LEAD.
      const bx = f.x + Math.sin(f.face) * ARROW.ahead, bz = f.z + Math.cos(f.face) * ARROW.ahead, l = Math.hypot(b.aimX - bx, b.aimY - bow(f), b.aimZ - bz) || 1, flat = Math.hypot(hero.x - bx, hero.z - bz) || 1;
      const coming = Math.max(0, -(hero.vx * (hero.x - bx) + hero.vz * (hero.z - bz)) / flat);
      if (friendIn(f, hero.x, hero.z) || l / (b.speed + coming) < b.lead + ARROW.spare) { cut(f, 'rest'); f.free = w.clock + ticks(ARCHER.lower); return; }
    }
    if (b.t >= b.contact - EPS) { b.landed = true; f.free = w.clock + ticks(b.rest); const book = f.book.shift() ?? null; f.book = []; loose(f, b, book); }
  }
  const bow = f => f.y + ARROW.bow;
  // Another foe within `friend` of the straight line from him to (x, z).
  function friendIn(f, x, z) {
    const dx = x - f.x, dz = z - f.z, l2 = dx * dx + dz * dz || 1;
    return w.foes.some(o => { if (o.id === f.id || o.kind === 'talos' || o.kind === 'serpent' || o.mode === 'dead' || o.mode === 'asleep' || o.freed) return false; const u = ((o.x - f.x) * dx + (o.z - f.z) * dz) / l2; if (u <= 0 || u >= 1) return false;
      return Math.hypot(o.x - f.x - dx * u, o.z - f.z - dz * u) < ARCHER.friend + FOES[o.kind].size; });
  }
  // A clear line from (x, z) where he stands: no wall at bow height, no ground over the line, no friend in it. Trees he learns by his arrow: once one has ended in the wood (rules.js) he counts trunks as well for a while, and steps aside.
  function clearFrom(f, x, z) {
    const y0 = land.ground(x, z, f.y + .1) + ARROW.bow, y1 = hero.y + BLOWS.archer.arrow.chest, d = Math.hypot(hero.x - x, hero.z - z);
    if (!land.clear(x, z, hero.x, hero.z, Math.max(y0, hero.y + 1), 0, f.wood > w.clock)) return false;
    for (let i = 1; i < d; i++) { const u = i / d, y = y0 + (y1 - y0) * u; if (land.ground(x + (hero.x - x) * u, z + (hero.z - z) * u, y - .62) > y - .2) return false; }
    return !friendIn({ id: f.id, x, z }, hero.x, hero.z);
  }
  const clearShot = f => seen(f) && clearFrom(f, f.x, f.z);
  // May he step this way? Not out of his ground round his post, not onto steep ground, not toward a drop.
  function allowed(f, a, far = .6, room = ARCHER.home) {
    const x = f.x + Math.sin(a) * far, z = f.z + Math.cos(a) * far, ax = f.x + Math.sin(a) * (far + BRINK), az = f.z + Math.cos(a) * (far + BRINK);
    return Math.hypot(x - f.home.x, z - f.home.z) <= room && land.steep(x, z) < ARCHER.steep && f.y - land.height(ax, az) < 1;
  }
  // Waiting, resting or holding the turn: he keeps between near and far, backs away from the hero (straight, else 60 degrees off; 120 off would only take him back and forth at the edge of his ground), and looks for a clear line.
  function keep(f, d, to, k, walk) {
    const go = paths && d > ARCHER.far && !(f.swatBack > 0) ? wayTo(f) : null;   // coming nearer, round what stands between
    f.face = turn(f.face, go ?? to, 6 * STEP); const away = to + Math.PI, run = f.swatBack > 0;
    if (f.press && (d >= ARCHER.near || f.mode === 'rest' || run)) f.press = false;   // cornered, he goes in until he has swatted or the hero is far enough to shoot
    if ((run || d < ARCHER.near) && f.hold !== true && !f.press) {
      for (const off of [0, -1.047, 1.047]) if (allowed(f, away + off)) { const speed = run ? k.run : k.speed; walk(away + off, speed); f.goal = null; if (run) f.swatBack -= speed * STEP; return; }
      f.swatBack = 0; f.press = d < shortest(f);   // nowhere to go: he holds and fights from here (and does not step back and forth at the edge of his ground)
    }
    // Held to his ground with the hero too near to shoot: he goes at him with the bow, to swat (not while he rests), up to `near` beyond his ground.
    if ((f.hold === true || f.press || d < ARCHER.near) && d < shortest(f) && d > BLOWS.archer.swat.to - .2 && f.mode !== 'rest' && allowed(f, to, .6, ARCHER.home + ARCHER.near)) { f.goal = null; walk(to, k.speed); return; }
    if (d < ARCHER.near && f.hold !== true && !f.press) return;
    f.swatBack = 0;
    if (d > ARCHER.far && allowed(f, go ?? to)) { walk(go ?? to, k.speed); f.goal = null; return; }
    if (f.goal) { const gx = f.goal.x - f.x, gz = f.goal.z - f.z, l = Math.hypot(gx, gz); if (l < .15) f.goal = null; else { walk(Math.atan2(gx, gz), Math.min(k.speed, l / STEP)); return; } }
    if (d < BLOWS.archer.arrow.from || d > BLOWS.archer.arrow.to || (f.look = (f.look ?? 0) - STEP) > 0 || clearShot(f)) return;
    f.look = ARCHER.look;   // no clear line: a few steps to his left, then to his right; round a tree he goes twice and three times as far
    for (const side of f.wood > w.clock ? [1, -1, 2, -2, 3, -3] : [1, -1]) { const a = to + Math.sign(side) * Math.PI / 2, x = f.x + Math.sin(a) * ARCHER.sidestep * Math.abs(side), z = f.z + Math.cos(a) * ARCHER.sidestep * Math.abs(side);
      if (Math.hypot(x - f.home.x, z - f.home.z) <= ARCHER.home && land.steep(x, z) < ARCHER.steep && Math.abs(land.height(x, z) - f.y) < 1 && clearFrom(f, x, z)) { f.goal = { x, z }; return; } }
  }
  // Nearer than this he does not shoot: the arrow would come before its gleam had its LEAD.
  const shortest = f => { const a = BLOWS.archer.arrow; return Math.max(a.from, leadOf(f.tier) * a.speed + ARROW.ahead + ARROW.spare * a.speed); };
  // The archer's own waiting, resting and turn. Answers true when he has given up.
  function archer(f, d, to, lost, k, walk) {
    if (f.mode !== 'rest' && lost) { giveUp(f); f.bored = 0; return true; }
    keep(f, d, to, k, walk);
    if (f.mode === 'rest') { if (w.clock >= f.free) become(f, 'wait'); return false; }
    if (f.mode === 'wait') { f.wait -= STEP;   // `blind` is kept between his turns: only a clear line (or the hero close) clears it
      if (d > BLOWS.archer.arrow.to && !f.speed && (f.blind = (f.blind ?? 0) + STEP) > GIVE_UP.time) { giveUp(f); return true; } return false; }   // at the edge of his ground, the hero out of his bow's reach: he lets him go, as every other foe does
    const turn = f.turn; if (!turn) { become(f, 'wait'); return false; } turn.age += STEP;
    const clear = clearShot(f); if (clear || d < BLOWS.archer.arrow.from) f.blind = 0; else if ((f.blind = (f.blind ?? 0) + STEP) > GIVE_UP.time) { giveUp(f); return true; }   // he finds no line to him
    const only = f.only ?? w.only, may = id => !only || !READY.archer.includes(only) || only === id, list = BLOWS.archer;
    const short = shortest(f);
    const id = d <= list.swat.to && may('swat') && (!paths || seen(f) && paths.open(f, hero)) ? 'swat' : d >= short && d <= list.arrow.to && clear && may('arrow') ? 'arrow' : null;
    if (!id || gap(to, f.face) > .5 || busy() || hero.hp <= 0) { if (turn.age > TURNS.give) { drop(f); become(f, 'wait'); } return false; }
    const unseen = outside(view(), hero, f); turn.id = id; turn.unseen = unseen; turn.list = [make(f, id, 1, { unseen })];
    const mine = booking(turn.list, d); if (clash(f, mine)) { if (turn.age > TURNS.give) { drop(f); become(f, 'wait'); } return false; }
    begin(f, mine); return false;
  }

  /* ---------- the training man ---------- */
  // He stands on his post and never leaves it: he turns to the hero, and while a lesson runs he strikes with the lesson's blow when it can reach him. Outside a lesson he only watches.
  // What befalls him (reel, kneel, the finisher) runs as for a bronze-shield, without the glide.
  function drill(f, d, to, k) {
    const b = f.blow, L = lesson(); f.vx = f.vz = 0;
    if (f.mode === 'gripped') { if (hero.clip !== 'finish' || hero.finish?.id !== f.id) release(f); }
    else if (f.mode === 'blow') {
      b.t += STEP; if (!b.lit) f.face = turn(f.face, to, (b.turn ?? CARRY.turn) * STEP);
      carry(f, b, 0);
    }
    else if (f.mode === 'knock') { if (f.t > LAST.knock) become(f, 'rest'); }
    else if (f.mode === 'rest') { f.face = turn(f.face, to, 2 * STEP); if (w.clock >= f.free) become(f, L ? 'wait' : 'idle'); }
    else if (f.mode === 'stagger') { if (f.t > (f.shaken ?? BALANCE.flinch)) become(f, 'rest'); }
    else if (f.mode === 'opened' || f.mode === 'reel') { if (f.t > LAST[f.mode]) become(f, L ? 'wait' : 'idle'); }
    else if (f.mode === 'kneel') { if (f.t > LAST.kneelBrute) release(f); }
    else if (f.mode === 'stand') { f.balance = k.balance; if (f.t > LAST.stand) become(f, L ? 'wait' : 'idle'); }
    else if (f.mode === 'wait' && L) {
      if (f.t < STEP * 1.5) f.wait = LESSON.wait[0] + random() * (LESSON.wait[1] - LESSON.wait[0]);   // a new wait: how long he lets the hero get ready
      f.wait -= STEP; f.face = turn(f.face, to, CARRY.turn * STEP); const reaches = id => { const b = BLOWS[f.kind][id]; return d >= b.from && d < Math.min(b.to, b.reach + .3 + LESSON.within); };
      const fit = L.step !== 'on' ? [] : L.blow === 'all' ? READY[f.kind].filter(reaches) : reaches(L.blow) ? [L.blow] : [];
      if (fit.length && f.wait <= 0 && hero.hp > 0 && !w.resting && Math.abs(hero.y - f.y) < 2.4 && gap(to, f.face) < .5 && !(hero.clip === 'finish' && hero.t < FINISH.still) && seen(f)) {
        const id = fit.length > 1 ? pick(f, fit) : fit[0], list = [make(f, id, 1)], mine = booking(list, d); if (!clash(f, mine)) { f.turn = { id, list, unseen: false, lap: false, age: 0, held: 0 }; begin(f, mine); }
      }
    }
    else { if (f.mode !== (L ? 'wait' : 'idle')) become(f, L ? 'wait' : 'idle'); if (d < 13) f.face = turn(f.face, to, CARRY.turn * STEP); }   // he watches whoever comes near
    // Without a lesson he is a statue: nobody's foe. With one he is after the hero, and the lesson ends when the hero leaves, falls or rests, or a foe has noticed him close by.
    f.aware = !!L; f.calm = false;
    if (L) { const gone = d > LESSON.far || Math.abs(hero.y - f.y) > 2.4; f.away = gone ? (f.away ?? 0) + STEP : 0;
      if (f.away > LESSON.leave || hero.hp <= 0 || w.resting || w.foes.some(o => o !== f && o.aware && o.mode !== 'dead' && Math.hypot(o.x - f.x, o.z - f.z) < LESSON.foes)) end(); }
    const ready = f.mode === 'wait', drawn = f.mode === 'blow' && !f.blow.lit; f.guard = !!lesson() && d < 7 && (ready || drawn);
  }
  // The lesson is over: he lets his blow go, stands at rest on his post, his balance whole.
  function still(f) { if (f.mode !== 'gripped') cut(f, 'idle'); f.balance = FOES[f.kind].balance; f.aware = false; f.away = 0; f.guard = false; }
  // In the lesson of all three: one of those that reach the hero where he stands, never the same three times running.
  function pick(f, fit) { const all = fit.filter(id => !(f.last[0] === id && f.last[1] === id)), from = all.length ? all : fit; return from[Math.floor(random() * from.length)]; }

  // Struck by a stroke while he was not at rest: a shade from tier 1 on keeps his shield up for a while, also while he draws back. The king, struck from the side room, gathers his strength for as long (move).
  function learn(f) { if (barring(f) || f.kind === 'shade' && f.tier > 0 && !f.duel && (f.mode === 'wait' || f.mode === 'walk' || f.mode === 'blow')) f.wary = SLIP.wary; }
  return { rise, cut, wayHome, learn, think, move, put, still, armed, helpless: f => asleep(f) || HELPLESS.includes(f.mode), lose, kneel, open, flinch, grip, release, tear, notice, died, points, snags: () => snags, crowd: () => crowd, clank: f => { f.clanks = [...f.clanks.slice(-1), w.clock]; } };
}
