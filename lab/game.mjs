// Opens a folder of rules. Both the fights in bulk (fights.mjs) and the right answers (answers.mjs) begin here.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';

export const CAMPS = ['road', 'wreck', 'theatre', 'grove', 'bay', 'wood', 'camp', 'climb', 'ledge', 'temple'];
export const STATS = { start: {}, early: { might: 1, vigour: 2 }, later: { might: 2, vigour: 3, breath: 1 }, last: { might: 3, vigour: 4, breath: 2 } };
// How strong the game expects him to be when he comes there (tools/duel.mjs of the game).
export const STRENGTH = { road: 'start', wreck: 'start', theatre: 'early', grove: 'early', bay: 'early', wood: 'later', camp: 'later', climb: 'later', ledge: 'later', temple: 'last', king: 'early' };
export const flat = { ground: () => 5, height: () => 5, fall: () => [0, 0], steep: () => 0, push: () => false, clear: () => true, blocked: () => false, map: () => 0 };

export async function open(folder) {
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

export async function setUp(game, place, stats, seed) {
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
