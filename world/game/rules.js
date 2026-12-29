// The rules of the open world, with no graphics in this file. Same seed, same save and same inputs always give the same adventure,
// so a script can play it and a test can check it. The sword strokes are the ones from the arena (sim.js), so the fight feels the same.
// The numbers of the fight are in fight.js, what the small foes think and do is in minds.js.
import { Math } from './exact.js';
import { STEP, THRUST, CONTACT, CONE } from './sim.js';
import { ALTARS, HALF, PLACES, place } from './places.js';
import { ANSWER, ARCHER, ARROW, BACKING, BALANCE, BEHIND, BLOWS, BOLT, BROKEN, CHARGE, FINISH, FOES, FULL, GUARD, HOLD, KEPT, KICK, LEAD, LESSON, LUNGE, MOVES, PLUNGE, POWERS, QUIET, RAISED, SAFE, SANDALS, STOPS, STROKES, behind, escape, healthOf, outside, phase, shielded, ticks } from './fight.js';
import { GODS } from './gods.js';
import { createMinds } from './minds.js';
import { createPaths } from './paths.js';   // the way round what is solid, for a foe whose straight way is not free
import { TOMB } from './tomb.js';
import { createTraps, TRAPS } from './traps.js';
import { createBeasts } from './beasts.js';   // the great serpent of the grove: only in a land with a lair (serpent.js, openLair)
import { SERPENT } from './serpent.js';
import { NAIL, SHED, solidsOf, beside } from './pull.js';   // the golden nail in the heel of the giant on his knee
import { createHeave } from './heave.js';   // the great stone below the Lookout, which he cannot lift until the giant is dead
import { cleanQuests, createQuests, TALK } from './quests.js';   // the village's people, their talk and their three tasks
import { cleanWalk, createRounds } from './rounds.js';   // the giant's way round the island while nobody fights him
import { cleanCrew, createCrew, GIVE, HELD, STEERSMAN } from './crew.js';   // the twenty-nine of the black ship, on their knees, let go, in truce: chapter two
import { cleanVein, createVein, BESIDE, OWN, SPOTS } from './vein.js';   // the night his vein is filled again
import { createRise } from './rise.js';   // and he gets up and goes to stand in the sea
import { createShore } from './shore.js';   // the red ship beside the wreck, her herald, and Leukon while he is away from the village
export { STEP, THRUST, CONTACT, CONE, MOVES, phase };

/* ---------- numbers to tune ---------- */
export const COST = { ...Object.fromEntries(Object.entries(MOVES).map(([name, move]) => [name, move.cost])), roll: 18, backstep: 12, jump: 10, sprint: 13 };
export const ROLL = { time: .62, far: 4.4, from: .03, safe: .42 }, BACK = { time: .40, far: 2.2, from: .0, safe: .26 };
export const FLOOR = { up: 4.4, throws: 5.4, lands: .50, slides: 15, turns: 10, roll: 1.15, goes: 2.35, time: 2.6 };   // thrown on his back by the giant on his rounds. up, throws: metres a second; he turns towards him in the air. lands: seconds until he lies, from then on he slides to a stop. roll: from here on he may roll out of it. goes: he walks on, if he wants to. time: he stands
// How he comes down from a long fall (over 6.5 m) in a person's play (tries.body). crash: on his hands and knees. sunk: since his body has changed, and as long as it costs him less than GROWN.light of his health, deep in his knees, one hand on the ground. slides: how soon he comes to a stop; roll, goes: from here on he may roll out of it, or go on; time: he stands.
export const LANDS = { crash: { slides: 14, roll: .8, goes: 1.15, time: 1.5 }, sunk: { slides: 14, roll: .3, goes: .62, time: 1 } };
export const WAKES = { goes: .3, time: 2 };   // he comes to himself at his altar on his knees and gets up (tries.stays): from `goes` on any key has him on his feet
export const SPEED = { walk: 2, run: 5.5, sprint: 8, drink: 1.8, guard: 4.6 };
// A jump: speed up off the ground, up again in the air (the sandals), and the pull down while in the air. Peaks 1.74 m (it was 1.24 with 7.4 and 21), in the air .75 s (was .70),
// so he jumps higher without hanging: stronger gravity keeps it quick. The second leap adds 1.83 m at most (was 1.31). land: from a drop this high he lands and gathers himself.
export const JUMP = { up: 9.54, again: 9.78, gravity: 25, land: 2.3 };
// Ground steeper than this resists walking up it (and past 1.15 slides him down). He can only take off from ground below it.
export const WALKABLE = .95;
export const LIP = { near: .8, drop: .75, far: 1.8, deep: 2, steep: .95, over: 1.6 };   // what counts as the lip of a cliff (see brink). over: on ground this steep he is past it
export const GROWN = { heals: 2, from: .5, after: 4, surge: 6, falls: 5, light: .5 };   // his body once the giant is dead and has spoken: health a second that comes back by itself, from so much of the whole on, so long after the last wound; once, with the giant's last words, all of it in so many seconds; what a metre of falling over 6.5 costs him (before: 11), and a landing that costs less than this share of his health does not throw him
export const LOCK = { lost: 1.2, on: 14 };   // lost: seconds a locked foe may stay behind a wall (out of seen()) before the lock lets go; Q takes none behind a wall. on: when the locked foe falls the lock goes on by itself to one this near
export const WAITS = { drink: .35, call: .25, use: .25 };   // R, F and E pressed while his hands are full are still good for so long (strike, heavy, roll and jump have their own times in press())
// The sea bears him: he never stands deeper than `deep` (from `slows` down he wades out slower and slower), and from `wet` over it down (over `bears` metres) a steep bank slides him less and lets him wade up steeper ground, `eases` more at most. Deeper than `over` only an address puts him: ashore at once.
// Stranded, at a cliff's foot: no way on foot leads from there to more than `land` square metres of dry firm ground (a rock is no land). When he has pushed for land in vain there for `stuck` seconds in all (slower than `still`), the sea gives him back to the last dry ground he could have walked out to; that is looked for anew every `step` metres.
// He pushes for land when the bank before him is too steep for him, or straight back to that ground, and never when he pushes away from it (`back` and `away`, the cosines). Where there is a way out the sea never takes him, whatever stops him, nor from higher than `high`.
export const SEA = { deep: -1, slows: -.6, over: -1.9, wet: .35, bears: .9, eases: .45, still: .5, stuck: 2, back: .985, away: -.5, land: 60, step: 3, high: 6 };
export const KINDS = {
  shade: FOES.shade, brute: FOES.brute, archer: FOES.archer, trainer: FOES.trainer, king: FOES.king,
  serpent: FOES.serpent,
  talos: { great: true, name: 'Talos, the Bronze Warden', hp: 2600, size: 1.2, kleos: 3000, speed: 3.1, sight: 30 },
};
// The giant's blows: when they land, where (his own left is +x, his front +z), how wide, how hard.
// Measured on the model in talos.js (16 Dec 2026): the stomping foot comes down at (-1, 0), the kicking foot reaches (1, 3.4) at chest height,
// both fists strike the ground at (±.94, 6), and the sweeping fist passes 5.5-6.2 m out, from +.78 to -.74 rad, with the arm too high to touch anyone closer than about 3.8 m.
// The stomp comes with the foot the hero stands nearer to, settled as it begins and kept in f.side: 1 (or nothing) is his right foot, as measured, -1 the same mirrored, his left foot at (1, 0). Else his left side was a safe place to win from.
export const GIANT = {
  stomp: { time: 2.2, at: 1.15, x: -1, z: .25, r: 2.6, damage: 36, ring: 9 },
  kick:  { time: 1.9, at: .95, x: 1, z: 3.3, r: 2, damage: 30 },
  slam:  { time: 3.0, at: 1.5, x: 0, z: 6, r: 3.3, damage: 50, ring: 11 },
  sweep: { time: 2.6, from: 1.15, to: 1.55, near: 3.8, far: 6.8, half: .78, damage: 34 },
};
// Dead he is as solid as he was, once the page has said how he lies (f.lies: he fell forward, or stays on his knees): round shapes along his limbs as talos.js lays them, [metres to each side, ahead, radius, how high over the ground]; he may leap over an arm or a shin. Nobody says it for a bot.
export const LYING = {
  flat: [[0, 3.2, 1.05, 1.8], [0, 4.4, 1.15, 2], [0, 5.6, 1.15, 2], [0, 7.1, .7, 1.4], [0, .9, .6, 1.2], [1, -1.1, .5, .7], [1, -.3, .5, 1], [1, .6, .5, 1], [.95, 1.4, .55, 1.2], [.75, 2.3, .65, 1.4],
    [1.3, 5.8, .65, 1.5], [2.2, 6.1, .6, 1.3], [3.1, 6.4, .55, 1], [3.3, 7.3, .5, 1], [3.1, 8.2, .55, 1.1]],
  knees: [[0, 1.2, .95, 3.9], [0, .3, .6, 1], [1, -1.2, .45, .7], [1, -.4, .5, 1], [1, .5, .5, 1], [.9, 1.2, .6, 3], [2, 2.6, .55, 1.9]],
};
export const BLADE = 1.6;   // a part of the serpent whose middle is higher than this over his feet is out of his sword's reach
export const STRAIN = 420;   // damage to the heel that brings him to his knees
export const STATS = { might: ['Might', 'Every blow hits 7% harder'], vigour: ['Vigour', '12 more health'], breath: ['Breath', '9 more stamina'], favour: ['Favour', 'Your blows earn 20% more favour for the bolt'] };

export const MOST = 5;   // a sixth mark takes the place of the oldest
// A list from a save or an address, made safe: plain numbers inside the map, the newest five. Anything else is left out rather than refusing the journey.
export const cleanMarks = list => (Array.isArray(list) ? list : []).filter(m => m && Number.isFinite(m.x) && Number.isFinite(m.z) && Math.abs(m.x) <= 450 && Math.abs(m.z) <= 450).slice(-MOST).map(m => ({ x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10 }));

// Unnumbered journeys are version 1. Version 2 adds village tasks and talks, version 3 adds sprung (spent traps).
export const SAVE = 3;
const BEATS = ['opening', 'words', 'closed'], BEATS_TWO = ['boy', 'night', 'sail', 'beach', 'fire', 'dark', 'stands', 'lies', 'shore', 'asked', 'gone'];   // the second chapter's: docs/briefs/chapter-two.md
const NIGHT = { fire: 20, heel: 23.5, from: 17.5, till: 4.4, light: 5.75, falls: .6, dawns: 1 };   // chapter two's nights: the hour that stands still after the talk at the fire, and at the open vein; only between from and till is it dark enough to hold; first light; hours a second at which the sky runs there
const cleanStory = list => Array.isArray(list) ? [...new Set(list.filter(id => BEATS.includes(id) || BEATS_TWO.includes(id)))].filter((id, i, all) => id !== 'lies' || !all.includes('stands')) : [];
const gods = Object.keys(GODS), watcher = Object.fromEntries(gods.map(g => [GODS[g].deed, g]));
const quieter = { speed: QUIET.speed, hear: POWERS.hermes.hear, loud: POWERS.hermes.loud };
const mortal = f => f.kind === 'shade' || f.kind === 'brute' || f.kind === 'archer';
const plain = o => !!o && typeof o === 'object' && (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
const validStep = n => Number.isInteger(n) && n >= 0 && n <= 3;
function cleanGods(o) {
  const saved = plain(o.gods) ? o.gods : {};
  o.gods = {};
  for (const god of gods) {
    const n = Object.hasOwn(saved, god) && validStep(saved[god]) ? saved[god] : 0;
    o.gods[god] = n === 3 && god !== o.kin ? 2 : n;
  }
  if (!gods.includes(o.kin) || o.gods[o.kin] !== 3) o.kin = null;
}
const HERE = ['x', 'y', 'z', 'face', 'hp', 'flasks'], onMap = p => [p.x, p.z].every(n => Number.isFinite(n) && Math.abs(n) <= HALF) && (p.y === undefined || Number.isFinite(p.y) && Math.abs(p.y) <= HALF);   // a place in a save that no island has (a damaged file) would hang the camera
export function cleanSave(data) {
  if (!data || ![1, 2, SAVE].includes(data.v ?? 1)) return null;
  const o = { ...data };
  if (![o.level, o.kleos, o.hour, ...Object.keys(STATS).map(k => o.stats?.[k])].every(Number.isFinite)) return null;
  if (!['lit', 'found', 'gifts', 'slain'].every(k => Array.isArray(o[k]))) return null;
  if (!Number.isSafeInteger(o.level) || o.level < 1 || !Number.isFinite(price(o.level))) return null;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const stats = Object.keys(STATS).map(k => o.stats[k]);
  if (!count(o.kleos) || !stats.every(count) || stats.reduce((a, b) => a + b, 0) >= o.level) return null;
  o.gifts = [...new Set(o.gifts.filter(id => id === 'f4' || id === 'f5' || GIFTS.some(g => g.id === id)))];
  // null is the start of a journey before the first rest.
  if (o.altar != null && !ALTARS.some(a => a.id === o.altar)) o.altar = ALTARS[0].id;
  const l = o.lost;
  if (l != null && (!onMap(l) || !count(l.kleos))) o.lost = null;
  const p = o.here; delete o.here; if (plain(p) && HERE.every(k => Number.isFinite(p[k])) && onMap(p)) {   // where he stood when he left (createWorld, back)
    o.here = Object.fromEntries(HERE.map(k => [k, p[k]])); const d = p.dry; if (Number.isFinite(p.favour)) o.here.favour = p.favour; if (plain(d) && Number.isFinite(d.y) && onMap(d)) o.here.dry = { x: d.x, y: d.y, z: d.z };
    if (ALTARS.some(a => a.id === p.came)) o.here.came = p.came; if (Number.isFinite(p.surge) && p.surge > 0 && p.surge <= GROWN.surge) o.here.surge = p.surge; if (Number.isFinite(p.unhurt) && p.unhurt >= 0 && p.unhurt < GROWN.after) o.here.unhurt = p.unhurt;
  }
  if (o.v !== SAVE || !Array.isArray(o.sprung)) o.sprung = [];
  delete o.v; delete o.turn; o.story = cleanStory(o.story); o.marks = cleanMarks(o.marks);   // turn: the number saves.js gives each save
  if (o.learned && !Array.isArray(o.learned)) o.learned = [];
  if (o.deeds && (typeof o.deeds !== 'object' || Array.isArray(o.deeds))) delete o.deeds;
  cleanGods(o);
  const n = o.felled, post = place('watch'); delete o.felled;   // the giant on his knee: where he kneels and how far the nail is out (createWorld, yields)
  if (plain(n) && o.slain.includes('talos') && (n.lies === 'knelt' || n.lies === 'bowed' && n.nail === 1) && ['x', 'z', 'face', 'nail'].every(k => Number.isFinite(n[k])) && Math.hypot(n.x - post.x, n.z - post.z) < 52.5 && n.nail >= 0 && n.nail <= 1 && !o.story.includes('stands')) o.felled = { x: n.x, z: n.z, face: n.face, lies: n.lies, nail: n.nail };
  if (o.felled && o.story.includes('words')) Object.assign(o.felled, { nail: 1, lies: 'bowed' });   // an older page has told his words meanwhile
  if ('beaten' in o && !count(o.beaten)) delete o.beaten;
  if ('stone' in o && !(o.stone === 'tried' || (o.stone === 'over' || o.stone === 'lamp') && o.slain.includes('talos'))) delete o.stone;   // the great stone (heave.js)
  if ('ended' in o) { const down = plain(o.ended) ? Object.entries(o.ended).filter(([n, how]) => (how === 'dead' || how === 'bare') && CAMPS.some(c => c.foes.some((kind, i) => n === c.id + ' ' + i))) : []; if (down.length) o.ended = Object.fromEntries(down); else delete o.ended; }   // whom he finished (createWorld, tries)
  cleanCrew(o, n => CAMPS.some(c => c.foes.some((kind, i) => n === c.id + ' ' + i))); cleanVein(o);   // the twenty-nine (crew.js), and the giant's open vein (vein.js)
  const walk = cleanWalk(o.walk); delete o.walk; if (walk) o.walk = walk;   // where the giant was on his rounds (rounds.js)
  return cleanQuests(o);
}
export const price = level => Math.round(70 * Math.pow(1.17, level - 1) + 45 * level);

// Who waits where, and how hard the camp is (tier 0 to 3: which blows its foes know, see fight.js). Shades sleep in the ground until somebody comes near.
// at: a place for each foe, [dx, dz, face] from the middle, or null for the usual ring; with a face he stands guard there awake. later: that one stays back until the first bronze-shield has fallen, or for RING.heldTime.
// duel: the bronze-shield fights alone, the shades wake only when he falls; this camp never gets harder. A fourth number 'hold': he never gives ground (the archer on the ledge).
// The archers stand in the bay (inland: seaward the ground falls away), the wood, the Broken Wall and on the ledge, where a shade stood in round 1.
export const CAMPS = [
  { id: 'road', x: -66, z: 232, tier: 0, foes: ['shade', 'shade'] }, { id: 'wreck', x: -246, z: 226, tier: 0, foes: ['shade', 'shade', 'shade'] },
  { id: 'bay', x: -128, z: -30, tier: 1, foes: ['shade', 'shade', 'archer'], at: [null, null, [6, 4]] },
  { id: 'grove', x: 12, z: 2, tier: 1, foes: ['shade', 'shade', 'shade'] }, { id: 'theatre', x: 62, z: 112, tier: 1, duel: true, foes: ['brute', 'shade', 'shade', 'shade'], at: [[0, 0], [-.4, -10.8], [8.9, -6.4], [10.1, 3.8]] },
  { id: 'wood', x: 206, z: 168, tier: 2, foes: ['shade', 'shade', 'shade', 'archer'], at: [null, null, null, [7.4, 3.1]] }, { id: 'camp', x: 182, z: 22, tier: 2, later: 3, foes: ['brute', 'shade', 'archer', 'brute'] },
  { id: 'climb', x: 33, z: -281, near: 1.3, tier: 2, foes: ['shade', 'shade'] },
  { id: 'ledge', x: 47, z: -130, near: 2, tier: 2, foes: ['brute', 'archer'], at: [[-4, 4, 0], [3, 3, 0, 'hold']] }, { id: 'temple', x: 73.2, z: -199.9, near: 2, tier: 3, foes: ['brute', 'brute'] },
];
const HARDER = [[3, 1], [4, 2]];   // with so many altars lit, no camp (but the duel) is below this tier
// Things worth finding. Each one changes how the hero plays.
export const GIFTS = [
  { id: 'bolt', kind: 'bolt', name: 'Bolt of Zeus', text: 'Press F to call lightning on your enemy. Your own blows earn the favour it costs.' },
  { id: 'sandals', kind: 'sandals', name: 'Sandals of Hermes', text: 'Jump once more in the air.' },
  { id: 'f1', kind: 'flask', name: 'Drop of Ambrosia', text: 'One more drink from your flask.' }, { id: 'f2', kind: 'flask', name: 'Drop of Ambrosia', text: 'One more drink from your flask.' }, { id: 'f3', kind: 'flask', name: 'Drop of Ambrosia', text: 'One more drink from your flask.' },
];
export const GIFT_PLACES = { bolt: [74, -190], sandals: [76.4, 96.8], f1: [-272, 246], f2: [226, 186], f3: [196, 30] };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, angle = a => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.abs(angle(a - b));
const turn = (from, to, most) => from + clamp(angle(to - from), -most, most);
const great = f => !!KINDS[f.kind].great;   // it has parts (the giant, the serpent): no small foe, no turns, kept where it fell
const roams = f => f.kind === 'talos' && !!f.round;   // the giant on his rounds (rounds.js): then he is nobody's foe
const DEEDS = { blocked: 0, slipped: 0, jumped: 0, turned: 0, finished: 0 };   // what the gods will want to know later: blows blocked, flashes rolled or stepped past, sweeps and rings jumped, blows turned, foes finished
// The clips the first page knew. hero.starts counts only these, so a page that has not learned the new ones never asks its model for a clip it lacks. hero.plays counts every clip.
const OLD_CLIPS = new Set(['idle', 'move', 'attack1', 'attack2', 'attack3', 'heavy', 'hurt', 'death', 'roll', 'backstep', 'jump', 'fall', 'land', 'drink', 'rest', 'interact', 'call']);

// camps: other camps than the island's, for tests. talos: false leaves the giant out. trainer: the training man by the Lookout (on the island's camps only, unless asked).
// kneels: false leaves out the giant who stays on his knee, for a look that cannot draw him.
// paths: false and every foe walks straight at where he wants to go, as before foes found ways (18 December; the address ?paths=0); timer: a clock for tests to measure what finding ways costs.
export function createWorld(land, { seed = 1, saved = null, camps = CAMPS, talos = true, trainer = camps === CAMPS, paths = true, timer = null, stays = false, dawn = false, body = false, rounds = false, crew: ship = false, kneels = true } = {}) {
  let s = seed >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const start = { x: -138, z: 322 }, own = { level: 1, kleos: 0, stats: { might: 0, vigour: 0, breath: 0, favour: 0 }, altar: null, lit: [], found: [], gifts: [], slain: [], lost: null, hour: dawn ? 7.3 : 16.4, learned: [], ...(saved ? JSON.parse(JSON.stringify(saved)) : {}) }; own.story = cleanStory(own.story); own.deeds = { ...DEEDS, ...own.deeds }; if (!Array.isArray(own.learned)) own.learned = [];
  if (!('beaten' in own) && !own.found.includes('watch') && !own.slain.includes('talos')) own.beaten = 0;   // how often he fell to the giant, who tells him: nobody knows it of a journey from before the count that has seen the Watch
  cleanGods(own);
  const hero = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, face: 0, clip: 'idle', t: 0, starts: 0, hp: 1, stamina: 1, favour: 0, flasks: 3, safe: 0, combo: 0, comboLeft: 0, want: null, wantLeft: 0, lock: null, air: false, leaps: 0, tired: 0, speed: 0, top: 0, drank: false, plays: 0,
    // the shield: up now, seconds since the press, since it was last up, left of a tap, until it may rise again; whether that press may turn a blow; how fast a blocked blow lets him slide out
    guard: false, guardAge: 9, guardDown: 9, guardLeft: 0, noGuard: 0, turnReady: false, forgiven: false, slide: 45,
    // answerLeft: seconds in which a strike is the answer. charge: 0 to 1. full: this heavy is a full one. late: the next stroke waits (clank). safeBy: why nothing hurts him. airTime and over: for the falling blow.
    answerLeft: 0, charge: 0, full: false, late: 0, safeBy: 'arrive', airTime: 0, over: false, finish: null,
    // which press began this blow, and which is still held down: the rules count presses, so letting go for one tick is heard
    presses: 0, held: { attack: 0, heavy: 0 }, from: 'attack', fromPress: 0, wantPress: 0 };
  // clock: ticks outside hit-stop. habits: his last three answers. only: foes use this blow alone (tests). harmless: wounds take no health (tests).
  // trainer: the training man (a foe) or null. drill: the lesson he gives, { on, blow, done, of, step: 'on' or 'done', left }, or null. Neither is saved.
  const w = { hero, own, powers: { lost: {}, turned: -1 }, tomb: null, foes: [], gifts: [], rings: [], bolts: [], arrows: [], shot: 0, trainer: null, drill: null, habits: [], only: null, harmless: false, freeze: 0, tick: 0, clock: 0, kills: 0, danger: 0, down: 0, resting: null, near: null, dry: { x: start.x, z: start.z } };
  const max = { get hp() { return 100 + 12 * own.stats.vigour; }, get stamina() { return 100 + 9 * own.stats.breath; }, get flasks() { return 3 + own.gifts.filter(g => g[0] === 'f').length; }, favour: 100 }; w.max = max;
  const has = id => own.gifts.includes(id), hurtBy = () => 1 + .07 * own.stats.might;
  let events = [], nextId = 1; const say = (type, more) => events.push({ type, ...more });
  if (land.tomb && !Array.isArray(own.sprung)) own.sprung = [];
  const traps = land.tomb ? createTraps(w, land, say, wound, wakeKing, crush) : null;
  const ground = traps ? traps.ground : (x, z, y) => land.ground(x, z, y);
  // The people of the village, what they say and what they ask (quests.js): w.village, w.people, w.talk, w.quests, w.items. Saved in own.quests and own.talked.
  const quests = createQuests({ w, own, hero, land, say, camps: CAMPS, two: () => tries.crew });
  const go = (clip, at = 0) => { hero.clip = clip; hero.t = at; hero.plays++; if (OLD_CLIPS.has(clip)) hero.starts++; };

  /* ---------- who lives here ---------- */
  const tierOf = c => c.duel ? c.tier : HARDER.reduce((tier, [lit, least]) => own.lit.length >= lit ? Math.max(tier, least) : tier, c.tier ?? 1);
  // A small foe. most: his full health. steady: seconds since he last lost balance. turn, blow, book: his turn, the blow he is carrying, the contacts he has booked. calm: he can be surprised. post: the way he looks while he stands guard.
  // wait, queue, free, hold: how long before he asks for a turn, since when he waits, until when he rests, how long he staggers. The rest is what he has noticed about the hero (minds.js).
  const recruit = (kind, o, tier, more) => ({ id: nextId++, kind, camp: 'lab', tier, home: { x: o.x, z: o.z }, x: o.x, z: o.z, y: ground(o.x, o.z), face: 0, hp: healthOf(kind, tier), most: healthOf(kind, tier), balance: FOES[kind].balance, steady: 9, mode: 'idle', t: 0, vx: 0, vz: 0, flash: 0, speed: 0, aware: false, calm: true,
    guard: false, bare: false, duel: false, later: false, heldFor: 0, blow: null, turn: null, book: [], last: ['', ''], wait: 0, queue: 0, free: 0, hold: 0, flee: 0, post: null, best: 99, since: 0, blind: 0, bored: 0, atHome: 0, openWait: 0, flinchWait: 0, slipWait: 0, wary: 0, snag: 0, lame: false, lastHit: -1e6, round: 0, trail: Array(15).fill(0), hug: 0, clanks: [], ...more });
  // For tests and the page's hooks: these foes stand before the hero, all after him, and nobody else is near.
  // A kind may come with a spot of its own, { kind, x, z }: he stands there (moved only out of a wall), facing the hero. For staging a way round something.
  function muster(kinds, tier = 1, { far = 8, clear = true } = {}) {
    // Only the tomb can recruit its guardian, always with the same id.
    kinds = kinds.filter(k => !['king', 'serpent'].includes(k?.kind ?? k));
    if (clear) {
      w.foes = w.foes.filter(f => great(f) || Math.hypot(f.x - hero.x, f.z - hero.z) > 70); w.paths?.keep(w.foes);
      if (w.trainer && !w.foes.includes(w.trainer)) { end(); w.trainer = null; }   // the bronze man goes with the others, and his lesson with him
    }
    const view = w.view ?? hero.face;
    return kinds.map((kind, i) => {
      if (kind && typeof kind === 'object') { const o = { x: kind.x, z: kind.z }, y = land.ground(o.x, o.z, 1e9, .62, -Infinity); land.push(o, FOES[kind.kind].size, y);   // at his own spot (a test): on the highest floor there that is not a roof
        const f = recruit(kind.kind, o, tier, { face: Math.atan2(hero.x - o.x, hero.z - o.z), mode: 'wait', aware: true, calm: false, wait: .2 + random() * .5 }); f.y = land.ground(o.x, o.z, 1e9, .62, -Infinity); w.foes.push(f); return f; }
      const a = view + (i - (kinds.length - 1) / 2) * .5, o = { x: hero.x + Math.sin(a) * far, z: hero.z + Math.cos(a) * far }; land.push(o, 1); const f = recruit(kind, o, tier, { face: a + Math.PI, mode: 'wait', aware: true, calm: false, wait: .2 + random() * .5 }); w.foes.push(f); return f; });
  }
  function wakeKing() {
    const f = w.foes.find(f => f.kind === 'king');
    if (!f || f.mode !== 'asleep') return;
    minds.rise(f, 0);
    say('rise', { id: f.id, kind: f.kind, x: f.x, y: f.y, z: f.z });
  }
  // The king's bar comes when he stands, and goes two seconds after the hero is out of the hill and out of his reach.
  function kingsBar() {
    const t = w.tomb, f = w.foes.find(f => f.kind === 'king'), up = !!f && !['asleep', 'rise', 'lie', 'dead'].includes(f.mode), lid = land.lid(hero.x, hero.z);
    t.gone = Number.isFinite(lid) && hero.y < lid || f && Math.abs(hero.y - f.y) < 2.4 && Math.hypot(hero.x - f.x, hero.z - f.z) < 8 ? 0 : Math.min(9, (t.gone ?? 9) + STEP);
    t.bar = up && t.gone < 2;
  }
  function setTomb(parts = {}) {
    if (!traps) return;
    traps.set(parts);
    const { king, cup } = parts;
    if (['asleep', 'awake', 'slain'].includes(king)) {
      const old = w.foes.find(f => f.kind === 'king'), k = FOES.king, awake = king === 'awake';
      w.tomb.bar = awake; w.tomb.shield = null;
      if (king === 'slain') {
        if (!own.slain.includes('king')) own.slain.push('king');
        if (old) { w.foes = w.foes.filter(f => f !== old); w.paths.keep(w.foes); if (hero.lock === old.id) hero.lock = null; }
      } else {
        own.slain = own.slain.filter(id => id !== 'king');
        const keep = nextId, p = awake ? k.home : k.bed, f = recruit('king', k.home, k.tier, {
          id: -2, camp: null, x: p.x, z: p.z, y: ground(p.x, p.z, TOMB.F + 1), mode: awake ? 'wait' : 'asleep',
          aware: awake, calm: !awake, face: awake ? Math.atan2(hero.x - p.x, hero.z - p.z) : k.bed.face, wait: awake ? .2 + random() * .5 : 0 });
        nextId = keep;
        if (old) Object.assign(old, f); else w.foes.push(f);
      }
    }
    if (cup === 'taken' || cup === 'here') {
      const taken = cup === 'taken', { x, z } = TOMB.bench.cup;
      if (taken !== has('f5')) {
        if (taken) { own.gifts.push('f5'); hero.flasks++; }
        else { own.gifts = own.gifts.filter(id => id !== 'f5'); hero.flasks = Math.min(hero.flasks, max.flasks); }
      }
      w.gifts = w.gifts.filter(g => g.id !== 'f5');
      if (!taken) w.gifts.push({ id: 'f5', kind: 'flask', name: TOMB.names.cup, text: 'One more drink from your flask.', real: true, x, z, y: ground(x, z, TOMB.F + 1) });
    }
    return w.tomb;
  }
  function addGiant() { const p = place('watch'); w.foes.push({ id: nextId++, kind: 'talos', camp: 'watch', home: { x: p.x, z: p.z }, x: p.x + 30, z: p.z, y: ground(p.x + 30, p.z), face: 0, hp: KINDS.talos.hp, most: KINDS.talos.hp, mode: 'patrol', t: 0, vx: 0, vz: 0, flash: 0, speed: 0, aware: false, strain: 0, pause: 1, beat: 0 }); }
  // A journey that went past the giant before he stayed on his knee has no body of his; chapter two needs one. He lies by his post, the heel toward the altar before the Watch, where there is room for him and for whoever comes to him.
  function lays() {
    const p = place('watch'), a = ALTARS.find(a => a.id === 'a-watch') ?? start, face = Math.atan2(a.x - p.x, a.z - p.z) + Math.PI / 2, good = g => { const y = land.height(g.x, g.z); return [...solidsOf('bowed', 1), ...[OWN, ...SPOTS, [NAIL.x, NAIL.z], BESIDE].map(([x, z]) => [x, z, .5])].every(([x, z, r]) => { const q = beside(g, x, z); return !land.push({ ...q }, r, y) && Math.abs(land.height(q.x, q.z) - y) < .5; }); };
    for (let d = 0; d <= 30; d += 2) for (let k = 0; k < (d ? 8 : 1); k++) { const g = { x: p.x + Math.sin(k * Math.PI / 4) * d, z: p.z + Math.cos(k * Math.PI / 4) * d, face }; if (good(g)) return { ...g, lies: 'bowed', nail: 1 }; } return { x: p.x, z: p.z, face, lies: 'bowed', nail: 1 };
  }
  // He who has fallen stays on his knee, after a reload too. Like the training man he takes no number from the others.
  function addKneeling() { const { x, z, face, lies } = own.felled, p = place('watch'); w.foes.push({ id: -4, kind: 'talos', camp: 'watch', home: { x: p.x, z: p.z }, x, z, y: land.height(x, z), face, hp: 0, most: KINDS.talos.hp, mode: 'dead', t: 60, vx: 0, vz: 0, flash: 0, speed: 0, aware: false, strain: 0, pause: 1, beat: 0, kept: true, lies }); }
  // Rules a person plays by and a bot does not, unless asked (world.js, `trying`); off, everything is as ever. stays: whom he killed with the finishing blow stays down, and a torn shield stays torn, until he rests at an altar: when he
  // falls, and when he leaves the island and comes back (own.ended: camp and place in it, 'dead' or 'bare'). dawn: a new journey begins in the morning, and the clock runs slowly while the sun is low and fast through noon and night (PACE: [hour, how many times the usual pace]).
  // body: with the giant dead and heard out, small wounds close by themselves and falls hurt less (GROWN).
  // crew: chapter two. The twenty-nine go to their knees, and he can give them his blood (crew.js); and all that comes of it.
  // rounds: while nobody fights him the giant walks round the island (rounds.js). All of it hangs on f.round, which a small foe has too, but only as a number (minds.js): so ask roams().
  const tries = { stays, dawn, body, rounds, crew: ship }, names = new WeakMap(), ended = { get: n => own.ended?.[n], set(n, how) { (own.ended ??= {})[n] = how; }, clear() { delete own.ended; } };   // names: camp and place in it, for each foe of a camp
  const PACE = [[0, 3], [4, 3], [5.2, 1], [6.2, .65], [9, .65], [10.5, 1.6], [15, 1.6], [16.3, .65], [19, .65], [20.2, 3], [24, 3]];
  const pace = h => { let i = 1; while (i < PACE.length - 1 && PACE[i][0] < h) i++; const [a, u] = PACE[i - 1], [b, v] = PACE[i]; return u + (v - u) * (h - a) / (b - a); };
  // What stays finished now: everyone by name (camp and place in it), torn (only his shield is gone), and his post, where the page lays what he left when it no longer knows where it fell.
  const posts = new Map(), remains = () => { if (!tries.stays) return []; const all = { ...own.ended }; for (const f of w.foes) if (names.has(f) && f.bare && f.camp !== 'heel' && f.mode !== 'dead' && !f.freed) all[names.get(f)] = 'bare'; return Object.entries(all).map(([name, how]) => ({ name, torn: how === 'bare', ...posts.get(name) })); };
  function wakeLand(fell = false) {   // after resting or falling, the land fills again; the giant stays dead
    if (fell && tries.stays) { for (const f of w.foes) if (names.has(f) && f.bare && f.camp !== 'heel' && f.mode !== 'dead' && !f.freed) ended.set(names.get(f), 'bare'); } else ended.clear();
    w.powers.lost = {}; w.powers.turned = -1;
    const risen = w.foes.find(f => f.risen), walker = w.foes.find(f => roams(f) && f !== risen);   // on his rounds he goes on where he is; whoever comes to the altar before his Watch by smoke, or wakes there, finds him at home all the same (rounds.js: set down near the Watch)
    w.foes = w.foes.filter(f => great(f) && f.mode === 'dead' && f.kept); w.paths?.keep(w.foes); w.rings = []; w.bolts = []; w.arrows = []; hero.lock = null;
    for (const c of camps) c.foes.forEach((kind, i, all) => {
      if (kind === 'king') return;
      const a = i / all.length * 6.283 + c.x, r = all.length > 1 ? c.near || 2.6 + (i % 3) * 1.5 : 0, set = c.at?.[i], o = set ? { x: c.x + set[0], z: c.z + set[1] } : { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }, face = random() * 6.28; land.push(o, 1);
      const n = c.id + ' ' + i, was = ended.get(n), first = ended.get(c.id + ' 0') !== 'dead' && !crew.empty(c.id + ' 0') && !(c.duel && own.halios); posts.set(n, { kind, x: o.x, z: o.z }); if (was === 'dead' || crew.empty(n) || vein.night()) return;   // first: he whom the one held back waits for still stands
      w.foes.push(recruit(kind, o, tierOf(c), { camp: c.id, face: set?.[2] ?? face, post: set?.[2] ?? null, mode: kind === 'shade' && set?.[2] === undefined ? 'asleep' : 'idle', t: random() * 4, duel: !!c.duel && first, later: c.later === i && first, ...(set?.[3] === 'hold' ? { hold: true } : {}), ...(was === 'bare' ? { bare: true } : {}) })); names.set(w.foes.at(-1), n); crew.settles(w.foes.at(-1));
    });
    if (w.drill) end(); if (tries.crew && talos && kneels && !own.felled && own.slain.includes('talos') && own.story.includes('words') && own.story.includes('closed') && !own.story.includes('stands')) own.felled = lays();
    if (talos && !own.slain.includes('talos')) addGiant(); else if (talos && kneels && own.felled && !w.foes.some(f => f.kind === 'talos')) addKneeling();
    if (walker) w.foes[w.foes.length - 1] = walker;   // in the place of the new one, who has used up his number: everybody else is as without him
    // The training man comes last and takes no number from the others, so every other foe keeps its id and the journeys play as before.
    w.trainer = null; if (trainer) { const keep = nextId, o = { x: LESSON.x, z: LESSON.z }; w.trainer = recruit('trainer', o, LESSON.tier, { id: -1, camp: 'lookout', face: LESSON.face, post: LESSON.face, calm: false }); nextId = keep; w.foes.push(w.trainer); }
    w.gifts = GIFTS.filter(g => !has(g.id)).map(g => { const [x, z] = GIFT_PLACES[g.id]; return { ...g, x, z, y: ground(x, z, g.id === 'bolt' ? 999 : g.id === 'sandals' ? 999 : undefined) }; });
    if (traps) setTomb({ stones: own.sprung.includes('stones') ? 'sprung' : 'waiting', slab: 'flat', king: own.slain.includes('king') ? 'slain' : 'asleep', cup: has('f5') ? 'taken' : 'here' });
    if (land.lair) { if (!own.slain.includes('serpent')) w.foes.push(beasts.create()); else drop(); }   // last, with a number of its own and no chance used: everybody else is as without it
    if (tries.crew) { if (talos) rise.stays(risen); vein.gather(); shore.wakes(); }
  }
  // What the serpent guarded: on the flat stone at its lair, once it is dead.
  function drop() { w.gifts = w.gifts.filter(g => g.id !== 'f4'); if (land.lair && !has('f4')) { const { x, y, z } = land.lair.stone; w.gifts.push({ id: 'f4', kind: 'flask', name: SERPENT.names.gift, text: 'One more drink from your flask.', real: true, x, y, z }); } }
  // For tests, the lab and the practice: 'asleep', 'rise' (it wakes now), 'awake', 'slain', or null (none). at: { x, z, face }, where it lies straight, for a land without a lair.
  function setBeast(state, at = null) {
    w.foes = w.foes.filter(f => f.kind !== 'serpent'); if (hero.lock === -3) hero.lock = null; own.slain = own.slain.filter(id => id !== 'serpent'); w.gifts = w.gifts.filter(g => g.id !== 'f4');
    if (state === 'slain') { own.slain.push('serpent'); drop(); return null; } if (!state || !land.lair && !at) return null; const f = beasts.create(at); w.foes.push(f);
    if (state === 'rise') beasts.wake(f); else if (state === 'awake' && !at) { beasts.wake(f); f.t = 9; } return f;
  }
  // A count can earn several steps before the next rest. Only the third closes another altar.
  const closed = (god, step) => step === 3 && own.kin !== null && own.kin !== god;
  function nextGift(god) {
    const { altar, deed } = GODS[god], count = own.deeds[deed], step = own.gods[god] + 1;
    const need = POWERS.need[deed][step - 1] ?? null, capped = closed(god, step);
    return { god, altar, deed, count, step, need, ready: need !== null && count >= need && !capped, capped };
  }
  const offer = () => gods.map(nextGift);
  let pending = null, stepping = false;   // takes and tests happen between steps, before the next list of events
  function take(god) {
    if (!gods.includes(god) || w.resting !== GODS[god].altar) return false;
    const { ready, step } = nextGift(god);
    if (!ready) return false;
    own.gods[god] = step;
    if (step === 3) own.kin = god;
    (pending ??= []).push({ type: 'god-gift', god, step, kin: own.kin });
    return true;
  }
  // Test hooks: check the entire change before applying any of it.
  function setPowers(parts) {
    if (!plain(parts) || !Object.keys(parts).every(g => gods.includes(g) && validStep(parts[g]))) return false;
    const kin = gods.filter(g => (parts[g] ?? own.gods[g]) === 3);
    if (kin.length > 1) return false;
    Object.assign(own.gods, parts); own.kin = kin[0] ?? null;
    return true;
  }
  function setDeeds(parts) {
    if (!plain(parts) || !Object.keys(parts).every(d => Object.hasOwn(DEEDS, d) && Number.isSafeInteger(parts[d]) && parts[d] >= 0)) return false;
    Object.assign(own.deeds, parts);
    return true;
  }
  // Stage the body only. No blow, reward, event or roll of the dice.
  function setGiant(state) {
    if (!talos || state !== 'slain') return null;
    giant.home(); let f = w.foes.find(o => o.kind === 'talos');
    if (!f) { addGiant(); f = w.foes[w.foes.length - 1]; } // a loaded journey in which he was slain
    if (!own.slain.includes('talos')) own.slain.push('talos'); delete own.felled; for (const k of ['lies', 'firm', 'shed', 'risen', 'round']) delete f[k];
    Object.assign(f, { mode: 'dead', hp: 0, t: 0, speed: 0, kept: true });
    if (hero.lock === f.id) hero.lock = null;
    return f;
  }
  function practiceBeast() { if (!land.lair) return; const a = -Math.PI / 4, d = FOES.serpent.practice.far; arrive(land.lair.x + Math.sin(a) * d, land.lair.z + Math.cos(a) * d, a + Math.PI); setBeast('rise'); }
  function arrive(x, z, face = Math.PI, floor) { Object.assign(hero, { x, z, y: ground(x, z, floor), vx: 0, vz: 0, vy: 0, face, hp: max.hp, stamina: max.stamina, flasks: max.flasks, safe: 1, safeBy: 'arrive', lock: null, air: false, want: null, tired: 0, guardLeft: 0, noGuard: 0, answerLeft: 0, finish: null, leaps: 0 }); delete hero.ask; delete hero.peak; delete hero.pull; delete hero.give; delete hero.vein; delete hero.surge; heave?.settles(); adrift = pinned = null; hero.top = hero.y; go('idle'); }
  function practiceKing() {
    if (!traps) return;
    const p = FOES.king.practice;
    arrive(p.x, p.z, p.face, TOMB.F + 1);
    setTomb({ stones: 'sprung', king: 'awake' });
  }
  // Who left the page in peace goes on where he stood, with the health, the drops and the favour he had; everybody else at his altar, as after a fall. In peace: on his feet, nobody after him, no foe's home so near that it would notice him (the land
  // fills again while he is away), and the sky or a roof above him, not the hill.
  const wild = (x, z) => { const near = (p, d) => Math.hypot(p.x - x, p.z - z) < d; return camps.some(c => near(c, 32) && !c.foes.every((kind, i) => tries.stays && own.ended?.[c.id + ' ' + i] === 'dead' || crew.harmless(c, i))) || talos && !own.slain.includes('talos') && near(place('watch'), 70) || !!land.lair && !own.slain.includes('serpent') && near(land.lair, 35); };
  const calm = p => !wild(p.x, p.z) && p.y > land.height(p.x, p.z) - 1.5 && !(p.y < land.lid(p.x, p.z) && land.lid(p.x, p.z) < Infinity), here = () => {
    if (w.danger > 0 || w.resting || hero.hp <= 0 || hero.air || hero.finish || !calm(hero)) return null; const d = adrift?.from ?? w.dry, at = heave?.place() ?? hero;   // he may leave in the shallows at a cliff's foot, and the sea gives him back to where he came from (ashore)
    return { ...Object.fromEntries(HERE.map(k => [k, at[k]])), favour: hero.favour, dry: { x: d.x, y: d.y ?? land.height(d.x, d.z), z: d.z }, ...(tries.stays && came ? { came } : {}), ...(hero.surge > 0 ? { surge: hero.surge } : {}), ...(tries.body && unhurt < GROWN.after ? { unhurt } : {}) };
  };
  function back(p) {
    if (!p || !calm(p)) return false; const o = { x: p.x, z: p.z }, y = ground(p.x, p.z, p.y + .3); land.push(o, .38, y); if (Math.abs(y - p.y) > .6 || Math.hypot(o.x - p.x, o.z - p.z) > .3) return false;   // something else stands there by now
    arrive(p.x, p.z, p.face, p.y + .3); hero.hp = clamp(p.hp, 1, max.hp); hero.flasks = clamp(Math.floor(p.flasks), 0, max.flasks); hero.favour = clamp(p.favour ?? 0, 0, max.favour); if (p.dry) Object.assign(w.dry, p.dry);
    const a = tries.stays && ALTARS.find(a => a.id === p.came); if (a && Math.hypot(hero.x - a.x, hero.z - a.z) < NEARBY) came = a.id; if (tries.body) { if (p.surge && hero.hp < max.hp) hero.surge = p.surge; unhurt = p.unhurt ?? unhurt; } return true;   // whom he had finished stays down at a rest there, and his wounds go on closing
  }
  // came: the altar he came to himself at, after a fall, by smoke or opening the page again. Until he has been NEARBY metres from it a rest there wakes nobody he finished: the press everybody makes there would undo it.
  const NEARBY = 15; let came = null;
  function home() { const a = ALTARS.find(a => a.id === own.altar); if (a) arrive(a.x + 1.2, a.z + 2.2, Math.atan2(-1.2, -2.2)); else arrive(start.x, start.z); came = (a ?? ALTARS.find(a => Math.hypot(start.x - a.x, start.z - a.z) < NEARBY))?.id ?? null; }   // before his first rest he wakes where he began, a few steps from the altar at the Lookout
  const onKnees = () => { if (tries.stays) go('wakes'); };   // so he comes to himself there, after a fall and out of the smoke
  // What a rest at this altar would undo now: 'dead' (men he finished would rise), 'bare' (only torn shields would be whole), or ''.
  const wakes = id => { const all = id === came ? [] : remains(); return all.some(m => !m.torn) ? 'dead' : all.length ? 'bare' : ''; };

  /* ---------- the hero ---------- */
  const spared = f => f.freed || f.mode === 'calm' || f.mode === 'refuses' || vein.safe(f);   // let go, or in truce (crew.js), or looking on at the heel (vein.js): nobody's foe
  const alive = () => w.foes.filter(f => f.mode !== 'dead' && f.mode !== 'asleep' && (f !== w.trainer || w.drill) && !spared(f)), far = f => Math.hypot(f.x - hero.x, f.z - hero.z), target = () => w.foes.find(f => f.id === hero.lock && f.mode !== 'dead');
  const spend = n => { hero.stamina = Math.max(0, hero.stamina - n); hero.tired = .55; };
  const size = f => f.kind === 'talos' ? 2.2 : KINDS[f.kind].size;
  // The giant's parts a sword can reach, in world coordinates: the right foot with the nail in its heel, the left foot, and the head while he kneels.
  // They follow his model (talos.js): the feet stride as he walks (in time with f.beat; turning on the spot he sets one after the other under him), and the stomping foot
  // rises 2.1 m and comes a metre forward before it falls. The heel goes with it, out of reach while it is up.
  function parts(f) {
    const c = Math.cos(f.face), n = Math.sin(f.face), step = f.speed > .5 && (f.mode === 'hunt' || f.mode === 'patrol') ? Math.cos(f.beat / 2.4 * 6.283) * 1.86 : 0, out = (x, z) => ({ x: f.x + x * c + z * n, z: f.z - x * n + z * c });
    if (f.mode === 'kneel' && f.t > .7 && f.t < 3.8) return [{ ...out(.3, 4.4), r: 1.4, times: 2.6, part: 'head' }, { ...out(-1.7, -1.1), r: 1, times: 1.6, part: 'heel' }];
    const lift = f.mode === 'stomp' ? smooth((f.t - .14) / .71) * (1 - smooth((f.t - .89) / .26)) : 0, rise = 1.14 * lift;
    const left = f.side === -1;   // his left foot stomps: the nail stays down
    return [...(lift > .35 && !left ? [] : [{ ...out(-1.5, -.11 - step + (left ? 0 : rise)), r: .9, times: 2.2, part: 'heel' }]), { ...out(-.9, .3 - step + (left ? 0 : rise)), r: 1, times: .55, part: 'foot' }, { ...out(.9, .3 + step + (left ? rise : 0)), r: 1, times: .55, part: 'foot' }];
  }
  w.parts = parts;
  // The part of the serpent his sword goes for: its head when that is low enough and no further from his blade than `reach`, else the nearest part. d: to its edge.
  function blade(f, reach = 3.2) {
    let best = null; for (const p of beasts.parts(f)) { if (p.y - hero.y > BLADE) continue; const d = Math.hypot(p.x - hero.x, p.z - hero.z) - p.r; if (p.name === 'head' && d < reach) return { ...p, d }; if (!best || d < best.d) best = { ...p, d }; } return best;
  }
  // Where he looks when he faces it: the head, or the neck behind it when the head is right beside him.
  const facePoint = f => { if (f.kind !== 'serpent') return f; const h = beasts.middle(f); return Math.hypot(h.x - hero.x, h.z - hero.z) > .8 ? h : f; };
  function aim(reach) {
    const t = target(); if (t) { if (t.kind === 'talos') { const p = parts(t).map(p => ({ p, d: Math.hypot(p.x - hero.x, p.z - hero.z) - (p.part === 'foot' ? 0 : 1.2) })).sort((a, b) => a.d - b.d)[0].p; return Math.atan2(p.x - hero.x, p.z - hero.z); } if (t.kind === 'serpent') { const p = blade(t, reach), o = p && p.d < reach ? p : facePoint(t); return Math.atan2(o.x - hero.x, o.z - hero.z); } return Math.atan2(t.x - hero.x, t.z - hero.z); }
    if (own.felled?.nail < 1) { const f = fallen(), p = f && beside(f, -1.54, .05); if (p && Math.hypot(p.x - hero.x, p.z - hero.z) < 2.6) { const a = Math.atan2(p.x - hero.x, p.z - hero.z); if (gap(a, hero.face) < 1.7) return a; } }   // the nail draws his strokes: who hammers on after the last blow stays beside it
    const nail = tries.crew ? vein.draws() : null; if (nail !== null) return nail;
    const best = alive().filter(f => f.kind !== 'talos' && !(f.mode === 'kneel' && crew.one(f) && !meant(f))).map(f => { const p = f.kind === 'serpent' && blade(f, reach); return p ? { d: p.d, a: Math.atan2(p.x - hero.x, p.z - hero.z) } : { d: far(f) - size(f), a: Math.atan2(f.x - hero.x, f.z - hero.z) }; }).filter(o => o.d < reach && gap(o.a, hero.face) < 1.7).sort((a, b) => a.d - b.d)[0]; return best ? best.a : null;
  }
  // Which blow a press means. The shield decides first, then his speed, then the string of three. at: how far into its clip it begins (the heavy after a held stroke).
  function attack(input, heavy, at = 0) {
    const h = hero, up = h.guard || (h.clip === 'shove' || h.clip === 'answer') && wantsShield(input); if (takeNail() || finisher(up)) return;
    const name = heavy ? 'heavy' : h.answerLeft > 0 ? 'answer' : up ? 'shove' : h.clip === 'move' && input.sprint && Math.hypot(h.vx, h.vz) > LUNGE.from ? 'lunge' : STROKES[h.comboLeft > 0 ? h.combo : 0], stroke = STROKES.indexOf(name), move = MOVES[name];
    h.combo = stroke < 0 ? 0 : (stroke + 1) % 3; h.comboLeft = stroke < 0 && !heavy ? 0 : move.time + .3; begun(at);
    if (Math.hypot(input.x, input.z) > .2 && !up) h.face = Math.atan2(input.x, input.z); const a = aim(move.aim); if (a !== null) h.face = a;
    spend(move.cost); go(name, at); say('swing', { move: name });
  }
  // A new blow: remembers which press it came from, so that only this press, still held, leads on to the heavy or charges it.
  function begun(at) { const h = hero; if (!at) { h.from = h.want === 'heavy' ? 'heavy' : 'attack'; h.fromPress = h.wantPress; } h.want = null; h.full = false; h.charge = 0; h.late = 0; h.answerLeft = 0; h.guardLeft = 0; }
  const stillHeld = () => hero.fromPress > 0 && hero.held[hero.from] === hero.fromPress;
  const wantsShield = input => (!!input.guard || hero.guardLeft > 0) && hero.noGuard <= 0 && !hero.air;
  const ready = input => go(wantsShield(input) ? 'guard' : 'idle');   // the move is over: back to the shield if it is wanted, or to standing

  // The great stone: null in a land without it. awake: the giant is dead and has said what he had to say.
  const awake = () => own.slain.includes('talos') && (!own.felled || own.story.includes('words')), heave = land.stone ? createHeave({ w, land, own, hero, say, go, ready, begun, dodge, leap, shield: wantsShield, awake: () => awake() && !crew.red(), STEP }) : null;
  const reaches = id => own.lit.includes(id) || id === 'a-lookout' && !!land.stone && grown() && own.stone !== 'lamp';
  // His body has changed. unhurt: seconds since the last wound. w.mends: a wound is closing now, for the picture.
  const grown = () => tries.body && awake(), strong = () => grown() && !crew.red(); let unhurt = 99;   // strong: grown, and no giant on his feet who puts it to sleep (crew.js)
  function mends() {
    const h = hero, most = max.hp; unhurt += STEP; w.mends = false; if (h.hp <= 0 || w.resting || h.hp >= most) { delete h.surge; return; } if (h.surge > 0) { w.mends = true; h.hp = Math.min(most, h.hp + most / GROWN.surge * STEP); if ((h.surge -= STEP) <= 0) delete h.surge; return; }
    if (strong() && w.danger <= 0 && unhurt >= GROWN.after && (h.hp >= most * GROWN.from || crew.power('deep'))) { w.mends = true; h.hp = Math.min(most, h.hp + GROWN.heals * STEP); }
  }

  // The night at the heel ends undone: he has rested till morning. The land fills again.
  // After the giant has got up it ends as well, without her lamp's last goodnight.
  function morning() { const id = own.story.includes('stands') ? 'shore' : 'lies'; own.story.push(id); delete own.held; if (id === 'lies') vein.over(); wakeLand(true); (pending ??= []).push({ type: 'beat', id }); }
  // From the talk at the fire on the night stands still until it is decided (own.held: the hour it stands at): the sky runs to that hour and stops. w.sky: it runs to another one, once.
  // It stands still only while it is dark enough for the lamps on the sea. If it has got light before the talk was over, the next evening does.
  function holds() { const told = id => own.story.includes(id), h = own.hour; if (told('fire') && !told('dark') && !told('lies') && !told('gone') && (h >= NIGHT.from || h < NIGHT.till)) own.held = h >= NIGHT.from && h < NIGHT.fire ? NIGHT.fire : h; }
  function skyRuns() { const { to, rate } = w.sky ?? { to: own.held, rate: NIGHT.falls }, left = ((to - own.hour) % 24 + 24) % 24, on = Math.min(left, rate * STEP); if (w.sky && left - on < 1e-9) w.sky = null; return (own.hour + on) % 24; }

  /* ---------- finishing ---------- */
  const unaware = f => f.calm && !f.aware && f.mode === 'idle' && gap(Math.atan2(hero.x - f.x, hero.z - f.z), f.face) > FINISH.off;
  // A man of the ship on his knees could be let go, so a press must be meant for him: he is before Kestor, and nobody who stands within reach is locked on or straighter before him. Every other stroke passes him by.
  function meant(f) { const off = o => gap(Math.atan2(o.x - hero.x, o.z - hero.z), hero.face), of = o => far(o) - size(o) + 1.2 * off(o); if (hero.lock === f.id) return true; return off(f) < 1.05 && !alive().some(o => o !== f && o.mode !== 'kneel' && far(o) - size(o) < 2.6 && (o.id === hero.lock || off(o) < 1.05 && of(o) < of(f))); }
  // Any attack near a kneeling or unaware foe is the finisher instead, if there is room to stand: not off a ledge, not inside a wall.
  function finisher(up = false) {
    const h = hero; if (h.air) return false; if (finishBeast()) return true; const list = w.foes.filter(f => f.kind !== 'talos' && (f.mode === 'kneel' && !(f.t < crew.deaf(f)) && (!crew.one(f) || !up && meant(f)) || unaware(f)) && far(f) - size(f) < FINISH.near && Math.abs(f.y - h.y) < FINISH.tall).sort((a, b) => far(a) - far(b));
    for (const f of list) {
      if (!seen(f)) continue; const a = Math.atan2(h.x - f.x, h.z - f.z), r = FOES[f.kind].big ? FINISH.standBrute : FINISH.stand, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r, o = { x, z }; land.push(o, .38, h.y);
      if (Math.hypot(o.x - x, o.z - z) > FINISH.moved || Math.abs(ground(o.x, o.z, h.y) - h.y) > FINISH.step) continue;
      const never = FOES[f.kind].never, tear = !!FOES[f.kind].tears && !f.bare, damage = never ? 0 : tear ? FINISH.shielded : Math.round(FINISH.bare * hurtBy());   // the training man: no harm, he stands again   // settled now, paid when the blade goes in
      const dead = !tear && !never && (!FOES[f.kind].tears || f.hp <= damage), knees = dead && f.mode !== 'kneel' && crew.one(f);   // a man of the ship goes to his knees also when he never saw it coming: the next press ends him
      h.finish = { id: f.id, fromX: h.x, fromZ: h.z, x: o.x, z: o.z, tear, damage, dead: dead && !knees, paid: false, ...knees && { knees } };
      minds.grip(f); begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; h.face = a + Math.PI; h.safe = Math.max(h.safe, MOVES.finish.time + SAFE.finish); h.safeBy = 'finish'; go('finish'); say('swing', { move: 'finish' }); say('finish', { id: f.id, kind: f.kind }); return true;
    }
    return false;
  }
  /* ---------- the nail ---------- */
  // Where the hero stands to draw the golden nail out of the heel of the giant on his knee: behind it, on the line it comes out on (pull.js). Null while it cannot be taken.
  const fallen = () => w.foes.find(f => f.kind === 'talos' && f.mode === 'dead');
  function nailAt() {
    const h = hero, n = own.felled; if (!n || n.nail >= 1 || h.air || h.hp <= 0 || w.resting || w.danger > 0) return null;
    const f = fallen(); if (!f || f.t < NAIL.ready || f.x !== n.x || f.z !== n.z || Math.abs(f.y - h.y) > 1.5) return null;
    const p = beside(f, NAIL.x, NAIL.z); land.push(p, .38, f.y); const ux = p.x - h.x, uz = p.z - h.z, l2 = ux * ux + uz * uz || 1; if (l2 > NAIL.near * NAIL.near) return null;
    for (const [x, z, r] of solidsOf(f.lies, n.nail)) {   // not through his leg or his arm
      const o = beside(f, x, z), t = clamp(((o.x - h.x) * ux + (o.z - h.z) * uz) / l2); if (Math.hypot(h.x + ux * t - o.x, h.z + uz * t - o.z) < Math.min(r + .3, Math.hypot(h.x - o.x, h.z - o.z) - .001)) return null;
    }
    return { id: f.id, x: p.x, y: f.y, z: p.z, face: f.face + NAIL.turn, late: (Math.max(h.held.attack, h.held.heavy) > 0 || !!w.input?.hold && !w.input.attack) && h.clip !== 'pull' };   // late: the press that is still down began before he could take it
  }
  // Where he sinks down: as he stands, or so many steps nearer his post that the place behind the nail is free and the nail within a man's hands. Within 45 m of his post there always is such a place.
  function sinks(f) {
    const r = Math.hypot(f.x - f.home.x, f.z - f.home.z) || 1;
    for (let d = 0; d <= Math.min(r, 12); d += .25) {
      const g = { x: f.x - (f.x - f.home.x) / r * d, z: f.z - (f.z - f.home.z) / r * d, face: f.face }, y = land.height(g.x, g.z);
      if ([0, NAIL.stagger].every(b => { const p = beside(g, NAIL.x - b * .995, NAIL.z - b * .1), o = { ...p }; land.push(o, .38, y); const high = y + NAIL.high - ground(p.x, p.z, y + .5); return Math.hypot(o.x - p.x, o.z - p.z) < .02 && (b > 0 || high >= NAIL.low && high <= NAIL.top); })) return g;
    }
    return f;
  }
  function takeNail() {
    const h = hero, p = own.felled && nailAt(); if (!p) return false;
    begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; h.face = p.face; h.pull = { id: p.id, fromX: h.x, fromZ: h.z, x: p.x, z: p.z, step: Math.max(NAIL.step, Math.hypot(p.x - h.x, p.z - h.z) / NAIL.pace), left: NAIL.tap, still: 0 };
    go('pull'); say('nail', { how: 'held', nail: own.felled.nail }); return true;
  }
  function letGo() { if (!hero.pull) return; delete hero.pull; if (own.felled) say('nail', { how: 'let go', nail: own.felled.nail }); }
  // He steps to his place, closes his hands on it and stays so. The nail comes while the press lasts, and half a second for a tap; what is out stays out. A roll, a leap, the shield, walking off or danger lets go of it.
  function drawing(input) {
    const h = hero, P = h.pull, n = own.felled, f = P && w.foes.find(f => f.id === P.id), at = f && beside(f, NAIL.x, NAIL.z), moves = Math.hypot(input.x, input.z) > .2;
    if (!n || !f || w.danger > 0 || h.t >= P.step && Math.hypot(h.x - at.x, h.z - at.z) > .8) { letGo(); ready(input); return; }
    if (h.t - STEP < P.step) { const u = smooth(h.t / P.step); h.x = P.fromX + (P.x - P.fromX) * u; h.z = P.fromZ + (P.z - P.fromZ) * u; }
    if (h.want === 'dodge' && h.stamina > 0) { letGo(); dodge(moves); return; } if (h.want === 'jump' && h.stamina > 0) { letGo(); leap(); return; } if (input.guardTap && wantsShield(input)) { letGo(); go('guard'); return; }   // raised now: one that was up before he took hold does not count
    if (h.want === 'attack' || h.want === 'heavy') { h.want = null; P.left = NAIL.tap; }
    if (h.held.attack <= 0 && h.held.heavy <= 0 && P.left <= 1e-9) { P.left = 0; P.still = moves ? P.still + STEP : 0; if (P.still > NAIL.leave) { letGo(); ready(input); } return; }   // he rests, his hands on it
    P.still = 0; if (h.t < NAIL.hands + P.step - NAIL.step) return; P.left = Math.max(0, P.left - STEP);
    const heaves = () => n.nail === 1 ? 3 : NAIL.gives.filter(g => n.nail >= g - 1e-9).length, was = heaves(), more = Math.min(1 - n.nail, STEP / NAIL.pull); n.nail = 1 - n.nail - more < 1e-9 ? 1 : n.nail + more; if (heaves() === was) return;
    if (n.nail < 1) say('nail', { how: 'gives', nail: n.nail }); else { delete h.pull; go('pulled'); say('nail', { how: 'out', nail: 1 }); }
  }
  // How far he stands from the bronze of the giant on his knee, the leg with the nail with it.
  function bronze() { const f = fallen(); let best = 9; if (f) for (const [x, z, r] of [...solidsOf(f.lies, own.felled.nail), ...own.felled.nail < 1 ? [[-1.29, .05, .25]] : []]) { const p = beside(f, x, z); best = Math.min(best, Math.hypot(p.x - hero.x, p.z - hero.z) - r - .35); } return best; }

  // The dazed serpent: beside its skull, the sword straight down through it. It dies when its health is below what that does; otherwise it tears free.
  function finishBeast() {
    const h = hero, f = w.foes.find(f => f.kind === 'serpent' && f.mode === 'dazed'), p = f && beasts.finishAt(f); if (!p) return false; const o = { x: p.x, z: p.z }; land.push(o, .38, h.y); if (Math.hypot(o.x - p.x, o.z - p.z) > FINISH.moved || Math.abs(ground(o.x, o.z, h.y) - h.y) > FINISH.step * 2) return false;
    const damage = Math.round(FINISH.beast * hurtBy()); h.finish = { id: f.id, fromX: h.x, fromZ: h.z, x: o.x, z: o.z, tear: false, damage, dead: f.hp <= damage, paid: false, beast: true, at: p.at };
    beasts.grip(f); begun(0); h.combo = 0; h.comboLeft = 0; h.vx = h.vz = 0; h.face = Math.atan2(p.at.x - o.x, p.at.z - o.z); h.safe = Math.max(h.safe, MOVES.finish.time + SAFE.finish); h.safeBy = 'finish'; go('finish'); say('swing', { move: 'finish' }); say('finish', { id: f.id, kind: f.kind }); return true;
  }
  function finishing(old) {   // he slides to his place, strikes, steps back
    const h = hero, F = h.finish, u = clamp(h.t / FINISH.slide), was = { x: h.x, z: h.z }; if (old < FINISH.slide) { h.x = F.fromX + (F.x - F.fromX) * u; h.z = F.fromZ + (F.z - F.fromZ) * u; h.y = ground(h.x, h.z, h.y); h.top = h.y; } h.speed = Math.hypot(h.x - was.x, h.z - was.z) / STEP;
    if (!F.paid && h.t >= MOVES.finish.hit) {
      F.paid = true; const f = w.foes.find(f => f.id === F.id); if (!f || f.mode !== 'gripped') return; f.flash = .12; f.lastHit = w.tick; const never = FOES[f.kind].never; if (!f.aware && !never) minds.notice(f); if (!never && !F.knees) { own.deeds.finished++; earn(FINISH.favour); } h.stamina = Math.min(max.stamina, h.stamina + FINISH.stamina);
      // A balance break can come early. Tearing the king's shield always brings him into the second half of his health.
      const kept = FOES[f.kind].kept;
      if (F.tear) f.hp = kept ? Math.min(kept, f.hp - F.damage) : Math.min(f.hp, Math.max(KEPT, f.hp - F.damage));
      else f.hp = F.dead ? 0 : F.knees ? 1 : f.hp - F.damage;
      if (F.dead) slay(f, true); else if (F.knees) { minds.release(f); minds.kneel(f); } else if (F.beast) beasts.release(f, true); else if (F.tear) minds.tear(f); else { minds.release(f); f.balance = FOES[f.kind].balance; shove(f, MOVES.finish.push, h); }
      say('hit', { id: f.id, ...(F.at ?? { x: f.x, y: f.y + 1.2, z: f.z }), damage: F.damage, dead: F.dead, kind: f.kind, strong: true, move: 'finish', balance: 0, behind: false, full: false }); w.freeze = Math.max(w.freeze, MOVES.finish.stop);
    }
  }

  /* ---------- what a blow does ---------- */
  const earn = n => { hero.favour = clamp(hero.favour + n * (1 + .2 * own.stats.favour), 0, max.favour); };
  function shove(f, push, from) { if (FOES[f.kind].never) return; const dx = f.x - from.x, dz = f.z - from.z, d = Math.hypot(dx, dz) || 1, p = push / (FOES[f.kind].big ? 3 : 1); f.vx = dx / d * p; f.vz = dz / d * p; }
  function slay(f, finished = false) {   // finished: by the hero himself, not by stones that fell on him
    if (tries.crew && finished) crew.slain(f, f.mode === 'kneel' || f.mode === 'gripped' || hero.clip === 'finish' && hero.finish?.id === f.id);
    if (tries.stays && names.has(f) && (finished || f.bare)) ended.set(names.get(f), finished ? 'dead' : 'bare');
    f.hp = Math.min(0, f.hp); if (f.kind === 'serpent') beasts.died(f); else if (f.kind !== 'talos') minds.died(f); else { f.mode = 'dead'; f.t = 0; f.speed = 0; } w.kills++; own.kleos += KINDS[f.kind].kleos; say('slain', { id: f.id, kind: f.kind, x: f.x, y: f.y, z: f.z, kleos: KINDS[f.kind].kleos });
    if (f.kind === 'talos') { own.slain.push('talos'); f.kept = true; w.rings = []; say('victory', { name: KINDS.talos.name }); } if (hero.lock === f.id) hero.lock = onward(f);
    if (f.kind === 'king') { own.slain.push('king'); w.tomb.bar = false; }
    if (f.kind === 'serpent') { own.slain.push('serpent'); drop(); say('beast-falls', { name: KINDS.serpent.name, x: f.x, y: f.y, z: f.z }); }
    quests.slain(f);   // the last of a camp a task sends him to: that task is done, and stays done
  }
  // The locked foe has fallen: the lock goes on to the nearest one who is after the hero and in sight, for on a trackpad it carries the camera. After the giant or the serpent it lets go, and it never goes on to one of them: those he takes himself.
  function onward(f, stands = false) {
    if (great(f)) return null;
    return w.foes.filter(o => o !== f && o !== w.trainer && !great(o) && o.aware && !spared(o) && !(stands && o.mode === 'kneel') && !['dead', 'asleep', 'rise'].includes(o.mode) && far(o) < LOCK.on && seen(o)).sort((a, b) => far(a) - far(b))[0]?.id ?? null;
  }
  // The giant. Only blows on his heel strain him, and those while he kneels do not count toward the next fall.
  function harmGiant(f, damage, part, bolt) { f.hp -= damage; f.flash = .12; f.aware = true; const dead = f.hp <= 0; if (!bolt) earn(dead ? 22 : damage >= 45 ? 14 : 7); if (dead) slay(f); else if (part === 'heel') strain(f, damage); return dead; }   // the bolt's own hits earn none, or it would pay for itself
  function strain(f, n) { if (f.mode === 'kneel') return; f.strain += n; if (f.strain > STRAIN) { f.strain = 0; f.mode = 'kneel'; f.t = 0; f.speed = 0; say('broken', { x: f.x, z: f.z }); } }
  // A small foe. His shield, his back and what he is doing decide what comes through. full: the blow at full strength. earns: it may earn favour.
  // The training man takes it all and loses nothing but balance: his health is whole again at once, it earns nothing, and he learns nothing from it.
  function harm(f, move, name, { from = hero, full = false, bolt = false, earns = true } = {}) {
    const k = FOES[f.kind], never = !!k.never; if (never) earns = false; else if (f.mode === 'idle' || f.mode === 'lie') minds.notice(f);   // lie: the king, struck while he lies down again
    f.later = false;   // whoever is struck fights back, also the bronze-shield who was to come second
    const back = !bolt && behind(f, from), raised = !back && shielded(f, from) ? RAISED[f.kind === 'king' ? 'king' : k.big ? 'brute' : 'shade'][move.guarded] : null, held = raised && !raised.through, x = f.x, z = f.z;
    const lost = !bolt && !back && w.clock < (w.powers.lost[f.id] ?? -1), fromBehind = back || lost && !raised;
    // The same plunge may reach a mortal and a great foe. Only the mortal takes the extra force.
    const sea = move.poseidon && mortal(f) ? move.poseidon : 0;
    const power = sea ? move.damage + POWERS.poseidon.damage[sea - 1] : move.damage;
    const balance = sea ? move.balance + POWERS.poseidon.balance[sea - 1] : move.balance;
    const damage = Math.round(power * hurtBy() * (raised ? 1 : k.armour ?? 1) * (fromBehind ? BEHIND.damage : 1) * (raised ? raised.damage : 1)), loss = raised?.takes ?? balance * (raised ? 1 : k.poise ?? 1) * (fromBehind ? BEHIND.balance : 1) * (raised?.share ?? 1) * (!bolt && !fromBehind && crew.power('blade') ? 1.5 : 1);   // gold on his blade (crew.js)
    const kept = k.tears && !f.bare && (k.kept ? f.hp - damage <= k.kept : f.hp - damage < KEPT);
    // While what he finishes stays finished (tries.stays), a stroke that would take a small foe's last health leaves him on his knees with one health: the next press finishes him. Left alone he gets up again, and then any blow finishes him. So every fight on foot ends with a man on his knees:
    // until 24 Dec that took the rest of his balance as well, four men of fourteen died without it, and nobody could tell why those stood there again. Lightning, an arrow sent back and a blow out of the air kill where they strike, and whom they kill is finished too.
    // A man of the black ship kneels each time, whatever the rule says, once Kestor knows what they want (crew.js).
    // Halios at the giant's heel falls to nothing but the press that is meant for him on his knees: not to lightning, and not to a blow out of the air.
    const one = crew.one(f), last = one && !!f.steers, spent = (tries.stays || one) && !kept && !never && !great(f) && (last || !bolt && name !== 'plunge' && name !== 'arrow') && (f.hp > 1 || one) && f.hp <= damage && (!minds.helpless(f) || one && (f.mode === 'stand' || f.mode === 'torn') || last);
    f.flash = .12; f.lastHit = w.tick; if (raised?.damage !== 0) shove(f, move.push * (minds.armed(f) ? BALANCE.pushed : 1), from); f.hp = kept ? Math.min(f.hp, k.kept ?? KEPT) : never ? f.most : spent ? 1 : f.hp - damage; const dead = f.hp <= 0;
    if (earns && !bolt && raised?.damage !== 0) earn(dead ? 22 : (damage >= 45 ? 14 : 7) * (raised?.clank ? raised.damage : 1)); if (dead) slay(f, true);
    say('hit', { id: f.id, x, y: f.y + 1.2, z, damage, dead, kind: f.kind, strong: bolt || move.damage > 40, move: name, balance: Math.min(f.balance, loss), behind: fromBehind, full, ...(bolt ? { bolt } : {}) });
    if (!bolt) w.freeze = Math.max(w.freeze, raised?.clank ? STOPS.clank : move.stop + (dead ? STOPS.dead : 0) + (fromBehind ? STOPS.behind : 0)); if (dead) return true;
    if (raised?.clank) { hero.late = BALANCE.clank; minds.clank(f); say('clank', { id: f.id, kind: f.kind, x, y: f.y + 1.1, z }); }
    if (kept || spent || sea === 3 && f.kind === 'brute') { if (spent) minds.kneel(f); else minds.lose(f, 1e3); return false; }   // his knees give way instead of his health
    if (!bolt && !never) minds.learn(f); if (minds.lose(f, loss) && f.mode === 'kneel') return false;
    if (f.mode === 'thrown' || name === 'shove' && crew.throws(f)) return false;   // off his feet: he does not flinch
    if (raised?.opened && minds.open(f)) return false;
    if (!(name === 'plunge' && !full) && !(held && (raised.clank || FOES[f.kind].big))) minds.flinch(f, { strong: full || bolt, able: !!move.flinch }); return false;
  }
  // The tomb's stones come down on a foe who was led under them (traps.js): it brings him to his knees, but takes no health his shield still keeps.
  function crush(f, harm) {
    if (great(f) || f.freed) return; if (f.mode === 'idle') minds.notice(f); const k = FOES[f.kind], kept = k.tears && !f.bare ? Math.min(f.hp, k.kept ?? KEPT) : 0;
    f.hp = Math.max(kept, f.hp - harm); f.flash = .12; f.lastHit = w.tick; const dead = f.hp <= 0; if (dead) slay(f);
    say('hit', { id: f.id, x: f.x, y: f.y + 1.2, z: f.z, damage: harm, dead, kind: f.kind, strong: true, move: 'stones', balance: f.balance, behind: false, full: false }); if (!dead) minds.lose(f, 1e3);
  }
  // A blow of the hero meets everybody in its reach. Each takes it in full.
  function strike(move, name, full = false) {
    let landed = false; const targets = alive(); if (tries.crew) { targets.push(...crew.open()); if (vein.meets(name)) landed = true; }
    if (traps) { const sleeper = w.foes.find(f => f.kind === 'king' && f.mode === 'asleep'); if (sleeper) targets.push(sleeper); }
    if (land.lair) { const sleeper = w.foes.find(f => f.kind === 'serpent' && f.mode === 'asleep'); if (sleeper) targets.push(sleeper); }
    for (const f of targets) {
      if (f.kind === 'serpent') { if (f.mode !== 'gripped' && strikeBeast(f, move, name, full, name !== 'shove' || !landed)) landed = true; continue; }
      if (Math.abs(f.y - hero.y) > 2.6 || f.mode === 'gripped') continue;
      if (f.kind === 'talos') {
        const hit = parts(f).map(p => ({ p, dx: p.x - hero.x, dz: p.z - hero.z })).map(o => ({ ...o, d: Math.hypot(o.dx, o.dz) })).filter(o => o.d - o.p.r < move.reach && (o.d < o.p.r + .5 || gap(Math.atan2(o.dx, o.dz), hero.face) < Math.max(move.arc, 1.3))).sort((a, b) => b.p.times - a.p.times)[0]; if (!hit) continue;
        if (roams(f)) { landed = true; (f.risen ? rise : giant).struck(f, { x: hit.p.x - hit.dx / hit.d * hit.p.r * .6, y: hero.y + .9, z: hit.p.z - hit.dz / hit.d * hit.p.r * .6, part: hit.p.part, move: name, full }); continue; }
        const damage = Math.round(move.damage * hurtBy() * hit.p.times), dead = harmGiant(f, damage, hit.p.part); landed = true; say('hit', { id: f.id, x: hit.p.x - hit.dx / hit.d * hit.p.r * .6, y: hero.y + (hit.p.part === 'head' ? 1.7 : .9), z: hit.p.z - hit.dz / hit.d * hit.p.r * .6, damage, dead, kind: 'talos', part: hit.p.part, strong: hit.p.times > 1, move: name, balance: 0, behind: false, full }); w.freeze = Math.max(w.freeze, move.stop + (hit.p.times > 1 ? 2 : 0)); continue;
      }
      const dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz); if (d - size(f) > move.reach || d > .6 && gap(Math.atan2(dx, dz), hero.face) > move.arc || !seen(f)) continue;
      if (f.mode === 'asleep') wakeKing(); if (f.mode === 'kneel' && (f.t - hero.t < crew.deaf(f) || crew.one(f) && name !== 'plunge' && (name === 'shove' || !meant(f)))) continue; if (f.mode === 'calm') crew.breaks(f); if (name === 'shove' && vein.holds(f) && crew.throws(f, true)) { landed = true; continue; }
      harm(f, move, name, { full, earns: name !== 'shove' || !landed }); landed = true;
    }
    return landed;
  }
  // The serpent: of its parts within his reach and before his blade, the one that counts for most.
  function strikeBeast(f, move, name, full, earns) {
    let best = null; for (const p of beasts.parts(f)) {
      const dx = p.x - hero.x, dz = p.z - hero.z, d = Math.hypot(dx, dz), up = p.y - hero.y; if (d - p.r > move.reach || up > BLADE || up < -1.2 || d > p.r + .5 && gap(Math.atan2(dx, dz), hero.face) > move.arc || !land.clear(hero.x, hero.z, p.x, p.z, hero.y + 1)) continue;
      if (!best || p.damage > best.damage || p.damage === best.damage && d < best.d) best = { ...p, d };
    }
    if (!best) return false; beasts.harm(f, best, move, name, { full, earns }); return true;
  }
  /* ---------- what a blow does to him ---------- */
  // A foe's blow arrives: past him, over him, while he is safe, on his shield, or home. more: another blow of the same string follows.
  // The training man's blows push him and play the hurt, but take no health; what he answered is counted for the lesson only (not in deeds or habits).
  let teaching = null;   // null, or while the training man's blow is met: the answer given ('' for none)
  function meet(f, b, more) {
    if (!FOES[f.kind].never) return meeting(f, b, more); teaching = ''; const how = meeting(f, b, more, true), answer = teaching; teaching = null; taught(b, answer); return how;
  }
  const LOW = new Set(['sweep', 'lash']);   // the blows Poseidon watches: a leap over one counts, standing uphill of it does not
  function meeting(f, b, more, never = false) {
    const h = hero; if (h.hp <= 0 || w.resting) return 'miss'; const by = escape(b, f, h) || (seen(f) ? '' : 'far'), why = by === 'jump' && !h.air ? 'far' : by, rolling = h.clip === 'roll' || h.clip === 'backstep' || h.safe > 0 && h.safeBy === 'roll';
    if (why || h.safe > 0) {
      const how = why === 'jump' ? 'jump' : rolling && far(f) < (b.touch ?? b.reach) + 3 ? 'roll' : why || 'safe'; say('miss', { id: f.id, blow: b.id, how }); if (how === 'jump' && LOW.has(b.id)) { h.over = true; answered('jump', 'jumped'); } else if (how === 'roll' || how === 'side') slipped(how, f); else if (never && how === 'far') teaching = how; return 'miss';
    }
    return shieldMeets(f, b, { id: f.id, slide: b.slide ?? (FOES[f.kind].big ? 1.1 : .5) }) || (wound(never ? 0 : b.damage, f, b.push, { by: b.id, kind: f.kind, more }) ? 'hit' : 'miss');
  }
  function answered(how, deed) {
    if (teaching !== null) { teaching = how; return; }
    w.habits.push(how); if (w.habits.length > 3) w.habits.shift();
    const count = ++own.deeds[deed], god = watcher[deed], step = POWERS.need[deed].indexOf(count) + 1;
    if (step > own.gods[god] && !closed(god, step)) say('omen', { god, step });
  }
  function slipped(how, striker) {
    answered(how, 'slipped');
    const step = own.gods.hermes;
    if (!step || teaching !== null) return;
    const until = w.clock + ticks(POWERS.hermes.lost[step - 1]);
    if (striker && mortal(striker)) w.powers.lost[striker.id] = until;
    if (step === 3) for (const o of w.foes) {
      if (mortal(o) && o.mode !== 'dead' && o.mode !== 'asleep' && far(o) <= POWERS.hermes.near) w.powers.lost[o.id] = until;
    }
  }
  function dread(id, spot) {
    const step = own.gods.zeus, z = POWERS.zeus;
    earn(step ? z.favour[step - 1] : GUARD.favour);
    if (!step) return;
    const again = step === 3 && w.powers.turned >= 0 && w.clock - w.powers.turned <= ticks(z.again);
    w.powers.turned = again ? -1 : w.clock;   // after the dread the count starts again: the next turn is the first of a new pair
    if (again) spot.thunder = true;
    for (const o of w.foes) {
      if (!mortal(o) || !o.aware || o.mode === 'dead' || o.mode === 'asleep' || o.id === id || far(o) > (again ? z.far : z.near[step - 1])) continue;   // a foe who has not noticed him is left alone: else he would stand in the fight and never strike (21 Dec)
      if (again && o.kind !== 'brute') minds.open(o);
      else minds.flinch(o, { strong: again, able: true });
    }
  }
  // 'turned', 'block', or null when the shield is no help.
  function shieldMeets(f, b, { id, slide }) {
    const h = hero, to = Math.atan2(f.x - h.x, f.z - h.z); if (!h.guard || b.stops === 'none' || gap(to, h.face) > GUARD.arc) return null; const spot = { id, kind: f.kind, blow: b.id, x: h.x + Math.sin(to) * .6, y: h.y + 1.15, z: h.z + Math.cos(to) * .6 }; h.want = null;
    if (b.stops === 'turn' && h.turnReady && h.guardAge <= GUARD.turn + 1e-6) { go('turned'); h.answerLeft = ANSWER.within; h.forgiven = true; h.slide = 45; if (teaching === null) dread(id, spot); answered('turn', 'turned'); w.freeze = Math.max(w.freeze, STOPS.turned); say('turned', spot); return 'turned'; }
    const step = own.gods.hephaestus, forge = POWERS.hephaestus, cost = step ? Math.round(b.price * forge.price[step - 1]) : b.price;
    h.stamina = Math.max(0, h.stamina - cost); h.tired = .55; answered('block', 'blocked'); const time = slide > 2 ? .46 : GUARD.hit, v = 2 * slide / time; h.vx = -Math.sin(to) * v; h.vz = -Math.cos(to) * v; h.slide = v / time;   // pushed back, and slowing evenly
    if (h.stamina <= 0) { h.noGuard = BROKEN.wait; h.guardLeft = 0; h.answerLeft = 0; go('reel'); guardUp(); w.freeze = Math.max(w.freeze, STOPS.broken); say('guard-broken', { id, kind: f.kind }); return 'block'; }
    if (step && mortal(f) && w.foes.includes(f) && far(f) <= forge.near) {   // the shield held (not when his guard broke): the striker's arm is jarred
      minds.lose(f, forge.jar[step - 1]);
      if (step === 3 && f.kind !== 'brute') minds.open(f);
    }
    h.answerLeft = ANSWER.within; go('guardhit'); w.freeze = Math.max(w.freeze, b.price >= STOPS.deepFrom ? STOPS.deep : STOPS.block); say('block', { ...spot, cost, price: b.price }); return 'block';   // cost: what he paid; price: what the blow asks without a gift, for how hard it looks and sounds
  }
  function wound(damage, from, push = 0, { by = 'fall', kind = null, more = false } = {}) {   // the hero is hit
    if (hero.safe > 0 || hero.hp <= 0 || w.resting) return false; if (!w.harmless) hero.hp = Math.max(0, hero.hp - damage); hero.safe = more ? SAFE.string : SAFE.wound; hero.safeBy = 'wound'; hero.want = null; delete hero.ask; delete hero.surge; delete hero.vein; unhurt = 0; letGo(); heave?.drops(); hero.comboLeft = 0; hero.answerLeft = 0; hero.guardLeft = 0; hero.charge = 0; w.freeze = damage > 28 ? 7 : 5; const dx = hero.x - from.x, dz = hero.z - from.z, d = Math.hypot(dx, dz) || 1; hero.vx = dx / d * (2 + push); hero.vz = dz / d * (2 + push); if (push > 5) { hero.vy = 4; hero.air = true; hero.top = hero.y; }
    if (hero.hp) { go('hurt'); say('hurt', { damage, heavy: damage > 28, by, kind, x: from.x, z: from.z }); } else fall(by, kind, from); return true;
  }
  function fall(by, kind, from) { if (kind === 'talos' && 'beaten' in own) own.beaten++; go('death'); hero.lock = null; w.down = 3.4; hero.vx = hero.vz = 0;
    // What he carried lies there now, and an older pile is gone. left, gone: how much of each, for the words on the screen (own.lost tells whether a pile lies somewhere).
    const left = own.kleos, gone = left > 0 && own.lost ? own.lost.kleos : 0;
    if (left > 0) own.lost = { x: w.dry.x, y: w.dry.y, z: w.dry.z, kleos: left }; own.kleos = 0; say('fallen', { by, kind, kleos: left, left, gone, x: from?.x, z: from?.z });
  }
  function lockOn(step) {   // the best target is the one closest to the middle of the view, and none behind a wall (the giant stands over them; with ?paths=0 as before 18 Dec)
    const list = alive().filter(f => (f.mode !== 'rise' || great(f)) && far(f) < (great(f) ? 38 : 22) && Math.abs(f.y - hero.y) < 12 && (great(f) || !w.paths.on || seen(f)) && !roams(f)); if (!list.length) { hero.lock = null; return; }
    const view = w.view ?? hero.face; list.sort((a, b) => score(a) - score(b)); function score(f) { return far(f) * .35 + gap(Math.atan2(f.x - hero.x, f.z - hero.z), view) * 9; }
    if (step && target()) { const now = target(), a0 = Math.atan2(now.x - hero.x, now.z - hero.z), other = list.filter(f => f !== now && Math.sign(angle(a0 - Math.atan2(f.x - hero.x, f.z - hero.z))) === Math.sign(step)).sort((a, b) => gap(Math.atan2(a.x - hero.x, a.z - hero.z), a0) - gap(Math.atan2(b.x - hero.x, b.z - hero.z), a0))[0]; if (other) hero.lock = other.id; } else { const f = list[0]; hero.lock = gap(Math.atan2(f.x - hero.x, f.z - hero.z), view) < 1.5 || far(f) < 8 ? f.id : null; }
  }
  // The buttons, heard every tick, the hit-stop after a blow included: a move waits a moment to be done, a lock is taken at once.
  function press(input) {
    const h = hero; for (const key of ['attack', 'heavy']) { if (input[key]) { h.want = key; h.wantLeft = .25; h.wantPress = h.held[key] = ++h.presses; } if (!(key === 'attack' ? input.hold : input.heavyHold)) h.held[key] = 0; }
    if (input.guardTap) { h.guardAge = 0; h.turnReady = h.guardDown >= GUARD.rested - 1e-6 || h.forgiven; h.forgiven = false; h.guardLeft = GUARD.tap; } if (input.dodge) { h.want = 'dodge'; h.wantLeft = .2; } if (input.jump) { h.want = 'jump'; h.wantLeft = .15; }
    // R, F and E wait in a place of their own (in h.want a stroke would take them for another stroke), kept off the hero while unused, so a print is what it was. A later move takes their place.
    const key = input.drink ? 'drink' : input.call && has('bolt') ? 'call' : input.use ? 'use' : null;
    if (input.attack || input.heavy || input.dodge || input.jump) delete h.ask;
    else if (key && h.hp > 0 && !w.resting) { if (key === 'drink' && (h.flasks < 1 || h.hp >= max.hp)) say('no-drink', { empty: h.flasks < 1 }); else h.ask = { key, left: key === 'use' && crew.kneeler() ? GIVE.waits : WAITS[key] }; }
    if (input.lock) { if (h.lock) h.lock = null; else lockOn(0); } if (input.next) lockOn(input.next);
  }
  // One that waited counts as pressed now, as soon as he stands free. Asked before the talk and the moves read the buttons.
  const FREE = new Set(['idle', 'move', 'guard']);
  function due(input) {
    const h = hero, a = h.ask; if (!a || h.want || h.air || !FREE.has(h.clip) || a.key === 'use' && !w.near || input.attack || input.heavy || input.dodge || input.jump || input.drink || input.call || input.use) return input;   // what he presses now goes before what waited
    delete h.ask; return { ...input, [a.key]: true };
  }
  function moveHero(input) {
    const h = hero, amount = Math.min(1, Math.hypot(input.x, input.z)), wants = amount > .2, heading = Math.atan2(input.x, input.z), old = h.t; h.t += STEP; h.safe -= STEP; h.comboLeft -= STEP; h.tired -= STEP; h.wantLeft -= STEP; if (h.wantLeft <= 0) h.want = null; if (h.ask && (h.ask.left -= STEP) <= 1e-9) delete h.ask;
    h.guardAge += STEP; h.guardDown = h.guard ? 0 : h.guardDown + STEP; h.guardLeft -= STEP; h.noGuard -= STEP; h.answerLeft -= STEP; h.airTime = h.air ? h.airTime + STEP : 0;
    press(input); const t = target(); if (h.lock && (!t || far(t) > (great(t) ? 52 : 28))) h.lock = null;
    if (h.lock && t && !great(t) && w.paths.on && !seen(t)) { if ((h.hidden = (h.hidden || 0) + STEP) > LOCK.lost) { h.lock = null; delete h.hidden; } } else if (h.hidden !== undefined) delete h.hidden;   // behind a wall too long: the lock lets go (kept off the hero while unused, so a print is what it was)
    const move = MOVES[h.clip]; if (!move && h.late > 0) h.late = Math.max(0, h.late - STEP); let goal = 0, dir = heading, grip = 45, drive = null;   // drive: a speed the move itself sets, straight ahead
    if (h.clip === 'death') { w.down -= STEP; drive = 0; if (w.down <= 0) { wakeLand(true); home(); onKnees(); say('return'); return; } }
    else if (h.clip === 'rest') { drive = 0; }
    else if (h.clip === 'hurt') { grip = 9; if (h.t >= .34 && !h.air) ready(input); }
    else if (h.clip === 'floored') {   // thrown on his back. A roll without a direction goes on the way he flew
      grip = h.t < FLOOR.lands ? .5 : FLOOR.slides; if (h.t < FLOOR.lands) h.face = turn(h.face, Math.atan2(-h.vx, -h.vz), FLOOR.turns * STEP); if (h.air) h.t = Math.min(h.t, FLOOR.lands);
      if (h.want === 'dodge' && h.t >= FLOOR.roll && h.stamina > 0) { if (!wants) h.face += Math.PI; dodge(); } else if (h.t >= FLOOR.time || h.t >= FLOOR.goes && wants) ready(input);
    }
    else if (h.clip === 'crash' || h.clip === 'sunk') { const L = LANDS[h.clip]; grip = L.slides; if (h.air) go('fall'); else if (h.want === 'dodge' && h.t >= L.roll && h.stamina > 0) dodge(wants); else if (h.t >= L.time || h.t >= L.goes && (wants || h.want || h.ask)) ready(input); }   // down from a long fall
    else if (h.clip === 'wakes') { drive = 0; if (h.t >= WAKES.time || h.t >= WAKES.goes && (wants || h.want || h.ask || input.guardTap)) ready(input); }
    else if (h.clip === 'roll' || h.clip === 'backstep') { const R = h.clip === 'roll' ? ROLL : BACK, u = h.t / R.time; drive = (h.clip === 'roll' ? 1 : -1) * R.far / R.time * 1.5 * (1 - .67 * u); if (h.t >= R.time) ready(input); else if (u > .72 && (h.want === 'attack' || h.want === 'heavy') && h.stamina > 0) attack(input, h.want === 'heavy'); else if (u > .86 && h.want === 'dodge' && h.stamina > 0) dodge(); }
    else if (h.clip === 'interact') { drive = 0; if (h.t >= .8) go('idle'); }
    else if (h.clip === 'land') { goal = wants ? SPEED.run * .5 : 0; if (h.t >= .24) ready(input); else if (h.want === 'dodge' && h.stamina > 0) dodge(); }
    else if (h.clip === 'drink') { goal = wants ? SPEED.drink : 0; if (old < .55 && h.t >= .55) { h.flasks--; h.hp = Math.min(max.hp, h.hp + Math.round(max.hp * .48)); say('healed'); } if (h.t >= 1) ready(input); else if (h.want === 'dodge' && h.t < .5 && h.stamina > 0) dodge(); }
    else if (h.clip === 'call') { drive = 0; if (old < .7 && h.t >= .7) { h.favour = Math.max(0, h.favour - 50); lightning(); } if (h.t >= 1.1) go('idle'); }   // paid when it falls: struck before that, he keeps his favour
    else if (h.clip === 'pull') { drive = 0; drawing(input); }
    else if (h.clip === 'gives') { drive = 0; crew.giving(input); }
    else if (h.clip === 'bleeds') { drive = 0; vein.bleeding(input); }   // his hand over the giant's vein
    else if (h.clip === 'sets') { drive = 0; vein.setting(input); }
    else if (h.clip === 'pushes') { drive = 0; shore.pushing(input); }   // the red ship off the sand
    else if (h.clip === 'lift') { drive = 0; heave.lifting(input); }
    else if (h.clip === 'heaved') { drive = 0; heave.heaved(input); }   // it goes over by itself: he watches it
    else if (h.clip === 'lamp') { drive = 0; heave.lamping(input); }
    else if (h.clip === 'pulled') { drive = h.t < NAIL.reel ? -2 * NAIL.stagger / NAIL.reel * (1 - h.t / NAIL.reel) : 0; if (h.want === 'dodge' && h.t >= NAIL.roll && h.stamina > 0) dodge(wants); else if (h.t >= NAIL.done || h.t >= NAIL.look && wants) ready(input); }   // it came free: he staggers back and looks at his hand
    else if (h.clip === 'finish') { finishing(old); if (h.t >= MOVES.finish.time) { h.finish = null; ready(input); } guardUp(); return; }
    else if (h.clip === 'guardhit' || h.clip === 'turned') { grip = h.slide; if (h.air) go('fall'); else if (h.want === 'dodge' && h.t >= GUARD.roll && h.stamina > 0) dodge(wants); else if ((h.want === 'attack' || h.want === 'heavy') && h.t >= GUARD.strike && h.stamina > 0) attack(input, h.want === 'heavy'); else if (h.t >= GUARD[h.clip === 'turned' ? 'turned' : 'hit']) ready(input); }
    else if (h.clip === 'reel') { grip = h.slide; if (h.want === 'dodge' && h.t >= BROKEN.roll && h.stamina > 0) dodge(wants); else if (h.t >= BROKEN.time) ready(input); }
    else if (h.clip === 'charge') {   // the heavy held back: it goes on when the button is let go
      drive = 0; const aimed = aim(3.4); if (aimed !== null) h.face = turn(h.face, aimed, 7 * STEP); h.charge = clamp(h.t / CHARGE.full); if (!h.full && h.t >= CHARGE.full - 1e-6) { h.full = true; spend(CHARGE.extra); say('charge', { full: true }); }
      if (h.want === 'dodge' && h.stamina > 0) { h.charge = 0; h.full = false; dodge(); } else if (!stillHeld() || h.t >= CHARGE.most) { h.tired = .55; go('heavy', CHARGE.at); }
    }
    else if (h.clip === 'plunge') { goal = wants ? SPEED.run : 0; grip = 10; if (!h.air) go('idle'); }   // it ends when he lands (travel)
    else if (h.clip === 'plunged') { drive = 0; if (h.want === 'dodge' && h.t >= PLUNGE.roll && h.stamina > 0) dodge(wants); else if (h.t >= PLUNGE.rest) ready(input); }
    else if (move) {
      const m = h.full && h.clip === 'heavy' ? FULL.heavy : move, aimed = aim(3.4), t = target(), close = own.felled && bronze() < .9 || t && t.kind !== 'talos' && (t.kind === 'serpent' ? (blade(t)?.d ?? 9) < (h.clip === 'shove' ? 1.25 : .9) : far(t) < size(t) + (h.clip === 'shove' ? 1.25 : .9)); if (aimed !== null && h.t < m.hit * .7) h.face = turn(h.face, aimed, 7 * STEP); drive = h.t < m.hit ? (close ? .4 : m.speed) : m.still && h.t < m.still && !close ? m.speed * (m.still - h.t) / (m.still - m.hit) : 0;
      if (old < m.hit && h.t >= m.hit) strike(m, h.clip, h.full);
      const free = h.t > m.rollFrom || h.t < m.rollUntil, next = m.next + h.late; if (h.want === 'dodge' && free && h.stamina > 0) dodge(); else if (h.want && h.want !== 'jump' && h.want !== 'dodge' && h.t > next && h.stamina > 0) attack(input, h.want === 'heavy');
      else if (STROKES.includes(h.clip) && h.t > next && stillHeld() && h.stamina > 0) attack(input, true, HOLD.at);   // the button that began this stroke is still down: on into the heavy
      else if (h.clip === 'heavy' && old < CHARGE.at && h.t >= CHARGE.at && stillHeld()) { go('charge'); drive = 0; say('charge', { full: false }); }
      else if (h.t > m.shield && wantsShield(input)) { if (h.late) h.late = Math.max(0, next - h.t); go('guard'); } else if (h.t >= Math.max(m.time, h.late && next)) { h.late = 0; ready(input); }   // raising the shield does not pay for a clank: the next stroke still waits (a shove does not)
    }
    else {   // free to act
      const f = target(), up = wantsShield(input), sprint = !up && input.sprint && wants && !h.air && h.stamina > 0 && !(h.puffed > 0), back = f && f.kind !== 'talos' && gap(heading, h.face) > BACKING.arc, top = up ? Math.min(GUARD.walk, amount < .55 || input.walk ? SPEED.walk : 9) : sprint ? SPEED.sprint : amount < .55 || input.walk ? SPEED.walk : f ? back ? BACKING.speed : SPEED.guard : tries.crew && rise.pace(heading) || SPEED.run; goal = wants ? top : 0; if (h.air) grip = 10;
      if (sprint && w.danger > 0) { h.stamina = Math.max(0, h.stamina - COST.sprint * STEP); h.tired = .4; if (h.stamina <= 0) h.puffed = 1.1; } h.puffed = (h.puffed || 0) - STEP;
      if (h.air && h.want === 'attack' && h.airTime >= PLUNGE.from - 1e-6 && h.stamina > 0) { begun(0); h.combo = 0; spend(MOVES.plunge.cost); h.vy = Math.min(h.vy, -PLUNGE.fall); go('plunge'); say('swing', { move: 'plunge' }); }   // out of the air, point down
      else if (!h.air && h.want === 'dodge' && h.stamina > 0) dodge(wants); else if (h.want === 'jump' && (!h.air && h.stamina > 0 && (steepAt(h) < WALKABLE || onFloor(h)) || h.air && has('sandals') && h.leaps < 1)) leap();   /* only off ground he could walk up, or a flank too steep to walk could be climbed jump by jump */ else if (own.felled && (h.want === 'attack' || h.want === 'heavy') && takeNail()) drive = 0; else if (!h.air && (h.want === 'attack' || h.want === 'heavy') && h.stamina > 0 && (h.late < 1e-9 || h.want === 'attack' && (h.guard || h.answerLeft > 0))) attack(input, h.want === 'heavy');
      else if (!h.air && input.drink && h.flasks > 0 && h.hp < max.hp) { delete h.ask; go('drink'); } else if (!h.air && input.call && has('bolt')) { delete h.ask; if (traps && h.y < land.lid(h.x, h.z) && Number.isFinite(land.lid(h.x, h.z))) say('not-now', { bolt: true }); else if (h.favour >= 50) { const a = aim(16); if (a !== null) h.face = a; go('call'); } else say('no-favour'); } else if (!h.air && input.use && w.near) { delete h.ask; use(w.near, wants); }
      else { const at = f && facePoint(f), facing = f && !sprint ? Math.atan2(at.x - h.x, at.z - h.z) : up ? watch() : null; if (facing !== null) h.face = turn(h.face, facing, 10 * STEP); else if (wants) h.face = turn(h.face, heading, (h.air ? 4 : 11) * STEP); const clip = h.air ? 'fall' : up ? 'guard' : Math.hypot(h.vx, h.vz) > .25 || wants ? 'move' : 'idle'; if (h.clip !== clip && !(h.clip === 'jump' && h.t < .3 && h.air)) go(clip); }
    }
    if (h.tired <= 0) h.stamina = Math.min(max.stamina, h.stamina + (SHIELDED.has(h.clip) ? GUARD.refill : 46) * STEP); if (!w.tomb?.bar && w.danger <= 0 && h.clip !== 'death') h.favour = Math.max(Math.min(h.favour, 50), h.favour - 1.5 * STEP);
    travel(h, drive === null ? dir : h.face, drive === null ? goal : drive, drive === null ? grip : 400); guardUp();
  }
  const SHIELDED = new Set(['guard', 'guardhit', 'turned']);
  function guardUp() { const h = hero, up = SHIELDED.has(h.clip) && !h.air; if (up !== h.guard) { h.guard = up; say('guard', { up }); } }   // is the shield really up? The foes move after him, so a press counts in the same tick
  function watch() { const near = alive().filter(f => f.kind !== 'talos' && f.aware && far(f) < GUARD.near).sort((a, b) => far(a) - far(b))[0], at = near && facePoint(near); return near ? Math.atan2(at.x - hero.x, at.z - hero.z) : w.view ?? null; }   // behind the shield without a lock: the nearest foe, or the way he looks
  function dodge(wants = true) { const h = hero, f = target(); h.want = null; spend(wants ? COST.roll : COST.backstep); const i = w.input; if (wants && Math.hypot(i.x, i.z) > .2) h.face = Math.atan2(i.x, i.z); const R = wants ? ROLL : BACK; if (R.from + R.safe >= h.safe) h.safeBy = 'roll'; h.safe = Math.max(h.safe, R.from + R.safe); h.answerLeft = 0; h.guardLeft = 0; go(wants ? 'roll' : 'backstep'); say('dodge', { roll: wants }); }
  function leap() { const h = hero; h.want = null; if (h.air) h.leaps++; else { spend(own.gods.poseidon >= 2 ? POWERS.poseidon.jump : COST.jump); h.leaps = 0; h.over = false; } if (h.air) h.peak = h.top; h.vy = h.air ? JUMP.again : JUMP.up; h.air = true; h.top = h.y; h.answerLeft = 0; h.guardLeft = 0; go('jump'); say('leap', { second: h.leaps > 0 }); }
  function lightning() {
    const covered = (x, y, z) => { const lid = land.lid(x, z); return Number.isFinite(lid) && y < lid; };
    const open = f => !covered(f.x, f.y, f.z);
    const h = hero, locked = target(), t = locked && open(locked) ? locked : alive().filter(f => open(f) && !roams(f) && far(f) < 16 && gap(Math.atan2(f.x - h.x, f.z - h.z), h.face) < 1).sort((a, b) => far(a) - far(b))[0];
    let x = h.x + Math.sin(h.face) * 6, z = h.z + Math.cos(h.face) * 6, y = ground(x, z, h.y + 2);
    if (covered(x, y, z)) y = land.skin(x, z);
    if (t) { ({ x, z, y } = t); if (t.kind === 'talos') { const p = parts(t)[0]; x = p.x; z = p.z; } if (t.kind === 'serpent') ({ x, z } = beasts.middle(t)); } const power = Math.round(95 * hurtBy()); say('bolt', { x, y, z }); w.freeze = 6;
    for (const f of alive()) if (open(f)) {
      if (f.kind === 'serpent') { const p = f.mode !== 'gripped' && beasts.parts(f).find(p => Math.hypot(p.x - x, p.z - z) - p.r < 3.4); if (p) beasts.harm(f, p, { damage: 95, balance: BOLT.balance, stop: 0 }, 'bolt', { bolt: true }); } else if (f.mode !== 'gripped' && Math.hypot(f.x - x, f.z - z) < (f.kind === 'talos' ? 6 : 3.4)) {
        if (roams(f)) (f.risen ? rise : giant).struck(f, { x, y: f.y + 1.2, z, bolt: true, move: 'bolt', full: false }); else if (f.kind === 'talos') { const dead = harmGiant(f, power, 'heel', true); say('hit', { id: f.id, x, y: f.y + 1.2, z, damage: power, dead, kind: f.kind, strong: true, bolt: true, move: 'bolt', balance: 0, behind: false, full: false }); } else harm(f, { damage: 95, balance: BOLT.balance, push: BOLT.push, guarded: 'strong' }, 'bolt', { from: { x, z }, bolt: true });
      }
    }
  }

  // A roll, a stroke or a push never carries him off a cliff: they stop at the lip, in a fight and out of it (the stroke after the last foe has fallen counts too). Nor does walking round a foe he is locked on. Only walking freely, running and jumping go over, because those he does on purpose.
  // A lip: a short way on in this direction the ground is gone, and a little further too, so it is no step and no seat of the theatre.
  const LOOSE = new Set(['move', 'idle', 'drink', 'jump', 'fall', 'land', 'plunge', 'death']);
  // The roof over the tomb carries the slope of the old hill, even where the dug posts below are level.
  const onCap = h => traps && h.x >= TOMB.window.x0 && h.x <= TOMB.cap.facade && h.z >= TOMB.window.z0 && h.z <= TOMB.window.z1 && land.tomb.space(h.x, h.z, h.y) === 'cap';
  const hill = (x, z) => {
    const r = TRAPS.slope, y = land.skin;
    return [(y(x + r, z) - y(x - r, z)) / (2 * r), (y(x, z + r) - y(x, z - r)) / (2 * r)];
  };
  const steepAt = h => onCap(h) ? Math.hypot(...hill(h.x, h.z)) : land.steep(h.x, h.z);
  // On a floor (the cup room's, over its pit) the land below is not what he stands on: there it is never too steep.
  const onFloor = h => !onCap(h) && Math.abs(h.y - land.height(h.x, h.z)) > .05;
  function brink(h, p, cap) {
    const height = cap ? land.skin : land.height, slope = cap ? hill : land.fall, grade = cap ? (x, z) => Math.hypot(...hill(x, z)) : land.steep;
    const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz); if (d < 1e-4) return false; const gone = (x, z, y, ux, uz) => { const down = far => y - (cap ? land.skin : ground)(x + ux * far, z + uz * far, y); return down(LIP.near) > LIP.drop && down(LIP.far) > LIP.deep; };
    if (gone(h.x, h.z, cap ? height(h.x, h.z) : h.y, dx / d, dz / d)) return true; if (!cap && Math.abs(h.y - height(h.x, h.z)) > .05) return false;
    const steep = grade(p.x, p.z); if (steep < LIP.steep || steep < grade(h.x, h.z)) return false; const [sx, sz] = slope(p.x, p.z), l = Math.hypot(sx, sz) || 1; return gone(p.x, p.z, height(p.x, p.z), -sx / l, -sz / l);
  }
  // Where the next step would take him deeper than he wades he goes on along the line of that depth: the step brought back up the bank to it, or none when nothing of it is left.
  function along(h, o) {
    const deep = Math.min(SEA.deep, h.y), dx = o.x - h.x, dz = o.z - h.z; let { x, z } = o;
    for (let i = 0; i < 4 && land.height(x, z) < deep; i++) { const [gx, gz] = land.fall(x, z, .05), k = (deep + 1e-4 - land.height(x, z)) / Math.max(gx * gx + gz * gz, .01); x += gx * k; z += gz * k; }
    return (x - h.x) * dx + (z - h.z) * dz > 1e-6 && Math.hypot(x - h.x, z - h.z) < 1.2 * Math.hypot(dx, dz) && !land.push({ x, z }, .37, h.y) ? { x, z } : { x: h.x, z: h.z };
  }
  const bears = y => clamp((SEA.wet - y) / SEA.bears);   // how much the water bears him where the ground is so high: 0 on land, 1 to the waist
  // Moves a body over the land: slopes, steps, walls, water, falling.
  function travel(h, dir, goal, grip) {
    const gx = Math.sin(dir) * goal, gz = Math.cos(dir) * goal, most = grip * STEP, dx = gx - h.vx, dz = gz - h.vz, d = Math.hypot(dx, dz); if (d > most) { h.vx += dx / d * most; h.vz += dz / d * most; } else { h.vx = gx; h.vz = gz; }
    if (!h.air && h.y < SEA.over) return ashore(h);
    let slow = 1, slides = false; const borne = h.air ? 0 : bears(h.y), cap = onCap(h), here = cap ? land.tomb.cap(h.x, h.z) : land.height(h.x, h.z); if (h.y < -.25) slow = .62; let nx = h.x + h.vx * STEP * slow, nz = h.z + h.vz * STEP * slow; const onLand = !h.air && Math.abs(h.y - here) < .05;
    // Would he only slide back from there? He does not take a step up to such a place: else he trembles at the edge of what is too steep, up and down again every tick.
    const slips = p => {
      const [x, z] = (onCap({ x: p.x, z: p.z, y: h.y }) ? hill : land.fall)(p.x, p.z), steep = Math.hypot(x, z), wet = bears(land.height(p.x, p.z)), over = steep - WALKABLE - SEA.eases * wet, k = clamp(over / .35);
      return over > .2 && x * (p.x - h.x) + z * (p.z - h.z) > 0 && (h.vx * x + h.vz * z) / steep * slow * (1 - k) <= k * 3.4 * (1 - wet);
    };
    if (onLand) {   // too steep to climb: slide along it, and down
      const [sx, sz] = (cap ? hill : land.fall)(h.x, h.z), steep = Math.hypot(sx, sz); const limit = WALKABLE + SEA.eases * borne; if (steep > limit) { const ux = sx / steep, uz = sz / steep, up = (nx - h.x) * ux + (nz - h.z) * uz, k = clamp((steep - limit) / .35); if (up > 0) { nx -= ux * up * k; nz -= uz * up * k; } const s = k * 3.4 * STEP * (1 - borne); if (steep > limit + .2) { slides = true; nx -= ux * s; nz -= uz * s; } } else { const up = ((nx - h.x) * sx + (nz - h.z) * sz) / STEP; if (up > 0) { const k = 1 / (1 + .045 * up * up / Math.max(1, Math.hypot(h.vx, h.vz))); nx = h.x + (nx - h.x) * k; nz = h.z + (nz - h.z) * k; } }
      const rise = ((nx - h.x) * sx + (nz - h.z) * sz) / (steep || 1); if (rise > 0 && slips({ x: nx, z: nz })) { nx -= sx / steep * rise; nz -= sz / steep * rise; }
      const down = -((nx - h.x) * sx + (nz - h.z) * sz) / (steep || 1); if (h.y < SEA.slows && down > 0) { const k = 1 - clamp((h.y - SEA.deep) / (SEA.slows - SEA.deep), .1); nx += sx / steep * down * k; nz += sz / steep * down * k; }
    }
    // No wading deeper than a metre (whoever was pushed deeper may still come up), and in the air no moving into land that rises more than a step above where the feet will be: he slides along it instead of climbing it.
    const around = h.clip === 'move' && target() && !w.input.sprint, careful = (!h.air || h.clip === 'hurt' || h.clip === 'floored') && (around || !LOOSE.has(h.clip)) && steepAt(h) < LIP.over;
    const feet = h.air ? h.y + (h.vy - JUMP.gravity * STEP) * STEP : 1e9, no = p => { const y = (cap ? land.tomb.cap(p.x, p.z) : null) ?? land.height(p.x, p.z); return y < Math.min(SEA.deep, h.y) || y > feet + .62 || careful && brink(h, p, cap); };
    const o = { x: nx, z: nz };
    if (land.push(o, .38, h.y) && onLand && !land.push({ x: h.x, z: h.z }, .379, h.y) && (slips(o) || !slides && (o.x - h.x) * h.vx + (o.z - h.z) * h.vz < 0)) { o.x = h.x; o.z = h.z; }   // wedged between a wall and a bank he stands still
    // Come down on a stone, or down a bank beside one, he slides off it and is not thrown: a solid counts from a step under its top on, so all of its width came in one tick. A wall still gives back every step in full.
    if (h.air || onLand) { const px = o.x - nx, pz = o.z - nz, d = Math.hypot(px, pz), far = .2 + Math.hypot(nx - h.x, nz - h.z); if (d > far) { o.x = nx + px / d * far; o.z = nz + pz / d * far; } }
    // A downhill step can bring the side of a tumbled block up to his feet.
    // Refuse the step if clearing it would put the roof beyond step height.
    if (cap && !h.air) {
      const y = land.tomb.cap(o.x, o.z), p = { ...o };
      if (y !== null && y < h.y && land.push(p, .38, y) && land.tomb.cap(p.x, p.z) > y + .62) { o.x = h.x; o.z = h.z; }
    }
    if (no(o)) {
      const deep = !h.air && land.height(o.x, o.z) < Math.min(SEA.deep, h.y), ways = deep ? [along(h, o)] : [{ x: o.x, z: h.z }, { x: h.x, z: o.z }];
      Object.assign(o, ways.find(p => !no(p)) ?? { x: h.x, z: h.z });
    }
    h.speed = Math.hypot(o.x - h.x, o.z - h.z) / STEP; const real = { x: (o.x - h.x) / STEP, z: (o.z - h.z) / STEP }; if (Math.hypot(real.x, real.z) < Math.hypot(h.vx, h.vz) * .8 && grip < 100) { h.vx += (real.x - h.vx) * .3; h.vz += (real.z - h.vz) * .3; }
    h.x = o.x; h.z = o.z; const g = (cap ? land.tomb.cap(h.x, h.z) : null) ?? ground(h.x, h.z, h.y);
    if (h.air) {
      const lid = traps ? land.lid(h.x, h.z) : Infinity, below = h.y < lid;
      h.vy -= JUMP.gravity * STEP; h.y += h.vy * STEP;
      if (below && h.y > lid - TRAPS.head) { h.y = lid - TRAPS.head; h.vy = Math.min(0, h.vy); }
      h.top = Math.max(h.top, h.y); if (h.y <= g && h.vy <= 0) { h.y = g; h.air = false; const twice = h.leaps > 0, drop = h.top - h.y; h.leaps = 0; const metres = Math.max(0, drop - 6.5), harm = Math.round(metres * (strong() ? GROWN.falls : 11)), light = harm < GROWN.light * max.hp && harm < h.hp && strong(); say('landed', metres && strong() ? { drop, harm, saved: Math.round(metres * 11) - harm } : { drop }); if (h.clip === 'plunge') plungeLands(twice ? Math.min(drop, h.peak - h.y) : drop, twice); h.over = false; if (twice) delete h.peak; if (metres && light) { if (!w.harmless) h.hp -= harm; unhurt = 0; if (!['hurt', 'plunged', 'floored'].includes(h.clip)) go('sunk'); } else if (drop > 6.5 && h.hp > 0) { const damage = harm; h.safe = 0; const k = { x: h.x - Math.sin(h.face), z: h.z - Math.cos(h.face) }; wound(damage, k); if (tries.body && h.clip === 'hurt') go('crash'); } else if (!['hurt', 'death', 'plunged', 'floored', 'gives', 'bleeds', 'sets'].includes(h.clip)) go(drop > JUMP.land || Math.hypot(h.vx, h.vz) < 1 ? 'land' : 'move'); h.vy = 0; traps?.landed(); } }
    else if (h.y - g > .55) { h.air = true; h.vy = 0; h.top = h.y; } else { h.y = g; const firm = steepAt(h) < .7 && g > .2; if (stranded(h, firm)) ashore(h); else if (caught(h)) ashore(h, true); else if (firm) { w.dry.x = h.x; w.dry.y = h.y; w.dry.z = h.z; } }
  }
  // Since his feet got wet. from: the last dry ground he could walk out to. at: where he last looked for a way out. t: how long in all he has pushed for land in vain since he last had one.
  let adrift = null;
  function stranded(h, firm) {
    if (!adrift) { if (h.y <= .2) adrift = { from: { ...w.dry }, at: { x: h.x, z: h.z }, t: 0 }; return false; }
    const on = Math.hypot(h.x - adrift.at.x, h.z - adrift.at.z); if (on > 15) { adrift = null; return false; }   // no leap goes so far: somebody set him down elsewhere
    const vain = h.speed < SEA.still && forLand(h) && (adrift.t += STEP) >= SEA.stuck; if (!vain && on < SEA.step) return false;
    adrift.at = { x: h.x, z: h.z }; const out = wayOut(h);
    if (out) { if (firm) adrift = null; else Object.assign(adrift, { from: out, t: 0 }); return false; }
    if (vain) adrift.t = 0; return vain && h.y < SEA.high;
  }
  function forLand(h) {
    const { x, z } = w.input, l = Math.hypot(x, z), dx = adrift.from.x - h.x, dz = adrift.from.z - h.z, back = (x * dx + z * dz) / (l * Math.hypot(dx, dz) || 1), most = WALKABLE + SEA.eases * bears(h.y);
    return l > .2 && h.hp > 0 && back > SEA.away && (back > SEA.back || [.5, 1, 1.5].some(d => land.height(h.x + x / l * d, h.z + z / l * d) - h.y > most * d));
  }
  // The way out on foot, by steps of half a metre: no deeper than he wades, no steeper than he climbs, and from a flank he cannot stand on only down it. The dry spot it leads to, or null. A pocket at a cliff's foot has few steps, and a beach is soon found.
  const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function wayOut(h) {
    const c = .5, most = y => WALKABLE + SEA.eases * bears(y), seen = new Set([0]), list = [{ i: 0, j: 0, y: h.y, steep: land.steep(h.x, h.z) }]; let dry = 0;
    for (const o of list) for (const [u, v] of ROUND) {
      const i = o.i + u, j = o.j + v, key = i * 1000 + j; if (seen.has(key) || Math.abs(i) > 120 || Math.abs(j) > 120) continue;
      const x = h.x + i * c, z = h.z + j * c, y = land.height(x, z), up = (y - o.y) / (c * Math.hypot(u, v)); if (y < SEA.deep || o.steep > most(o.y) + .2 && -up < o.steep / 2) continue;
      const steep = land.steep(x, z); if (up > 0 && Math.max(up, steep) > most(y) + .1 || land.push({ x, z }, .38, y)) continue;
      seen.add(key); list.push({ i, j, y, steep }); if (y > .5 && steep < .7 && (dry += c * c) > SEA.land) return { x, y, z };
    }
    return null;
  }
  // Held on dry land: a notch between flanks too steep to walk, or between one and a stone; from such ground he does not leap either. Has he pushed in vain to three sides of four, half a second and more each,
  // without getting two steps away, he stands again where he last stood firm. pinned: where he is held, and how long he has pushed in vain to each side.
  let pinned = null;
  function caught(h) {
    if (h.y <= .2 || steepAt(h) < WALKABLE || onFloor(h) || onCap(h)) { pinned = null; return false; }
    if (!pinned || Math.hypot(h.x - pinned.x, h.z - pinned.z) > 2.5) pinned = { x: h.x, z: h.z, sides: [0, 0, 0, 0] };
    const { x, z } = w.input; if (h.hp <= 0 || h.speed >= SEA.still || Math.hypot(x, z) <= .2) return false;
    pinned.sides[Math.abs(x) > Math.abs(z) ? x > 0 ? 0 : 1 : z > 0 ? 2 : 3] += STEP; if (pinned.sides.filter(t => t > .6).length < 3) return false; pinned = null; return true;
  }
  function ashore(h, dry) { const d = adrift?.from ?? w.dry, y = d.y ?? land.height(d.x, d.z), up = y - h.y; Object.assign(h, { x: d.x, y, z: d.z, vx: 0, vz: 0, top: y }); adrift = null; giant.swept(); say('ashore', { x: d.x, y, z: d.z, up, dry: !!dry }); }

  // Falling past a wall top or being shoved can put feet inside stone.
  // Check neighbours after each push. In a pinched corner keep the last clear footing.
  function clearStone(h, x, z) {
    const p = { x: h.x, z: h.z };
    if (!land.push(p, .38 - 1e-8, h.y)) return;
    const free = (x, z) => !land.push({ x, z }, .3799, h.y);
    if (!free(p.x, p.z)) {
      if (free(x, z)) { p.x = x; p.z = z; }
      else {
        // A descent can close both sides of a wedge at once. Try the
        // nearest exits first, in a fixed order for replays.
        search: for (let r = .05; r <= 2; r += .05) for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8;
          p.x = h.x + r * Math.cos(a); p.z = h.z + r * Math.sin(a);
          land.push(p, .38, h.y);
          if (free(p.x, p.z)) break search;
        }
      }
    }
    const cap = onCap(h) ? land.tomb.cap(p.x, p.z) : null;
    h.x = p.x; h.z = p.z;
    h.y = Math.max(h.y, cap ?? land.height(p.x, p.z));
  }

  // Full when a sweep or a ring went by under him in this jump, or when he came from high up: the second leap adds no depth of its own (jump, jump, strike won every fight), but gives the blow the weight of a heavy one.
  function plungeLands(drop, twice) {
    const full = hero.over || drop >= PLUNGE.deep - 1e-6;
    go('plunged');
    if (!full) { strike(twice ? SANDALS : MOVES.plunge, 'plunge'); return; }
    const damage = Math.min(PLUNGE.most, FULL.plunge.damage + PLUNGE.more * Math.max(0, drop - PLUNGE.deep));
    strike({ ...FULL.plunge, damage, poseidon: hero.over ? own.gods.poseidon : 0 }, 'plunge', true);
  }

  /* ---------- altars, gifts, what is near ---------- */
  const within = (b, p, m) => p.x > b.x0 && p.x < b.x1 - m && p.z > b.z0 + m && p.z < b.z1 - m;
  function look() {
    w.near = null; if (hero.hp <= 0 || hero.clip === 'rest') return; let best = 3; for (const a of ALTARS) { const d = Math.hypot(a.x - hero.x, a.z - hero.z); if (d < best) { best = d; w.near = { what: 'altar', ...a }; } } for (const g of w.gifts) { const d = Math.hypot(g.x - hero.x, g.z - hero.z); if (d < best - .2 && Math.abs(g.y - hero.y) < 2) { best = d; w.near = { what: 'gift', ...g }; } }
    for (const i of w.items) { const d = Math.hypot(i.x - hero.x, i.z - hero.z); if (d < 1.6 && d < best && Math.abs(i.y - hero.y) < 2) { best = d; w.near = { what: 'item', ...i }; } }   // the net on the beach: E within 1.6 m
    for (const p of w.people) { const d = p.away && !(p.away === 'beside' && own.story.includes('asked')) ? 99 : Math.hypot(p.x - hero.x, p.z - hero.z); if (d < TALK.near && d < best && Math.abs(p.y - hero.y) < TALK.high && land.clear(p.x, p.z, hero.x, hero.z, Math.max(p.y, hero.y) + 1)) { best = d; w.near = { what: 'person', id: p.id, name: p.name, x: p.x, y: p.y, z: p.z }; } }
    if (w.near?.what === 'altar' && quests.lays(w.near.id)) w.near.lay = true;   // E here lays the honey cake (and rests, as always)
    if (own.felled?.nail < 1 && !w.near) { const p = nailAt(); if (p) w.near = { what: 'nail', id: 'nail', name: 'golden nail', x: p.x, y: p.y, z: p.z, late: p.late }; }
    if (heave && !w.near) w.near = heave.offers();
    if (tries.crew) { const man = crew.offers(); if (man && (man.knees || !w.near)) w.near = man; if (!w.near) w.near = vein.offers() ?? shore.offers(); }   // a man on his knees before everything else: he does not wait long
    const t = w.trainer; if (t && t.mode !== 'gripped') { const d = far(t); if (d < LESSON.near && (!w.near || d < best) && Math.abs(t.y - hero.y) < 1.5) w.near = { what: 'trainer', id: 'trainer', name: 'bronze man', x: t.x, y: t.y, z: t.z }; }
    if (w.tells) w.near = null;   // while two talk by the fire E turns their line, and nothing else (shore.js)
    if (own.lost && Math.hypot(own.lost.x - hero.x, own.lost.z - hero.z) < (own.felled ? 2.2 : 1.6) && !(Math.abs(own.lost.y - hero.y) >= 2)) { own.kleos += own.lost.kleos; say('regained', { kleos: own.lost.kleos }); own.lost = null; }
    const mound = land.tomb?.place;
    // Found on the levelled ground before the cut or in the cut, never from the hill beside it. Its name stands for a shorter time than other places': it is gone before the threshold, where the first trap wants his eyes.
    if (mound && !hero.air && !own.found.includes(mound.id) && (within(TOMB.forecourt, hero, .5) || within(TOMB.dromos, hero, 0)) && Math.abs(hero.y - land.height(hero.x, hero.z)) < .05) {
      own.found.push(mound.id); say('found', { id: mound.id, name: mound.name, seconds: 2 });
    }
    if (w.tick % 20 === 0) for (const p of PLACES) if (p.r && !own.found.includes(p.id) && Math.hypot(p.x - hero.x, p.z - hero.z) < p.r) { own.found.push(p.id); say('found', { id: p.id, name: p.name }); }
  }
  function use(n, moves) {
    if (n.what === 'nail') return;   // a blow's press draws it (attack)
    if (n.what === 'stone' || n.what === 'lamp') { heave.takes(n, moves); return; }
    if (n.what === 'man') { crew.takes(n); return; } if (n.what === 'vein') { vein.takes(n); return; } if (n.what === 'ship' || n.what === 'guest') { shore.takes(n); return; }
    hero.face = Math.atan2(n.x - hero.x, n.z - hero.z);
    if (n.what === 'trainer') { w.lesson(); return; }   // E: a lesson, or the next one
    if (n.what === 'person') { quests.talk(n.id); return; }   // a talk, or in danger not now
    if (n.what === 'item') { if (quests.take(n.id)) go('interact'); return; }
    if (n.what === 'gift') { go('interact'); own.gifts.push(n.id); w.gifts = w.gifts.filter(g => g.id !== n.id); if (n.kind === 'flask') hero.flasks++; if (n.kind === 'bolt') hero.favour = max.favour; say('gift', { name: n.name, text: n.text, kind: n.kind, x: n.x, y: n.y, z: n.z }); return; }
    if (w.danger > 0) { say('not-now'); return; }
    quests.rested(n.id);   // the honey cake is laid on the altar it is for
    const first = !own.lit.includes(n.id); if (first) own.lit.push(n.id); own.altar = n.id; go('rest'); w.resting = n.id; hero.hp = max.hp; hero.stamina = max.stamina; hero.flasks = max.flasks; hero.vx = hero.vz = 0; wakeLand(came === n.id); say('rest', { id: n.id, name: n.name, first });
  }

  /* ---------- the enemies ---------- */
  const seen = f => land.clear(f.x, f.z, hero.x, hero.z, Math.max(f.y, hero.y) + 1);   // no wall between this enemy and the hero
  const ways = createPaths(land, { on: paths, timer }); w.paths = ways;   // w.paths.read(foe): whether he walks a way and its corners; w.paths.cost: what it cost (with a timer)
  const minds = createMinds({ w, land, wakeKing, random, say, seen, meet, loose, hearing: () => own.gods.hermes >= 2 ? quieter : QUIET, lesson: () => w.drill, end: () => end(), paths: ways.on ? ways : null, shy: f => tries.rounds && giant.near(f) || tries.crew && rise.near(f), patience: f => vein.patience(f) ?? crew.patience(f), hush: () => tries.crew && crew.first(), bends: f => tries.crew ? vein.bends(f) : null });
  // bleeds: blood he gives is no wound, but what he gave takes its time to come back.
  const bleeds = n => { hero.hp = Math.max(1, hero.hp - n); unhurt = 0; delete hero.surge; };
  const crew = createCrew({ w, own, hero, land, camps, names, say, go, ready, begun, minds, ways, seen, ground, on: () => tries.crew, lets: f => quests.slain(f), onward, bleeds, heel: { turns: f => vein.turns(f), last: f => vein.last(f), deaf: f => vein.deaf(f), night: () => vein.night() } });
  // The night at the giant's heel (vein.js). stands: the nail is home, and he gets up.
  const vein = createVein({ w, own, hero, land, crew, minds, recruit, named: (f, n) => names.set(f, n), nameOf: f => names.get(f), kindOf: n => { const [id, i] = n.split(' '); return camps.find(c => c.id === id)?.foes[+i] ?? 'shade'; }, kills: f => f.hp <= Math.round(FINISH.bare * hurtBy()),
    say, go, ready, begun, bleeds, stands: f => { own.story.push('stands'); say('beat', { id: 'stands' }); rise.begins(f); }, on: () => tries.crew });

  const beasts = createBeasts({ w, land, random, say, meet, slay, earn, might: hurtBy }); w.beasts = beasts;
  // The giant on his rounds (rounds.js). toss: his foot throws the hero as a wound with such a push does, and takes nothing: rounds.js tells of it in its own words. nudge: his standing leg sets him aside, not into a trunk and not over a cliff.
  // Thrown by the giant's foot, or by the ground under it: he lands on his back, unhurt, and gets up.
  function toss(from) {
    if (!wound(0, from, 6, { by: 'foot', kind: 'talos' })) return false; events.pop(); const h = hero, k = FLOOR.throws / Math.hypot(h.vx, h.vz); h.vx *= k; h.vz *= k; h.vy = FLOOR.up; h.safe = FLOOR.time + .1; go('floored'); return true;
  }
  const nudge = (dx, dz) => { const { x, z } = hero, to = { x: x + dx, z: z + dz }, stand = () => { if (!hero.air) hero.y = ground(hero.x, hero.z, hero.y); }; if (!hero.air && brink(hero, to, onCap(hero))) return; hero.x = to.x; hero.z = to.z; land.push(hero, .38, hero.y); stand(); clearStone(hero, x, z); stand(); };
  const giant = createRounds({ w, land, say, talos: KINDS.talos, stomp: GIANT.stomp, parts, toss, nudge, lose: (f, n) => minds.lose(f, n), on: () => tries.rounds });
  const rise = createRise({ w, own, land, say, talos: KINDS.talos, parts, nudge, sole: giant.sole, hidden: giant.hidden, on: () => tries.crew });   // f.risen: he stands again, and is nobody's foe

  // The landing place beside the wreck (shore.js): the red ship, Medon, and Leukon while he is there.
  const shore = createShore({ w, own, land, hero, say, go, ready, begun, nudge, truce: id => crew.truce(id, true), hush: () => crew.hush(), vein, on: () => tries.crew });

  /* ---------- the training man's lessons ---------- */
  // next: undefined for what E does (a lesson, or the next one in LESSON.order), a blow of the order for that lesson, null or false to end it. Answers w.drill.
  w.lesson = next => {
    const t = w.trainer; if (!t || next === null || next === false) { end(); return w.drill; } const now = w.drill?.blow, order = LESSON.order;
    const blow = order.includes(next) ? next : now ? order[(order.indexOf(now) + 1) % order.length] : order[0], of = blow === 'all' ? LESSON.all : LESSON.right;
    w.drill = { on: true, blow, done: 0, of, step: 'on', left: 0, since: w.clock }; t.away = 0; tellLesson({ blow, done: 0, of, chime: false }); return w.drill;
  };
  function end() {
    const d = w.drill, t = w.trainer; if (!d) return; w.drill = null; if (t) { minds.still(t); if (hero.lock === t.id) hero.lock = null; } tellLesson({ blow: null, done: d.done, of: d.of, chime: false });
  }
  // Also heard when a page or a test begins or ends one between two ticks: then with the next tick's events.
  const tellLesson = more => { if (stepping) say('lesson', more); else (pending ??= []).push({ type: 'lesson', ...more }); };
  // A right answer to his blow counts (only a blow of the lesson that runs: one begun before E changed it counts for nothing); at `of` the lesson is done, and the next begins LESSON.next seconds later.
  // Out of his reach before the blow came is right against the bash alone; against the others he went too early, and is told so.
  function taught(b, answer) {
    const d = w.drill, id = b.id; if (!d || d.step !== 'on' || !answer || d.blow !== 'all' && d.blow !== id || b.t > (w.clock - d.since) * STEP + 1e-6) return;
    if (!LESSON.answers[id]?.includes(answer)) { if (answer === 'far') say('too-early', { blow: id }); return; } d.done++; if (d.done >= d.of) { d.step = 'done'; d.left = LESSON.next; }
    say('lesson', { blow: d.blow, done: d.done, of: d.of, chime: true });
  }

  /* ---------- arrows ---------- */
  // An archer lets go: from his bow, straight at where the hero's chest was when his aim was fixed. book: its booked arrival, kept with the arrow.
  function loose(f, b, book) {
    const x = f.x + Math.sin(f.face) * ARROW.ahead, y = f.y + ARROW.bow, z = f.z + Math.cos(f.face) * ARROW.ahead, dx = b.aimX - x, dy = b.aimY - y, dz = b.aimZ - z, l = Math.hypot(dx, dy, dz) || 1;
    const a = { n: ++w.shot, by: f.id, tier: f.tier, x, y, z, vx: dx / l * b.speed, vy: dy / l * b.speed, vz: dz / l * b.speed, t: 0, gone: 0, lit: false, back: false, met: false, aimY: b.aimY, book,
      damage: b.damage, price: b.price, stops: b.stops, lead: b.lead, reach: b.reach, wide: b.wide, behind: b.behind };
    w.arrows.push(a); if (w.arrows.length > ARROW.most) w.arrows.shift(); say('arrow', { id: f.id, arrow: a.n, x, y, z, vx: a.vx, vy: a.vy, vz: a.vz });
  }
  const archerOf = a => w.foes.find(f => f.id === a.by);
  function stopArrow(a, what, more = {}) { a.done = true; say('arrow-stop', { id: a.by, arrow: a.n, what, x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, ...more }); }
  // Each tick, in the order they were loosed: it moves, gleams LEAD before it would reach him, meets him (as meet() does a spear), a wall, the ground or another foe.
  function flyArrows() {
    for (const a of w.arrows) {
      const ox = a.x, oy = a.y, oz = a.z, v = Math.hypot(a.vx, a.vy, a.vz); a.x += a.vx * STEP; a.y += a.vy * STEP; a.z += a.vz * STEP; a.t += STEP; a.gone += v * STEP;
      const by = archerOf(a), from = by ?? a;
      if (!a.back && !a.met && hero.hp > 0) {
        if (!a.lit) {   // the gleam: time left at the closing speed, toward his chest
          const cx = hero.x - a.x, cy = hero.y + BLOWS.archer.arrow.chest - a.y, cz = hero.z - a.z, left = Math.hypot(cx, cy, cz) || 1, closing = Math.max(1, (a.vx * cx + a.vy * cy + a.vz * cz - Math.min(0, hero.vx * cx + hero.vz * cz)) / left);
          if (left / closing <= a.lead + 1e-6) { a.lit = true; say('glint', { id: a.by, kind: 'archer', blow: 'arrow', n: 1, behind: a.behind || outside(w.view ?? hero.face, hero, from, .8), stops: a.stops, x: a.x, y: a.y, z: a.z, arrow: a.n }); }
        }
        const hx = Math.hypot(a.vx, a.vz) || 1, ux = a.vx / hx, uz = a.vz / hx, was = (ox - (wasX ?? hero.x)) * ux + (oz - (wasZ ?? hero.z)) * uz, now = (a.x - hero.x) * ux + (a.z - hero.z) * uz;   // against where he was and is: a man running at it cannot slip through between two ticks
        if (was < 0 && now >= 0) { const u = -was / (now - was), px = ox + (a.x - ox) * u, py = oy + (a.y - oy) * u, pz = oz + (a.z - oz) * u; if (reachHero(a, px, py, pz, by)) continue; }
      }
      if (a.done) continue;
      if (land.blocked(a.x, a.z, a.y, { all: true })) {   // any solid at its height, a trunk as well as a wall: it stops at the face it met
        let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const u = (lo + hi) / 2; if (land.blocked(ox + (a.x - ox) * u, oz + (a.z - oz) * u, oy + (a.y - oy) * u, { all: true })) hi = u; else lo = u; }
        a.x = ox + (a.x - ox) * lo; a.y = oy + (a.y - oy) * lo; a.z = oz + (a.z - oz) * lo; if (!a.met) say('miss', { id: a.by, blow: 'arrow', how: 'cover' }); if (by && !a.back) by.wood = w.clock + ARCHER.wood; stopArrow(a, 'wall'); continue; }
      if (a.y <= ground(a.x, a.z, a.y + .5)) { if (!a.met && !a.back) say('miss', { id: a.by, blow: 'arrow', how: 'cover' }); stopArrow(a, 'ground'); continue; }
      const struck = bodyIn(a, ox, oz); if (struck) {
        if (!a.met && !a.back) say('miss', { id: a.by, blow: 'arrow', how: 'cover' }); stopArrow(a, 'foe', { foe: struck.id });
        if (a.back) harm(struck, { damage: BLOWS.archer.arrow.backDamage, balance: BLOWS.archer.arrow.backBalance, push: 2, stop: 6, guarded: 'heavy', flinch: true }, 'arrow', { from: { x: ox, z: oz } });
        continue;
      }
      if (a.gone > a.reach) stopArrow(a, 'far');
    }
    w.arrows = w.arrows.filter(a => !a.done);
  }
  let wasX = null, wasZ = null, rolled = 0;   // where he stood at the end of the last tick, for the arrows; until when he is set aside gently after a roll
  // The first foe whose body the arrow passed through in this tick (a forward one never meets its own archer).
  function bodyIn(a, ox, oz) {
    const dx = a.x - ox, dz = a.z - oz, l2 = dx * dx + dz * dz || 1e-9; let best = null, at = 2;
    for (const f of w.foes) {
      if (great(f) || f.mode === 'dead' || f.mode === 'asleep' || spared(f) || !a.back && f.id === a.by) continue; const h = a.y - f.y; if (h < 0 || h > ARROW.body) continue;
      const u = clamp(((f.x - ox) * dx + (f.z - oz) * dz) / l2); if (Math.hypot(ox + dx * u - f.x, oz + dz * u - f.z) < KINDS[f.kind].size && u < at) { at = u; best = f; }
    }
    return best;
  }
  // It crosses the plane of his chest at p: past him, under or over him, while he is safe, on his shield, or home. Answers true when the arrow is spent.
  function reachHero(a, px, py, pz, by) {
    const h = hero; a.met = true; a.book = null; const side = Math.hypot(px - h.x, pz - h.z), up = py - h.y, pseudo = { x: h.x - a.vx, z: h.z - a.vz, kind: 'archer' }, rolling = h.clip === 'roll' || h.clip === 'backstep' || h.safe > 0 && h.safeBy === 'roll';
    if (w.resting) return false; say('foe-swing', { id: a.by, kind: 'archer', blow: 'arrow', x: px, y: py, z: pz });
    const why = side > a.wide ? 'side' : up < ARROW.feet ? 'jump' : up > ARROW.head ? 'far' : '';
    if (why || h.safe > 0) { const how = why === 'side' && rolling ? 'roll' : why || (rolling ? 'roll' : 'safe'); say('miss', { id: a.by, blow: 'arrow', how }); if (how === 'roll' || how === 'side') slipped(how, by); return false; }
    const b = { id: 'arrow', stops: a.stops, price: a.price }, how = shieldMeets(pseudo, b, { id: a.by, slide: ARROW.slide });
    if (how === 'turned') {   // back along its way, at the archer's chest as he stands now
      const t = by && by.mode !== 'dead' ? { x: by.x, y: by.y + BLOWS.archer.arrow.chest, z: by.z } : { x: px - a.vx, y: py - a.vy, z: pz - a.vz }, dx = t.x - px, dy = t.y - py, dz = t.z - pz, l = Math.hypot(dx, dy, dz) || 1, v = BLOWS.archer.arrow.backSpeed;
      Object.assign(a, { x: px, y: py, z: pz, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, back: true, gone: 0 }); return true;
    }
    if (how === 'block') { stopArrow(a, 'shield'); return true; }
    if (wound(a.damage, pseudo, 0, { by: 'arrow', kind: 'archer' })) { stopArrow(a, 'hero'); return true; }
    return false;
  }
  function moveGiant(f) {
    if (f.risen) { rise.step(f); return; } if (tries.rounds && giant.lead(f)) return;
    const dx = hero.x - f.x, dz = hero.z - f.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz), off = angle(to - f.face), k = KINDS.talos, p = place('watch'), out = Math.hypot(hero.x - p.x, hero.z - p.z), went = f.speed; f.t += STEP; f.flash -= STEP; f.speed = 0; const old = f.t - STEP, mode = m => { f.mode = m; f.t = 0; f.landed = false; };
    // So much bronze gathers speed and has to be braked (MASS, metres a second in a second; until 22 Dec he went and stood within a tick). His stride keeps time with the ground. Out of standing he sets off with the foot on the side he turns to: the stride begins where that one is lifted and the other bears him (talos.js, pose).
    const MASS = { go: 3.6, stop: 5.5, strike: 11, spin: 3.2 }, stride = v => { f.speed = v; f.x += Math.sin(f.face) * v * STEP; f.z += Math.cos(f.face) * v * STEP; const was = f.beat; f.beat = (f.beat + STEP * v / k.speed) % 2.4; if (was < 1.2 && f.beat >= 1.2 || f.beat < was) say('giant-step', { x: f.x, z: f.z, ...(tries.rounds ? giant.sole(f) : {}) }); };
    const walk = (a, most = .8) => { const t = clamp(angle(a - f.face), -most * STEP, most * STEP); if (went < .05) f.beat = t > 0 ? 1.8 : .6; f.face += t; f.turning = f.spin = t / STEP; stride(Math.min(k.speed, went + MASS.go * STEP)); };
    const spin = v => { f.spin = (f.spin || 0) + clamp(v - (f.spin || 0), -MASS.spin * STEP, MASS.spin * STEP); f.face += f.spin * STEP; f.turning = f.spin; };
    const local = (x, z) => { const c = Math.cos(f.face), n = Math.sin(f.face); return { x: f.x + x * c + z * n, z: f.z - x * n + z * c }; }; f.turning = 0;
    if (f.mode === 'patrol') {   // he walks round and round his post, so he can be seen from afar
      const a = Math.atan2(f.x - f.home.x, f.z - f.home.z), r = Math.hypot(f.x - f.home.x, f.z - f.home.z); walk(a + Math.PI / 2 + clamp((r - 30) * .06, -.8, .8)); f.aware = false; f.strain = 0; if (f.hp < k.hp) f.hp = Math.min(k.hp, f.hp + 200 * STEP); if (hero.hp > 0 && !w.resting && d < k.sight && out < 60) { f.aware = true; mode('wake'); say('giant-wakes', { name: k.name }); }
    } else if (f.mode === 'wake') { f.face = turn(f.face, to, .9 * STEP); if (f.t > 2.6) { mode('hunt'); f.pause = .4; } }
    else if (f.mode === 'hunt') {
      if (hero.hp <= 0 || out > 61) { mode('patrol'); f.speed = went; return; }   /* out of his reach (held within 52 m of his post, he strikes within 8.4 m): he gives up and walks his rounds again */ f.pause -= STEP; const by = side => { const p = local(GIANT.stomp.x * side, GIANT.stomp.z); return Math.hypot(hero.x - p.x, hero.z - p.z); }, side = by(-1) < by(1) ? -1 : 1, near = by(side);
      if (f.pause <= 0) { const r = random(); let m = null; if (near < 3 && r < .75) m = 'stomp'; else if (d < 5 && off > .05 && off < 1.5 && r < .7) m = 'kick'; else if (d > 3.2 && d < 8.4 && Math.abs(off) < .7) m = r < .5 && d > 3.8 && d < 6.6 ? 'sweep' : 'slam'; else if (d < 3.4) m = 'stomp'; if (m) { mode(m); if (m === 'stomp') f.side = side; say('giant-warn', { move: m, side: m === 'stomp' ? side : 1 }); f.speed = went; return; } }
      // He comes up until he will stand 5.2 m off. Nearer, or with his man far round to the side, he turns on the spot, foot after foot, until he faces him.
      if (d - went * went / 2 / MASS.stop > (went > .05 ? 5.2 : 5.6) && !(Math.abs(off) > 1.2 && d < 7)) walk(to, 1.0); else { f.turns = Math.abs(off) > (f.turns ? .1 : .5); spin(f.turns ? clamp(off * 2.4, -1.05, 1.05) : 0); }
    } else if (f.mode === 'kneel') { if (f.t > 4.5) { mode('hunt'); f.pause = .5; f.strain = 0; } }
    else if (GIANT[f.mode]) {
      if (f.mode === 'kick' && old < GIANT.kick.at - LEAD && f.t >= GIANT.kick.at - LEAD) { const c = local(GIANT.kick.x, GIANT.kick.z); say('glint', { id: f.id, kind: 'talos', blow: 'kick', n: 1, behind: false, stops: KICK.stops, x: c.x, y: ground(c.x, c.z) + 1, z: c.z }); }   // the one blow of his a shield can meet
      const g = GIANT[f.mode], s = f.t < (g.at || g.from) * .6 ? clamp(off, -.75 * STEP, .75 * STEP) : 0; f.face += s; f.spin = s / STEP;
      if (g.at && old < g.at && f.t >= g.at) { const c = local(f.mode === 'stomp' ? g.x * (f.side ?? 1) : g.x, g.z); say('slam', { x: c.x, y: ground(c.x, c.z), z: c.z, big: f.mode === 'slam', r: g.r }); if (Math.hypot(hero.x - c.x, hero.z - c.z) < g.r && hero.y - f.y < 2.5) { const how = f.mode === 'kick' && hero.safe <= 0 && hero.hp > 0 ? shieldMeets(f, { id: 'kick', ...KICK }, { id: f.id, slide: KICK.slide }) : null; if (how === 'turned') strain(f, KICK.strain); if (!how) wound(g.damage, c, 8, { by: f.mode, kind: 'talos' }); } if (g.ring) w.rings.push({ x: c.x, z: c.z, r: g.r * .7, far: g.ring, damage: 20, hit: false }); }
      if (g.from && f.t >= g.from && f.t <= g.to && !f.landed) { const a = g.half - (f.t - g.from) / (g.to - g.from) * 2 * g.half; if (d > g.near && d < g.far && Math.abs(off - a) < .25 && hero.y - f.y < 1.1 && wound(g.damage, local(Math.sin(a + .4) * d, Math.cos(a + .4) * d), 9, { by: 'sweep', kind: 'talos' })) f.landed = true; else if (d > g.near && d < g.far && Math.abs(off - a) < .25 && hero.air && hero.y - f.y >= 1.1) hero.over = true; }
      if (f.t >= g.time) { mode('hunt'); f.pause = f.hp < k.hp * .5 ? .35 + random() * .5 : .7 + random() * .8; }
    }
    if (!f.speed && went > .05) stride(Math.max(0, went - (f.mode === 'hunt' ? MASS.stop : MASS.strike) * STEP));   // braking; into a blow he brakes harder
    f.y += clamp(land.height(f.x, f.z) - f.y, -3 * STEP, 3 * STEP);
    const r = Math.hypot(f.x - f.home.x, f.z - f.home.z); if (r > 52) { f.x = f.home.x + (f.x - f.home.x) / r * 52; f.z = f.home.z + (f.z - f.home.z) / r * 52; }
    const chest = f.mode === 'kneel' && f.t > .5 && f.t < 4.1 ? [[0, 2.1, 1.25], [1.3, 3.2, .9], [-1.2, 2.9, .9]].map(([x, z, r]) => { const c = Math.cos(f.face), n = Math.sin(f.face); return { x: f.x + x * c + z * n, z: f.z - x * n + z * c, r }; }) : [];
    if (f.mode !== 'patrol' && hero.clip !== 'roll') for (const p of [...parts(f), ...chest]) { const ax = hero.x - p.x, az = hero.z - p.z, l = Math.hypot(ax, az) || .01, over = Math.min(.1, p.r * .8 + .35 - l); if (over > 0) { hero.x += ax / l * over; hero.z += az / l * over; } }
  }

  // The fallen giant holds him out, a little a tick. Whoever stands in the bronze when it comes to rest walks out freely: it is solid for him once he has stood clear of it.
  // On his knee he is not the same on both sides, his right arm moves with the nail (pull.js), and while he sinks he slides to the place found for him (sinks). His shapes overlap: each is asked twice, or a sprint slips through between two of them, and whoever comes down on him from a leap goes the shortest way out, as one does under whom he sinks.
  function lying(f) {
    const knelt = f.lies === 'knelt' || f.lies === 'bowed', n = own.felled, shapes = knelt ? solidsOf(f.lies, n?.nail ?? 1) : LYING[f.lies] ?? [];
    if (knelt && n && (f.x !== n.x || f.z !== n.z)) { const dx = n.x - f.x, dz = n.z - f.z, k = Math.min(1, KINDS.talos.speed * STEP / Math.hypot(dx, dz)); f.x = k === 1 ? n.x : f.x + dx * k; f.z = k === 1 ? n.z : f.z + dz * k; f.y += clamp(land.height(f.x, f.z) - f.y, -3 * STEP, 3 * STEP); }
    const s = Math.sin(f.face), c = Math.cos(f.face); let inside = false;
    for (let k = knelt ? 2 : 1; k--;) for (const [side, ahead, r, high] of shapes) for (const x of side && !knelt ? [side, -side] : [side]) {
      const dx = hero.x - f.x - x * c - ahead * s, dz = hero.z - f.z + x * s - ahead * c, d = Math.hypot(dx, dz) || .01, over = r + .35 - d; if (over <= 0 || hero.y - f.y > high - .1) continue; inside = true; if (knelt && hero.air) f.firm = false;
      if (f.firm) { const n = Math.min(over, .15); hero.x += dx / d * n; hero.z += dz / d * n; }
    }
    if (knelt && n?.nail === 1 && !(tries.crew && vein.taken())) {   // the nail that lies there
      const p = beside(f, SHED[0], SHED[1]), dx = hero.x - p.x, dz = hero.z - p.z, d = Math.hypot(dx, dz) || .01, over = SHED[2] + .35 - d;
      if (over <= 0) f.shed = true; else if (f.shed && hero.y - f.y < SHED[3] - .1) { const m = Math.min(over, .15); hero.x += dx / d * m; hero.z += dz / d * m; land.push(hero, .38, hero.y); }
    }
    if (inside && knelt && !f.firm && f.t > .5) {   // whoever stands under him as he sinks goes the shortest way out: pushed by each shape alone he would be held between shin and belly
      const dx = hero.x - f.x, dz = hero.z - f.z, x0 = dx * c - dz * s, z0 = dx * s + dz * c, free = (x, z) => (n?.nail === 1 ? [...shapes, SHED] : shapes).every(([u, v, r]) => Math.hypot(x - u, z - v) > r + .36); let far = 9, way = 0;
      for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, u = Math.sin(a), v = Math.cos(a); for (let d = .05; d < far; d += .05) if (free(x0 + u * d, z0 + v * d)) { far = d; way = a; break; } }
      if (far < 9) { const m = Math.min(far, .1); hero.x += Math.sin(way + f.face) * m; hero.z += Math.cos(way + f.face) * m; hero.vx = hero.vz = 0; land.push(hero, .38, hero.y); }
    }
    if (!inside) f.firm = true; else if (f.firm) land.push(hero, .38, hero.y);
  }

  const left = own.here, road = cleanWalk(own.walk); delete own.here; delete own.walk; wakeLand(true); if (!back(left)) { home(); if (saved) hero.favour = 0; }
  if (tries.rounds) giant.begin(road, !saved);
  return Object.assign(w, {
    // Advances one sixtieth of a second and returns what happened, for sound and effects. x and z in the input are directions on the map.
    step(input = { x: 0, z: 0 }) {
      stepping = true; events = pending ?? []; pending = null; w.tick++; w.input = input; w.view = input.view; if (tries.crew && own.held === undefined) holds(); own.hour = tries.crew && (own.held !== undefined || w.sky) ? skyRuns() : (own.hour + STEP / 100 * (tries.dawn ? pace(own.hour) : 1)) % 24;   // one hour passes in 100 seconds, but for chapter two's nights
      if (w.freeze > 0) { w.freeze--; press(input); stepping = false; return events; } w.clock++;
      const oldX = hero.x, oldZ = hero.z;
      look(); input = w.input = quests.before(due(input)); moveHero(input); heave?.tick(); traps?.step(); if (tries.crew) { crew.step(); vein.step(input); shore.step(input); } const close = w.foes.filter(f => Math.hypot(f.x - hero.x, f.z - hero.z) < 70 || f.freed || f.kind === 'talos' || (f.kind === 'king' || f.kind === 'serpent') && f.mode !== 'asleep' || f.mode === 'dead'); ways.tick(w.clock); minds.think(close);
      for (const f of close) if (f.mode === 'dead') { f.t += STEP; f.flash -= STEP; if (f.lies) lying(f); if (f.kind !== 'talos') { f.x += f.vx * STEP; f.z += f.vz * STEP; f.vx *= .9; f.vz *= .9; } } else if (f.kind === 'talos') moveGiant(f); else if (f.kind === 'serpent') beasts.move(f); else if (HELD.has(f.mode)) crew.move(f); else if (vein.holds(f)) vein.move(f); else { minds.move(f); if (f.camp === 'heel') vein.clear(f); }
      if (traps) kingsBar();
      w.foes = w.foes.filter(f => f.mode !== 'dead' || great(f) || f.t < .9); const up = close.filter(f => f.mode !== 'dead' && f.mode !== 'asleep' && !great(f)); if (hero.clip === 'roll') rolled = w.clock + 12;
      for (const a of up) {   // bodies do not overlap; the hero and the foe he is finishing are left to their own places; of two on their ways through a door, the one ahead goes first (paths.js). For a fifth of a second after a roll that ended in a foe he is set aside at 9 m/s, not in one tick: it was up to .9 m, and looked like a cut
        for (const b of up) if (a.id < b.id && !a.freed && !b.freed && !(a.camp === 'heel' && b.camp === 'heel')) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, over = KINDS[a.kind].size + KINDS[b.kind].size + .6 - d; if (over > 0) { const p = a.mode === 'gripped' || a === w.trainer ? 0 : b.mode === 'gripped' || b === w.trainer ? 1 : a.kind === 'king' && a.mode === 'idle' ? 0 : b.kind === 'king' && b.mode === 'idle' ? 1 : ways.first(a, b); if (p) minds.put(a, a.x - dx / d * over * p, a.z - dz / d * over * p); if (p < 1) minds.put(b, b.x + dx / d * over * (1 - p), b.z + dz / d * over * (1 - p)); } }
        const dx = hero.x - a.x, dz = hero.z - a.z, d = Math.hypot(dx, dz) || .01, over = Math.min(rolled > w.clock ? .15 : 9, KINDS[a.kind].size + .35 - d); if (over > 0 && hero.clip !== 'roll' && hero.clip !== 'bleeds' && hero.clip !== 'sets' && Math.abs(a.y - hero.y) < 1.8) { if (hero.clip !== 'finish') { hero.x += dx / d * over; hero.z += dz / d * over; } else if (a.id !== hero.finish?.id && a !== w.trainer) minds.put(a, a.x - dx / d * over, a.z - dz / d * over); }
      }
      if (traps && within(TOMB.window, hero, 0)) clearStone(hero, oldX, oldZ);
      for (const r of w.rings) { const was = r.r; r.r += 11 * STEP; const d = Math.hypot(hero.x - r.x, hero.z - r.z); if (!r.hit && !r.under && d >= was - .3 && d < r.r + .3) { if (hero.y - land.height(hero.x, hero.z) < .35) { r.hit = true; wound(r.damage, r, 4, { by: 'ring', kind: 'talos' }); } else { r.under = true; if (hero.air) { hero.over = true; answered('jump', 'jumped'); } } } } w.rings = w.rings.filter(r => r.r < r.far);
      if (w.arrows.length) flyArrows(); wasX = hero.x; wasZ = hero.z;
      if (w.drill?.step === 'done' && (w.drill.left -= STEP) <= 1e-9) { if (w.drill.blow === 'all') end(); else w.lesson(); }   // after all three together the course is over
      w.danger = w.foes.some(f => f.aware && f !== w.trainer && f.mode !== 'dead' && far(f) < (f.kind === 'talos' ? 60 : f.kind === 'serpent' ? FOES.serpent.lost : 26)) ? 1 : 0; if (tries.body) mends(); if (came && !w.resting) { const a = ALTARS.find(a => a.id === came); if (!(Math.hypot(hero.x - a.x, hero.z - a.z) < NEARBY)) came = null; } quests.after(events); stepping = false; return events;
    },
    // Standing up from an altar, and what can be done while kneeling there.
    rise() { w.resting = null; if (hero.clip === 'rest') { hero.safe = 1; hero.safeBy = 'arrive'; go('idle'); } },
    grow(stat) { const cost = price(own.level); if (!w.resting || own.kleos < cost || !(stat in own.stats)) return false; own.kleos -= cost; own.level++; own.stats[stat]++; hero.hp = max.hp; hero.stamina = max.stamina; return true; },
    // Where the smoke of an altar can take him: to every altar he has lit, and once his body has changed to the one beside the great stone, until he has what lies under it.
    reaches,
    journey(id) { if (!w.resting || !reaches(id)) return false; const spared = came === w.resting; own.altar = id; w.resting = null; wakeLand(spared); home(); onKnees(); say('return'); return true; },
    // From the pause page: back to the last altar he rested at (or where the journey began), his kleos kept. The way out of every pit and cliff foot he can fall into but not climb out of.
    // Not with a foe after him, and not out of a fall that will hurt him. The land fills again, as after a rest. As with journey() the page brings the camera after him.
    // While whom he finished stays down it changes only his place: with full health and a full flask for nothing it was better than any altar.
    goHome() { if (w.danger > 0 || w.resting || hero.hp <= 0 || hero.air && hero.top - ground(hero.x, hero.z, hero.y) > 6.5) return false; const { hp, flasks } = hero; wakeLand(true); home(); if (tries.stays) { Object.assign(hero, { hp, flasks }); came = null; } onKnees(); say('return'); return true; },
    // The switches of the pause page (tries, above; whom he finished is forgotten only at the next fall or rest with the rule off, so a look at the switch costs nothing), and with `dawn`, at an altar: he rests until the morning, or until nightfall.
    trying(o = {}) { if ('stays' in o) tries.stays = !!o.stays; if ('dawn' in o) tries.dawn = !!o.dawn; if ('body' in o) { tries.body = !!o.body; w.mends = false; delete hero.surge; } if ('rounds' in o) { tries.rounds = !!o.rounds; if (!tries.rounds) giant.home(); } if ('crew' in o) { tries.crew = !!o.crew; if (!tries.crew) shore.step(); } return { ...tries }; },
    // Behind the title and the cards of a new journey: so many sixtieths of a second in which the giant alone goes on with his walk on the ridge. Answers how many he took: none in a journey that has begun.
    stroll(n) { if (!tries.rounds) return 0; events = []; return giant.stroll(n); }, rounds: giant,
    // night: a yes or no, or in chapter two the hour itself.
    until(night) { const hour = tries.crew && Number.isFinite(night) ? clamp(night, 0, 23.99) : null; if (!w.resting || !tries.dawn && hour === null) return false; if (tries.crew && own.held !== undefined) { if (!own.story.includes('dark') || (hour === null ? night : hour < 5 || hour >= 19)) return false; morning(); } own.hour = hour ?? (night ? 19.4 : 6.7); return true; },
    // The page tells the story in a person's play: the giant who has just fallen stays on his knee, the nail in his heel, until the hero has drawn it out. Nobody says so for a bot, a test or a visit from before, and then he falls as he always did.
    // how: said again when his words are over ('bowed'), so that he lies there after a reload too.
    yields(id, how) {
      const f = w.foes.find(f => f.id === id && f.kind === 'talos' && f.mode === 'dead' && f.kept); if (!f) return false;
      if (how) { if (how !== 'bowed' || own.felled?.nail !== 1) return false; f.lies = own.felled.lies = how; return true; }
      if (own.felled) return false; const p = sinks(f); f.lies = 'knelt'; delete f.firm; own.felled = { x: p.x, z: p.z, face: f.face, lies: 'knelt', nail: 0 }; return true;
    },
    // A story beat or a hint is kept only once.
    tell(id) { if (!(BEATS.includes(id) || tries.crew && BEATS_TWO.includes(id)) || own.story.includes(id) || id === 'shore' && !own.story.includes('stands') || id === 'asked' && !own.story.includes('shore') && !own.story.includes('lies')) return false; own.story.push(id); if (id === 'fire') holds(); if (id === 'dark') { if (!(own.hour < 5)) own.held = NIGHT.heel; else own.held = own.hour; vein.gather(); } if (id === 'shore') { delete own.held; w.sky = { to: NIGHT.light, rate: NIGHT.dawns }; } if (id === 'words' && tries.body && own.slain.includes('talos') && hero.hp > 0 && hero.hp < max.hp) hero.surge = GROWN.surge; return true; },
    learn(id) { if (own.learned.includes(id)) return false; own.learned.push(id); return true; },
    // For tests and the page's hooks: foes before the hero, the turns in use, the contacts booked (in ticks of w.clock), the tier of a camp now.
    offer, take, setPowers, setDeeds,
    setTomb, practiceKing, setGiant, setBeast, practiceBeast, beast: () => w.foes.find(f => f.kind === 'serpent') ?? null, ground, muster, points: () => minds.points(), snags: () => minds.snags(), booked: () => w.foes.flatMap(f => (f.book || []).map(b => ({ id: f.id, kind: f.kind, blow: f.blow?.id, from: b.from, to: b.to }))), tierOf, phase,
    // One number for everything the play depends on, unrounded: two runs from the same seed and the same inputs must agree at every tick. What the page alone writes (marks, hints) is left out, and the count of his falls to the giant. without: the id of a foe to leave out (-3: is everything else as it would be without the serpent?).
    print(without = null) {
      let a = 0x811c9dc5, b = 0x9e3779b9; const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer), eat = n => { a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ a ^ n >>> 7, 0x85ebca6b) >>> 0; };
      const walk = v => { if (typeof v === 'number') { f64[0] = v === 0 ? 0 : v; eat(u32[0]); eat(u32[1]); } else if (typeof v === 'string') for (let i = 0; i < v.length; i++) eat(v.charCodeAt(i) + 7); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k]); else eat(v === true ? 3 : v === false ? 5 : 11); };
      if (tries.stays || tries.dawn) walk([{ stays: tries.stays, dawn: tries.dawn }]); if (tries.stays) walk([own.ended ?? null, came]); if (tries.body) walk([tries.body, unhurt, !own.felled || own.story.includes('words')]); if (tries.rounds) walk([tries.rounds, ...giant.tells()]); if (w.stone?.angle) walk([w.stone]); if (tries.crew) walk([tries.crew, own.story, own.hour, vein.read()]);
      const { learned, marks, story, beaten, ended: down, gods: gifts, kin, ...mine } = own; walk([hero, without === null ? w.foes : w.foes.filter(f => f.id !== without), w.arrows, w.shot, w.drill, w.rings, w.habits, w.clock, w.tick, w.freeze, s >>> 0, mine, w.talk, ways.print()]); if (w.tomb) walk(w.tomb);
      if (gods.some(g => gifts[g])) walk([gifts, kin, w.powers]);
      return (a * 2097152 + (b >>> 11)).toString(36);   // the ways add nothing while nobody walks one
    },
    // A shield that is torn now is torn in the save, though a fall or a rest has yet to count it: only in the copy, as a save must change nothing in the play.
    here, save() { const o = JSON.parse(JSON.stringify(own)), all = remains(); if (all.length) o.ended = Object.fromEntries(all.map(m => [m.name, m.torn ? 'bare' : 'dead'])); const road = giant.walk(); if (road) o.walk = road; return o; }, price: () => price(own.level), target, has, land, alive,
    // The village's rules for tests and the page's hooks: set(id, state, early), talk(id) (as E before that person), linesFor(id), end(why).
    quest: quests, crew, vein, risen: rise, shore,
    // The great stone, for tests and the page's hooks: nothing, 'tried', 'over' or 'lamp'.
    setStone: state => heave?.set(state) ?? null, holdStone: n => heave?.holds(n) ?? null, grown, wakes, remains, nameOf: id => names.get(w.foes.find(f => f.id === id)),
    state: () => ({ seconds: +(w.tick * STEP).toFixed(2), kills: w.kills, danger: w.danger, hour: +own.hour.toFixed(2), hero: { x: +hero.x.toFixed(2), y: +hero.y.toFixed(2), z: +hero.z.toFixed(2), hp: hero.hp, stamina: Math.round(hero.stamina), clip: hero.clip, speed: +hero.speed.toFixed(2), lock: hero.lock, flasks: hero.flasks }, own: JSON.parse(JSON.stringify(own)), near: w.near && w.near.name, foes: w.foes.filter(f => far(f) < 40).map(f => ({ id: f.id, kind: f.kind, hp: f.hp, mode: f.mode, x: +f.x.toFixed(1), z: +f.z.toFixed(1) })) }),
  });
}
