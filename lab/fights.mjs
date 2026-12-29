// Fights in bulk, without a picture. Python asks (lab.py), this plays.
//
//   node lab/fights.mjs <rules folder> [workers] < jobs.json > results.json
//
// A job: { id, player, place, stats, seeds: [..], keep: 'nothing' | 'inputs' | 'story' | 'books', inputs: [..], rules: another folder }
// player: { loop: [step, ..] }   a blind player: he knows where the nearest foe stands, and never what that foe is doing
//         { style: 'mixed' }     one of the game's own players (game/players.js), who sees what a person sees, a person's reaction late
//         { replay: true }       plays the inputs it is given, one list for each seed, and says when the fight first goes another way
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const LONGEST = 100;                       // seconds a fight may last
const DRUNK = .6;                          // the flask heals after .55 s
export const CAMPS = ['road', 'wreck', 'theatre', 'grove', 'bay', 'wood', 'camp', 'climb', 'ledge', 'temple'];
const STATS = { start: {}, early: { might: 1, vigour: 2 }, later: { might: 2, vigour: 3, breath: 1 }, last: { might: 3, vigour: 4, breath: 2 } };
// How strong the game expects him to be when he comes there (tools/duel.mjs of the game).
const STRENGTH = { road: 'start', wreck: 'start', theatre: 'early', grove: 'early', bay: 'early', wood: 'later', camp: 'later', climb: 'later', ledge: 'later', temple: 'last', king: 'early' };
const flat = { ground: () => 5, height: () => 5, fall: () => [0, 0], steep: () => 0, push: () => false, clear: () => true, blocked: () => false, map: () => 0 };

async function open(folder) {
  const from = name => import(new URL(name, pathToFileURL(resolve(folder) + '/')));
  const [rules, players, guide] = await Promise.all([from('game/rules.js'), from('game/players.js'), from('game/guide.js')]);
  let dug = null;                          // the king's ground: the island, settled and dug
  const chamber = async () => {
    if (dug) return dug;
    const [{ openLand }, { settle }, { dig, TOMB }] = await Promise.all([from('game/land.js'), from('game/village.js'), from('game/tomb.js')]);
    const land = await openLand(new Uint8Array(gunzipSync(readFileSync(new URL('art/land/island.bin', pathToFileURL(resolve(folder) + '/')))))); settle(land); dig(land);
    return dug = { land, floor: TOMB.F };
  };
  return { rules, players, guide, chamber };
}

async function setUp(game, place, stats, seed) {
  const strong = STATS[stats ?? STRENGTH[place]];
  if (place === 'king') {
    const { land, floor } = await game.chamber(), w = game.rules.createWorld(land, { seed, camps: [], talos: false, trainer: false }), h = w.hero;
    Object.assign(w.own.stats, strong); w.setTomb({ stones: 'sprung', king: 'awake' });
    const x = -38.5, z = 291, y = land.ground(x, z, floor + .7, .62, -Infinity);
    Object.assign(h, { x, z, y, top: y, face: -Math.PI / 2, safe: 0, hp: w.max.hp, stamina: w.max.stamina });
    return { w, middle: { x: -41, z: 291 }, senses: game.guide.senses(land) };
  }
  const camp = game.rules.CAMPS.find(c => c.id === place), w = game.rules.createWorld(flat, { seed, camps: [camp], talos: false }), h = w.hero;
  Object.assign(w.own.stats, strong); Object.assign(h, { x: camp.x, z: camp.z - 17, y: 5, top: 5, face: 0, safe: 0, hp: w.max.hp, stamina: w.max.stamina });
  return { w, middle: camp, senses: {} };
}

/* ---------- the blind player ---------- */
// A step of his loop: which way he walks (seen from the nearest foe), running or not, one button, how often he presses it, for how many ticks, the shield up or not.
export const WAYS = { stand: null, in: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2, 'in-left': Math.PI / 4, 'in-right': -Math.PI / 4, 'back-left': 3 * Math.PI / 4, 'back-right': -3 * Math.PI / 4 };
export const BUTTONS = ['none', 'strike', 'hold', 'heavy', 'charge', 'roll', 'jump', 'guard'];
function blind(loop, drinks) {
  let at = 0, left = loop[0].ticks, since = 0, asked = -99, tick = 0;
  return w => {
    const h = w.hero; let near = null, best = Infinity; tick++;
    for (const f of w.foes) { if (f.mode === 'dead' || f.kind === 'talos') continue; const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < best) { best = d; near = f; } }
    const to = near ? Math.atan2(near.x - h.x, near.z - h.z) : 0, input = { x: 0, z: 0, view: to };
    // His own health he does see. When it is low he lets go of everything else, drinks, and backs off while he does.
    if (drinks && h.clip !== 'death' && (h.clip === 'drink' && h.t < DRUNK || h.flasks > 0 && h.hp < w.max.hp * drinks)) {
      input.x = Math.sin(to + Math.PI); input.z = Math.cos(to + Math.PI); if (h.clip !== 'drink' && tick - asked > 15) { asked = tick; input.drink = true; } return input;
    }
    if (best > 6) { input.x = Math.sin(to); input.z = Math.cos(to); return input; }          // too far off for anything: he walks up to them
    const s = loop[at], way = WAYS[s.way], press = since % s.every === 0;
    if (way !== null) { input.x = Math.sin(to + way); input.z = Math.cos(to + way); if (s.run) input.sprint = true; }
    if (s.guard || s.button === 'guard') { input.guard = true; if (since === 0 || s.button === 'guard' && press) input.guardTap = true; }
    if (s.button === 'strike' && press) input.attack = true;
    if (s.button === 'hold') { if (press) input.attack = true; input.hold = true; }
    if (s.button === 'heavy' && press) input.heavy = true;
    if (s.button === 'charge') { if (since === 0) input.heavy = true; input.heavyHold = !h.full; }
    if (s.button === 'roll' && press) input.dodge = true;
    if (s.button === 'jump' && press) input.jump = true;
    since++; if (--left <= 0) { at = (at + 1) % loop.length; left = loop[at].ticks; since = 0; }
    return input;
  };
}

// The game's players with one way to fight go on hammering their button when they reach for a flask, so that the flask never gets its turn.
// A person lets go of the button. So nothing but the flask is pressed for a third of a second after they ask for it.
const ONE_WAY = new Set(['masher', 'spinner', 'shover', 'hopper', 'stroller', 'backer']);
function hands(play, style) {
  if (!ONE_WAY.has(style)) return play; let left = 0;
  return w => {
    const input = play(w); if (!input) return input; if (input.drink) left = 20; else if (left > 0) left--;
    if (left > 0) for (const press of ['attack', 'heavy', 'heavyHold', 'hold', 'dodge', 'jump', 'guardTap', 'guard']) if (input[press]) input[press] = false;
    return input;
  };
}

/* ---------- one fight ---------- */
const TOLD = new Set(['swing', 'dodge', 'leap', 'hit', 'hurt', 'miss', 'kneels', 'slain', 'finish', 'tell', 'glint', 'foe-swing', 'charge', 'block', 'turned', 'guard-broken', 'healed']);
async function fight(game, job, seed, n) {
  const { w, middle, senses } = await setUp(game, job.place, job.stats, seed), h = w.hero, all = w.foes.length, full = w.foes.reduce((sum, f) => sum + f.hp, 0);
  const replay = job.player.replay ? job.inputs[n] : null;
  const play = replay ? null : job.player.loop ? blind(job.player.loop, job.player.drinks) : hands(game.players.createPlayer(job.player.style, seed, { flasks: true, ...senses }), job.player.style);
  const inputs = job.keep === 'inputs' ? [] : null, story = job.keep === 'story' ? [] : null, print = createHash('sha1');
  let end = 'time', tick = 0, parted = null, empty = 0; const most = (job.player.style === 'leaver' ? 400 : LONGEST) * 60;
  const marks = job.keep === 'inputs' ? [] : null;        // how the world stands, every tenth of a second: a replay is held against these
  const books = job.keep === 'books' ? { spent: 0, back: 0, backTicks: 0, lost: 0, healed: 0, wounds: 0, safe: 0, hits: 0, harm: 0, largest: 0, begun: 0, arrived: 0, blocked: 0, turned: 0, kneels: 0, finishes: 0, heavies: 0, strokes: 0, rolls: 0 } : null;
  for (; tick < most; tick++) {
    let input; const breath = h.stamina, life = h.hp;
    if (replay) { input = replay.inputs[tick]; if (!input) break; }
    else {
      input = play(w);
      if (!input) { const a = Math.atan2(middle.x - h.x, middle.z - h.z), d = Math.hypot(middle.x - h.x, middle.z - h.z); input = d > 1 ? { x: Math.sin(a), z: Math.cos(a), view: a, walk: job.player.style === 'leaver' } : { x: 0, z: 0, view: h.face }; }
    }
    if (inputs) inputs.push({ ...input });
    const events = w.step(input); if (h.stamina <= 0) empty++;
    if (books) {                                        // what he pays, what he gets, and what the foes do about it
      const b = books, ds = h.stamina - breath, dh = h.hp - life; if (ds > 0) { b.back += ds; b.backTicks++; } else b.spent -= ds; if (dh > 0) b.healed += dh; else b.lost -= dh; if (h.safe > 0) b.safe++;
      for (const e of events) {
        if (e.type === 'hurt') b.wounds++; else if (e.type === 'hit') { b.hits++; b.harm += e.damage; b.largest = Math.max(b.largest, e.damage); } else if (e.type === 'tell') b.begun++; else if (e.type === 'foe-swing') b.arrived++; else if (e.type === 'block') b.blocked++; else if (e.type === 'turned') b.turned++;
        else if (e.type === 'kneels') b.kneels++; else if (e.type === 'finish') b.finishes++; else if (e.type === 'dodge') b.rolls++; else if (e.type === 'swing') { if (e.move === 'heavy') b.heavies++; else if (e.move !== 'finish') b.strokes++; }
      }
    }
    if (story) for (const e of events) if (TOLD.has(e.type)) story.push({ at: +(tick / 60).toFixed(2), what: e.type, by: e.move ?? e.blow ?? e.by ?? e.how ?? '', kind: e.kind ?? '', damage: e.damage ?? undefined, health: Math.round(h.hp), stamina: Math.round(h.stamina), distance: +Math.min(...w.foes.filter(f => f.mode !== 'dead').map(f => Math.hypot(f.x - h.x, f.z - h.z)), 99).toFixed(1) });
    if ((marks || replay) && tick % 6 === 0) {
      const mark = [h.x, h.y, h.z, h.hp, h.stamina, h.clip, ...w.foes.flatMap(f => [f.x, f.z, f.hp, f.mode])].join();
      const short = createHash('sha1').update(mark).digest('base64').slice(0, 8);
      if (marks) marks.push(short); else if (parted === null && replay.marks[tick / 6] !== short) parted = tick;
    }
    if (h.hp <= 0) { end = 'fell'; break; }
    if (w.kills >= all) { end = 'won'; break; }
  }
  const left = w.foes.reduce((sum, f) => sum + Math.max(0, f.mode === 'dead' ? 0 : f.hp), 0);
  const out = { seed, end, seconds: +(tick / 60).toFixed(2), health: +(Math.max(0, h.hp) / w.max.hp).toFixed(4), dealt: +Math.min(1, Math.max(0, 1 - left / full)).toFixed(4), empty: +(empty / Math.max(1, tick)).toFixed(4) };
  if (inputs) Object.assign(out, { inputs, marks }); if (story) out.story = story; if (books) out.books = books; if (replay) out.parted = parted === null ? null : +(parted / 60).toFixed(2);
  return out;
}

if (isMainThread) {
  const [folder, workers = '2'] = process.argv.slice(2), jobs = JSON.parse(readFileSync(0, 'utf8')), parts = [];
  for (const job of jobs) { const size = job.keep === 'inputs' || job.player.replay ? 5 : 10; for (let i = 0; i < job.seeds.length; i += size) parts.push({ id: job.id, from: i, job: { ...job, seeds: job.seeds.slice(i, i + size), inputs: job.inputs?.slice(i, i + size) } }); }
  const results = Object.fromEntries(jobs.map(j => [j.id, new Array(j.seeds.length)])); let next = 0, failed = null;
  await Promise.all(Array.from({ length: Math.min(+workers, Math.max(1, parts.length)) }, () => new Promise(done => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { folder }, resourceLimits: { maxYoungGenerationSizeMb: 96 } }); let open = null;
    const give = () => { if (failed || next >= parts.length) { worker.terminate(); done(); return; } open = parts[next++]; worker.postMessage(open.job); };
    worker.on('message', m => { if (m.failed) { failed ??= m.failed; worker.terminate(); done(); return; } if (m.ready) return give(); m.results.forEach((r, i) => { results[open.id][open.from + i] = r; }); give(); });
    worker.on('error', e => { failed ??= String(e.stack ?? e); done(); });
  })));
  process.stdout.write(JSON.stringify(failed ? { failed: failed.slice(0, 1500) } : { results }));
} else if (parentPort) {
  try {
    const games = new Map(), rulesOf = folder => { if (!games.has(folder)) games.set(folder, open(folder)); return games.get(folder); };
    await rulesOf(workerData.folder); parentPort.postMessage({ ready: true });
    parentPort.on('message', async job => { try { const game = await rulesOf(job.rules ?? workerData.folder), results = []; for (let i = 0; i < job.seeds.length; i++) results.push(await fight(game, job, job.seeds[i], i)); parentPort.postMessage({ results }); } catch (e) { parentPort.postMessage({ failed: String(e.stack ?? e) }); } });
  } catch (e) { parentPort.postMessage({ failed: String(e.stack ?? e) }); }
}
