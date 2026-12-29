// Which answer to each blow of a foe is the best one? A port of the exam in the game's own tools/duel.mjs.
//
//   node lab/answers.mjs <rules folder> [workers] [tries]      prints { "brute bash": { back: 65, side: 59, … }, … }
//
// One foe, one blow, one player who knows a single answer and a single way to use the opening. The points: what the foe
// lost, health and balance, until 1.8 s after his blow, less half the stamina and twice the health it cost the player.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { STATS, flat, open, setUp } from './game.mjs';

const BLOWS = [['shade', 'thrust', 1], ['shade', 'held', 2], ['shade', 'double', 2], ['shade', 'sweep', 2], ['brute', 'thrust', 2], ['brute', 'second', 2], ['brute', 'sweep', 2],
  ['brute', 'bash', 2], ['brute', 'rush', 2], ['archer', 'arrow', 1], ['king', 'over', 1], ['king', 'thrust', 1], ['king', 'wheel', 1]];
const ANSWERS = ['side', 'turn', 'block', 'jump', 'back', 'roll'], OPENINGS = ['strokes', 'heavy', 'full'];

async function before(game, kind, tier, seed) {
  if (kind === 'king') return (await setUp(game, 'king', null, seed)).w;
  const w = game.rules.createWorld(flat, { seed, camps: [], talos: false }), h = w.hero; Object.assign(w.own.stats, STATS.early);
  Object.assign(h, { x: 0, z: 0, y: 5, top: 5, face: 0, safe: 0, hp: w.max.hp, stamina: w.max.stamina });
  w.muster([kind], tier, kind === 'archer' ? { far: 12 } : undefined); return w;      // 12 m off is where an archer shoots from
}
async function once(game, [kind, blow, tier], answer, opening, seed) {
  const { FOES, ticks } = game.fight, w = await before(game, kind, tier, seed), h = w.hero, f = w.foes[0], after = ticks(1.8); w.only = blow; f.steady = -1e6;
  if (blow === 'rush') { f.x *= .95; f.z *= .95; }
  const play = game.players.createPlayer('exam', seed, { answer: blow === 'second' ? { thrust: 'block', second: answer } : answer, target: blow, opening });
  let on = false, gain = 0, spent = 0, lost = 0, hp = f.hp, balance = f.balance, stamina = h.stamina, health = h.hp, landed = 0;
  for (let i = 0; i < 1500; i++) {
    const events = w.step(play(w) || { x: 0, z: 0 }), told = events.find(e => e.type === 'tell');
    if (told && told.blow === blow && !on) { on = true; f.hp = f.most; f.balance = FOES[kind].balance; h.stamina = w.max.stamina; h.hp = w.max.hp; hp = f.hp; balance = f.balance; stamina = h.stamina; health = h.hp; gain = 0; }
    else if (told && on && told.n === 1) break;
    if (on) {
      gain += Math.max(0, hp - f.hp) + Math.max(0, balance - f.balance); spent += Math.max(0, stamina - h.stamina); lost += Math.max(0, health - h.hp);
      if (!landed && events.some(e => e.type === 'foe-swing' && e.blow === blow)) landed = w.clock;
      if (f.mode === 'dead' || f.bare || landed && w.clock - landed > after) break;
    }
    hp = f.hp; balance = f.balance; stamina = h.stamina; health = h.hp; f.steady = -1e6;
  }
  return gain - spent / 2 - lost * 2;
}

if (isMainThread) {
  const [folder, workers = '2', tries = '60'] = process.argv.slice(2), parts = BLOWS.flatMap(blow => ANSWERS.map(answer => ({ blow, answer, tries: +tries }))), table = Object.fromEntries(BLOWS.map(([kind, blow]) => [`${kind} ${blow}`, {}]));
  let next = 0, failed = null;
  await Promise.all(Array.from({ length: +workers }, () => new Promise(done => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { folder }, resourceLimits: { maxYoungGenerationSizeMb: 96 } });
    const give = () => { if (failed || next >= parts.length) { worker.terminate(); done(); return; } worker.postMessage(parts[next++]); };
    worker.on('message', m => { if (m.failed) { failed ??= m.failed; worker.terminate(); done(); return; } if (m.points !== undefined) table[`${m.blow[0]} ${m.blow[1]}`][m.answer] = m.points; give(); });
    worker.on('error', e => { failed ??= String(e.stack ?? e); done(); });
  })));
  process.stdout.write(JSON.stringify(failed ? { failed: failed.slice(0, 1500) } : { answers: table }));
} else if (parentPort) {
  try {
    const game = { ...await open(workerData.folder), fight: await import(new URL('game/fight.js', pathToFileURL(resolve(workerData.folder) + '/'))) }; parentPort.postMessage({ ready: true });
    parentPort.on('message', async ({ blow, answer, tries }) => {
      try {
        let best = -Infinity; for (const opening of OPENINGS) { let sum = 0; for (let seed = 1; seed <= tries; seed++) sum += await once(game, blow, answer, opening, seed); best = Math.max(best, sum / tries); }
        parentPort.postMessage({ blow, answer, points: +best.toFixed(2) });
      } catch (e) { parentPort.postMessage({ failed: String(e.stack ?? e) }); }
    });
  } catch (e) { parentPort.postMessage({ failed: String(e.stack ?? e) }); }
}
