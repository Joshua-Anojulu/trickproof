// The fight in numbers. Every number a person would tune is in this file, and nothing here acts by itself:
// rules.js moves the hero, minds.js moves the foes, and both read this. No graphics, no chance, no clock.
// The plain version is docs/FIGHT.md. Seconds, metres and radians. "Contact" is the moment a blow can hurt.
import { Math } from './exact.js';
import { TOMB } from './tomb.js';
import { STEP, MOVES as ARENA, KINDS as ARENA_FOES } from './sim.js';

const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.abs(angle(a - b));

/* ---------- the one sign ---------- */
// The white flash comes this long before a blow reaches him, for every foe and every blow. Longer is easier. By tier of the camp, 0 to 3.
export const LEAD = .45, LEADS = [.50, LEAD, LEAD, LEAD];
export const leadOf = tier => LEADS[tier] ?? LEAD;

/* ---------- the hero's blows ---------- */
// hit: contact. balance: how far it brings a foe to his knees. cost: stamina. reach: to the foe's edge. arc: to each side. speed: how fast he moves until contact.
// stop: ticks of hit-stop. rollUntil and rollFrom: he may roll before the one and after the other. next: the next blow may start. shield: the shield may rise.
// guarded: which row of RAISED it uses on a raised shield. aim: how far he looks for a foe to turn to. flinch: it makes a bronze-shield flinch when he is not in a blow.
// The three strokes and the plain heavy are the approved ones: their timing, damage, reach and hit-stop stay as they are.
const stroke = (move, more) => ({ ...move, speed: 2.2, aim: 3.2, guarded: 'light', rollUntil: move.hit - .09, rollFrom: move.hit + .06, next: move.hit + .09, shield: move.hit + .09, ...more });
export const MOVES = {
  attack1: stroke(ARENA.attack1, { balance: 8, cost: 13 }),
  attack2: stroke(ARENA.attack2, { balance: 8, cost: 13 }),
  attack3: stroke(ARENA.attack3, { balance: 30, cost: 18, shield: .50, flinch: true }),
  // Hits all round. The blow for several foes at once.
  heavy: { time: .95, hit: .55, damage: 62, reach: 2.9, arc: 3.2, push: 11, stop: 9, balance: 22, cost: 30, speed: 2.9, aim: 5, guarded: 'heavy', flinch: true,
    rollUntil: .55 - .30, rollFrom: .55 + .16, next: .55 + .22, shield: .55 + .22 },
  // With the shield: opens a foe who hides behind his.
  shove: { time: .55, hit: .25, damage: 8, reach: 1.5, arc: .9, push: 5, stop: 4, balance: 10, cost: 16, speed: 3, aim: 3.2, guarded: 'shove',
    rollUntil: .16, rollFrom: .31, next: .37, shield: .34 },
  // The fast thrust after a block or a turned blow.
  answer: { time: .60, hit: .24, damage: 40, reach: 2.7, arc: .7, push: 5, stop: 6, balance: 25, cost: 14, speed: 4, aim: 4, guarded: 'light', flinch: true,
    rollUntil: .15, rollFrom: .30, next: .36, shield: .33 },
  // Out of a sprint. still: by then he has slid to a stop.
  lunge: { time: .70, hit: .30, damage: 35, reach: 2.4, arc: .8, push: 8, stop: 6, balance: 20, cost: 20, speed: 8, still: .45, aim: 6, guarded: 'light', flinch: true,
    rollUntil: 0, rollFrom: .40, next: .42, shield: .40 },
  // Out of the air. It lands when he lands, so it has no contact time of its own.
  plunge: { time: 9, hit: Infinity, damage: 30, reach: 2.2, arc: 3.2, push: 6, stop: 6, balance: 15, cost: 18, guarded: 'plunge' },
  // On a kneeling or unaware foe. What it does to him is in FINISH.
  finish: { time: 1.15, hit: .50, damage: 0, reach: 2.3, arc: 3.2, push: 7, stop: 10, balance: 0, cost: 0 },
};
// The same blows at full strength. The full heavy is paid with 10 more stamina at the moment it is full.
export const FULL = {
  heavy: { ...MOVES.heavy, damage: 95, balance: 40, push: 13, stop: 11, guarded: 'full' },
  plunge: { ...MOVES.plunge, damage: 60, balance: 50, stop: 8, guarded: 'strong' },
};
// The falling blow after the sandals' second leap, when it is not a full one: the weight of a plain heavy.
export const SANDALS = { ...MOVES.plunge, damage: MOVES.heavy.damage, balance: MOVES.heavy.balance, guarded: 'heavy' };
export const STROKES = ['attack1', 'attack2', 'attack3'];
// Holding the strike button: the next blow is the heavy, begun this far into its clip because his arm is already drawn back.
export const HOLD = { at: .10 };
// Holding the heavy: it waits at `at`, is full after `full`, and lets go by itself after `most`.
export const CHARGE = { at: .38, full: .55, most: 1.2, extra: 10 };
// from: earliest strike after leaving the ground. fall: he comes down at least this fast. deep: a drop this far makes it full, and each metre more adds `more` damage up to `most`.
// roll and rest: when he may roll, and do anything else, after landing (clip `plunged`).
export const PLUNGE = { from: .30, fall: 7, deep: 2, more: 8, most: 80, roll: .35, rest: .45 };
export const LUNGE = { from: 6.5 };   // he must be running faster than this
export const ANSWER = { within: .6 };   // seconds after a block or a turn in which a strike is the answer
export const BOLT = { balance: 40, push: 7 };   // what the lightning does besides its damage

/* ---------- the shield ---------- */
// walk: his speed behind it. refill: stamina a second while it is up. arc: what it covers, to each side. tap: a tap keeps it up this long. near: without a lock he faces a foe this near.
// turn: a blow that arrives this soon after the press is turned. rested: but only if the shield had been down this long before the press, so drumming on the button does not turn blows.
// roll and strike: how soon after a block or a turn he may do so. hit and turned: length of the clips `guardhit` and `turned`.
export const GUARD = { walk: 2.6, refill: 20, arc: 1.2, tap: .30, near: 6, turn: .22, rested: .40, roll: .10, strike: .12, hit: .25, turned: .40, favour: 10 };
// Stamina gone on a block: he reels for `time`, may roll from `roll`, and the shield stays down for `wait`.
export const BROKEN = { time: .9, roll: .60, wait: 1.2 };
export const BACKING = { arc: 2.1, speed: 2.8 };   // locked on a small foe, walking backwards is this slow, so it is no answer to everything
export const SAFE = { wound: .75, string: .45, finish: .25 };   // nothing can hurt him for so long after a wound, after a wound with another blow of the same string coming, after a finisher
export const QUIET = { speed: 2.8, hear: 1.3, loud: 7 };   // a foe who looks elsewhere hears him at `loud`, or only at `hear` when he moves slower than `speed`

export const POWERS = {
  need: { slipped: [15, 45, 110], jumped: [4, 10, 20], turned: [6, 18, 40], blocked: [10, 35, 90] },
  hermes: { lost: [1, 1.5, 2], hear: 1, loud: 5, near: 5 },
  poseidon: { damage: [10, 20, 30], balance: [10, 20, 30], jump: 7 },
  zeus: { near: [3, 5, 5], favour: [12, 14, 16], again: 4, far: 8 },
  hephaestus: { price: [.85, .75, .65], jar: [6, 12, 18], near: 3 },
};

/* ---------- hit-stop for what is not a plain hit, in ticks ---------- */
export const STOPS = { block: 3, deep: 5, deepFrom: 27, turned: 8, broken: 8, clank: 2, opened: 4, kneels: 8, crash: 6, behind: 2, dead: 3 };

/* ---------- balance ---------- */
// A foe whose balance is gone kneels, and one strike finishes him. It comes back at `refill` a second once he has lost none for `wait`.
// flinch: from tier 1 a shade who has drawn back for a blow is not stopped by a light stroke, so striking without looking costs health.
// clank: after a stroke on a raised shield the next one comes this much later. openAgain: an opened foe cannot be opened again for so long. flinch: length, and how often for a bronze-shield.
export const BALANCE = { refill: 12, wait: 4, clank: .25, openAgain: 3, flinch: .38, flinchAgain: 2, after: .1, pushed: .15 };
// Length of what can happen to a foe.
export const LAST = { opened: .9, reel: 1.3, kneel: 2.0, kneelBrute: 2.4, stand: .5, torn: .7, knock: .30, rise: .7, crash: .9 };
// A foe brought to his knees comes to rest about this far from the hero's middle, whatever blow did it: near enough to be finished, far enough to be seen.
export const KNEELS_AT = { shade: 1.9, archer: 1.9, brute: 2.3, king: 2.3, trainer: 2.3, glide: .119 };   // glide: metres he slides for each metre a second he is pushed
export const TORN = 3;   // metres he is thrown when his shield is torn away
// Raised shield: damage is the share that comes through; takes is the balance lost, share the part of the blow's own balance lost. clank and opened: what happens.
export const RAISED = {
  brute: {
    light: { damage: .15, takes: 2, clank: true }, heavy: { damage: .20, takes: 12 }, plunge: { damage: .20, takes: 6 },
    full: { damage: .60, share: 1, opened: true }, shove: { damage: 1, share: 1, opened: true }, strong: { damage: 1, share: 1, through: true },
  },
  shade: {
    light: { damage: .25, takes: 4, clank: true }, heavy: { damage: .50, share: .5 }, plunge: { damage: .50, share: .5 },
    full: { damage: 1, share: 1, opened: true }, shove: { damage: 1, share: 1, opened: true }, strong: { damage: 1, share: 1, through: true },
  },
};
RAISED.king = { ...RAISED.brute, light: { ...RAISED.brute.light, damage: .10 }, heavy: { ...RAISED.brute.heavy, damage: .15, takes: 0 },   // hammering on the tall shield does not keep him off his balance: with a flask that is heard in time, shove and heavy over and over had come to win one fight in four
  full: { ...RAISED.brute.full, damage: .4 }, shove: { damage: 0, takes: 0, clank: true } };
export const RAISED_ARC = 1.05;   // a foe's shield covers this much to each side of his front
export const BEHIND = { arc: 2.3, damage: 1.4, balance: 1.5 };   // a blow from further off his front than arc counts for more

/* ---------- the finisher ---------- */
// near: his edge is this near. tall: height apart. stand and standBrute: how far from the foe's middle the hero stands. slide: he gets there in this time. moved and step: a wall may shift that place
// by `moved` and the ground there may differ by `step`, or the press is a normal blow. standBeast, beast: how far from the dazed serpent's skull, beside it, and what the sword through it does. still: no foe starts a blow in its first seconds. off: an unaware foe must look at least this far away from him.
export const FINISH = { near: 2.3, tall: 1.7, stand: 1.3, standBrute: 1.7, standBeast: 1.05, beast: 240, slide: .18, moved: .5, step: .4, still: .8, off: 1.6, shielded: 70, bare: 110, favour: 22, stamina: 20 };
export const KEPT = 190;   // while he has his shield nothing takes a bronze-shield's health under this, so everybody meets his second act. The first number to turn if he is too quick or too slow.

/* ---------- the foes ---------- */
// hp: health, later from tier 1. points: how much of the turns he uses. ring: where he waits, outside the reach of the heavy blow. follow: how fast he keeps coming before the flash.
// stop: before the flash he comes on until this near. short: nearer than this he does not step, and before the flash he makes room for his spear, at `back` metres a second.
// grows: more health for each tier above 1; harder: by tier, how much more his blows hurt. turned: the balance a turned blow costs him. shieldTier: from this tier he raises his shield while he waits.
// big: body and shield as the bronze-shield's (slide on a block, where he kneels, where the finisher stands, push). never: the training man, who never hurts, never dies and never moves (LESSON).
// (reach, windup, rest, damage come from the arena; the old red wedge still reads reach.)
export const FOES = {
  shade: { ...ARENA_FOES.shade, hp: 70, name: 'Shade', kleos: 40, run: 4.7, sight: 15, later: 84, grows: .5, harder: [1, 1.4, 1.5, 1.6], balance: 40, points: 1, ring: 5.4, follow: 3.5, stop: 1.9, short: 1.55, back: 1.4, turned: 34, shieldTier: 2 },
  brute: { ...ARENA_FOES.brute, tears: true, name: 'Bronze-shield', kleos: 170, run: 3.4, sight: 17, later: 400, grows: 20, harder: [1, 1, 1.05, 1.05], balance: 100, points: 2, ring: 5.8, follow: 3.0, stop: 2.4, short: 2.1, back: 1.2, turned: 45, shieldTier: 0, big: true },
  // A shade with a bow. He keeps his distance (ARCHER) and shoots (ARROW); points 0: the archers have their own single turn. back: how fast he makes room.
  archer: { hp: 45, later: 45, grows: 0, harder: [1, 1, 1.1, 1.2], speed: 2.4, size: .45, reach: 1.3, name: 'Archer', kleos: 60, run: 4.4, sight: 17, balance: 30, points: 0, ring: 10, follow: 0, stop: 1.4, short: 1.0, back: 2.4, turned: 30, shieldTier: 9 },
  // The training man by the Lookout: a bronze automaton on a post. turned 45, as the bronze-shield's now (the spec said 35), so he teaches the true weight.
  trainer: { hp: 240, later: 240, grows: 0, harder: [1, 1, 1, 1], speed: 0, size: .8, reach: 2.5, name: 'Bronze man', kleos: 0, run: 0, sight: 7, balance: 100, points: 0, ring: 0, follow: 0, stop: 2.4, short: 2.1, back: 0, turned: 45,
    shieldTier: 0, big: true, never: true },
};
FOES.king = { ...FOES.brute, name: TOMB.names.king, hp: 460, later: 460, grows: 0, balance: 130, kleos: 450, tears: true, rise: 2, tier: 1,
  speed: 1.5, run: 3, arc: [-1.5, .4], leash: 14, kept: 205, wall: 1.2, wheel: [-2.3, -.5], pivot: 2, recover: .5, armour: .60, poise: .65, cast: 3,
  up: 1.2, down: 1.9, bed: { ...TOMB.bier, y: TOMB.F + TOMB.bier.high, face: Math.PI / 2 }, home: { x: -45.5, z: TOMB.centre.z }, practice: { x: TOMB.stones.x0, z: TOMB.centre.z, face: -Math.PI / 2, again: 3 } };
// The great serpent of the grove (its shape: serpent.js, its mind: beasts.js). great: it has parts, like the giant, and is no small foe: no turns, no ring, no flinching. Its blows are ordinary ones (BLOWS.serpent).
// speed, chase, drift, follow: how fast it glides, when he is further than `low` in serpent.js, while it waits round him, and after him before the flash. look, swift: radians a second its forebody turns after him, and wrenched round for a second bite. ring: it keeps its neck root this far from him.
// wait, angry: seconds between two blows, and the same below half its health. string: how often a strike is followed by a double (angry: more often). front: further off its body's line than this he has circled it.
// body: nearer than this to its body the lash is for him. sees: half the angle before its sleeping head. quiet, heard, loud: it wakes when he walks, runs or sprints this near its lair. lost, out: he is gone when he is this far, or so long outside its leash.
// near: coming home it turns on him again when he is this near. rise, reel, dazed, dead: how long each lasts. struck: a blow while it waits takes so many seconds off its wait. torn: seconds after it has torn free before it strikes. turned: balance a turned strike costs it. first: a blow in its sleep counts so many times, once.
FOES.serpent = { great: true, big: true, name: 'The Drakon of the Grove', hp: 1600, balance: 160, kleos: 900, size: .7, turned: 60, struck: .8, speed: 3.0, chase: 4.2, drift: 1.5, look: 2.4, swift: 6, follow: 2, ring: [4.0, 4.7], wait: [.5, 1.2], angry: [.25, .7],
  string: [.15, .45], front: 1.2, body: 2, sees: .6, quiet: 3.3, heard: 9, loud: 12, seen: 14, lost: 44, out: 4, near: 12, heal: 40, rise: 1.6, reel: 1.3, dazed: 2.6, dead: 2.2, torn: .8, first: 2, practice: { far: 12, again: 6 } };
export const healthOf = (kind, tier) => tier > 0 ? FOES[kind].later + (FOES[kind].grows ?? 0) * (tier - 1) : FOES[kind].hp;

/* ---------- the foes' blows ---------- */
// tier: from which camp on. contact: from the start of the tell (or from the contact before) until it can hurt; at tier 0 `early` instead; `long`: the same with a longer wait, from tier 2.
// from, to: the distance between centres at which it starts. reach: tested as distance - .3. half: to each side. height: feet higher than this are over it. step: metres forward between flash and contact.
// stops: what a shield can do: 'turn' (turned or blocked), 'block' (only blocked), 'none'. price: stamina a block costs. rest: from the last contact until he is ready again.
// weight: how often he chooses it. turn: how fast he turns before the flash, where that is not CARRY.turn (he wrenches round for the next blow of a string). bare: he still uses it without his shield. coil: how long the drawing back takes to see, always the same, so a long wait is not given away.
const SHADE = { reach: 1.7, half: .45, height: 1.9, push: 0, from: 0, coil: .30 }, BRUTE = { reach: 2.5, half: .32, height: 1.9, push: 0, from: 0, coil: .45 };
export const BLOWS = {
  shade: {
    thrust: { ...SHADE, tier: 0, contact: .75, early: .85, to: 2.7, step: 1.8, damage: 12, stops: 'turn', price: 13, rest: .9, weight: 4 },
    held: { ...SHADE, tier: 1, contact: 1.21, long: 1.46, from: 2.0, to: 4.5, step: 3.2, damage: 14, stops: 'turn', price: 15, rest: 1.1, weight: 3 },
    double: { ...SHADE, tier: 2, contact: .75, again: .61, to: 2.7, turn: 6, step: 1.8, stepAgain: .8, damage: 8, stops: 'block', price: 10, rest: 1.0, weight: 3 },
    sweep: { ...SHADE, tier: 2, contact: .86, to: 2.6, reach: 1.9, half: 1.9, height: .6, step: .5, damage: 10, stops: 'block', price: 16, rest: 1.0, weight: 1 },
  },
  brute: {
    thrust: { ...BRUTE, tier: 1, contact: 1.06, to: 3.2, step: 1.6, damage: 32, stops: 'turn', price: 31, rest: 1.15, weight: 4, bare: true },
    second: { ...BRUTE, tier: 1, contact: .61, long: 1.06, to: 9, turn: 6, step: 1.6, damage: 22, stops: 'turn', price: 27, rest: 1.2, weight: 0, bare: true, follows: true },
    sweep: { ...BRUTE, tier: 2, contact: .95, to: 3.0, reach: 2.8, half: 1.9, height: .6, step: .3, damage: 28, stops: 'block', price: 42, rest: 1.15, weight: 1, bare: true },
    bash: { ...BRUTE, tier: 1, contact: .65, to: 2.2, reach: 1.7, half: .7, height: 2.4, step: .6, short: 1.75, damage: 16, push: 5, stops: 'block', price: 50, rest: .9, weight: 0 },
    // runs: he starts to run. speed: how fast. touch: distance between centres at which he hits. past, most: how far he runs. wide: half the width of his way. sure: the flash is never nearer to the hit than LEAD less this.
    rush: { ...BRUTE, tier: 2, contact: .80, runs: .80, from: 5.5, to: 9, speed: 9, touch: 1.8, past: 2.5, most: 11, wide: .9, sure: .1, height: 2.4, step: 0, damage: 38, push: 8, stops: 'none', price: 0, rest: 1.6, weight: 3 },
  },
  // arrow: contact is the loose; draw: the bow's last stretch before it (no flash on the bow: the arrowhead gleams in flight, see ARROW). from, to: he shoots from these distances. reach: how far it flies.
  // speed: metres a second. aim: his aim is fixed so long before the loose. wide: it passes this near his axis to meet him. chest: aimed this high over his feet. fall: straight.
  // back: a turned arrow flies back at backSpeed and does backDamage and backBalance to the first foe in its way. book: the window booked round its likely arrival, in seconds.
  archer: {
    arrow: { tier: 0, contact: 1.10, draw: .30, from: 6.5, to: 16, reach: 22, speed: 14, aim: .10, wide: .45, tall: .9, chest: 1.3, fall: 0, step: 0, damage: 14, push: 0, stops: 'turn', price: 10, rest: 1.6, weight: 1, coil: .30,
      backDamage: 35, backBalance: 30, backSpeed: 14, book: [-.1, .35] },
    swat: { tier: 0, contact: .70, from: 0, to: 1.7, reach: 1.3, half: .8, height: 1.9, step: .2, damage: 6, push: 4, stops: 'block', price: 10, rest: .8, weight: 1, coil: .30 },
  },
};
BLOWS.king = {
  over: { ...BLOWS.brute.thrust, coil: .55, contact: 1.30, to: 4, reach: 3.4, half: .30, step: 1, damage: 21, price: 34, rest: 1.5 },
  thrust: { ...BLOWS.brute.thrust, weight: 2, damage: 28 }, second: BLOWS.brute.second,   // 28, not 32: so a beginner wins one fight in three or four (tools/duel.mjs --king)
  wheel: { ...BLOWS.brute.bash, side: 'shield', slide: 3.5, short: 1.75, turn: 6, overreach: 18, coil: .40, contact: .85, to: 2.9, reach: 2.4, half: 1.4, step: .3, damage: 20, push: 6, price: 45, rest: 1.1, weight: 4 },
};
// The great serpent's. reach is measured from shape.blowFrom (serpent.js): the neck root (strike, double), the place its tail swings about (lash), the place it falls on (rear: all round it). step: how far it may glide in between flash and contact.
// until: before the flash it comes on until he is this near. touch: a roll within touch + 3 of it counts as rolled past. The flash fixes the line of a strike and the place of a rear; the neck stretches as far along that line as he stands, no further than it reaches.
BLOWS.serpent = {
  strike: { contact: 1.00, coil: .40, from: 0, to: 4.9, until: 3.7, reach: 3.6, half: .30, height: 1.9, step: 1.4, damage: 30, push: 4, stops: 'turn', price: 28, slide: 1.1, rest: 1.3, weight: 4 },
  double: { contact: .95, again: .55, coil: .40, from: 0, to: 4.7, until: 3.5, reach: 3.4, half: .30, height: 1.9, step: 1.2, stepAgain: 1.2, damage: 18, push: 3, stops: 'block', price: 18, slide: .7, rest: 1.0, weight: 2 },
  lash: { contact: 1.05, coil: .50, from: 0, to: 4.9, until: 0, reach: 5.0, half: 1.6, height: .6, step: 0, damage: 24, push: 6, stops: 'block', price: 40, slide: 1.6, rest: 1.1, weight: 5 },
  rear: { contact: 1.45, coil: .70, from: 4.3, to: 7.5, until: 4.6, reach: 1.4, half: 4, height: 2.4, step: 2.2, touch: 4, damage: 42, push: 8, stops: 'none', price: 0, rest: 2.0, weight: 2 },
};
BLOWS.trainer = BLOWS.brute;
// The blows whose poses exist (the stand-ins of world.js count). Nobody ever chooses another: take an id out here and it is out of the game.
export const READY = { king: Object.keys(BLOWS.king), serpent: Object.keys(BLOWS.serpent), shade: ['thrust', 'held', 'double', 'sweep'], brute: ['thrust', 'second', 'sweep', 'bash', 'rush'], archer: ['arrow', 'swat'], trainer: ['thrust', 'sweep', 'bash'] };
// What a foe does when nothing else fits.
export const FALLBACK = { king: 'thrust', serpent: 'strike', shade: 'thrust', brute: 'thrust', archer: 'arrow', trainer: 'thrust' };

/* ---------- the archer ---------- */
// near, far: he keeps the hero between these. home: never further than this from his post. steep: no ground steeper than this. swatBack: after a swat he backs so far, running.
// friend: no foe this near his line. look: seconds between searches for a clear line, `sidestep` metres to his left, then right. wait: after his rest, before he draws again.
export const ARCHER = { near: 8, far: 12, home: 6, steep: .8, swatBack: 4, friend: .6, look: .5, sidestep: 2, wood: 300, wait: [.6, 1.2], lower: .8 };   // lower: he rests so long when a friend stepped into his line before the loose. wood: for so many ticks after an arrow of his ended in a wall or a tree he looks for a line clear of trunks too
// Arrows in flight: at most `most`, the oldest dropped. feet, head: the part of him it can meet, over his feet. bow: it leaves the bow so high over the archer's feet and so far ahead of him.
// body: it stops in another foe between his feet and this height. spare: he lowers the bow if, at his aim, the arrow would reach a hero coming on less than LEAD + spare after it leaves. lead: by tier, whether he aims where a runner will be (never: the lead's decision).
export const ARROW = { most: 8, feet: 0, head: 1.9, bow: 1.25, ahead: .4, body: 2.2, slide: .2, spare: .02, lead: [0, 0, 0, 0] };

/* ---------- the training man ---------- */
// x, z, face: his post by the Lookout, looking at the start point. near: E reaches him from so far. far: further off than this for `leave` seconds and the lesson ends.
// order: what E gives next. right: right answers to finish a lesson (`all`: all). tier: his timing (LEAD .45, as every real fight). wait: seconds after his rest before he strikes again.
// answers: what counts as right against each blow (a backstep is reported as 'roll'; 'far': he was out of its reach before it came, which is all the bash asks for). within: he begins a blow only when it can reach a hero standing still (he never steps): reach + .3 + within, a little inside where it lands (reach + .3).
// next: seconds between a lesson done and the next. foes: a foe who has noticed the hero this near him ends the lesson.
export const LESSON = { x: -132.5, z: 314.5, face: -.633, near: 4, far: 7, leave: 1.5, order: ['thrust', 'sweep', 'bash', 'all'], right: 3, all: 6, tier: 1, wait: [.8, 1.4], within: -.05, next: 2, foes: 26,
  answers: { thrust: ['turn', 'side', 'roll', 'block'], sweep: ['jump', 'roll'], bash: ['roll', 'far'] } };

// How a blow is carried. turn: radians a second before the flash; after it he does not turn. knock: after the last contact.
// bare: without his shield the part before the flash takes this share of its time. unseen: the same for a foe outside the picture.
export const CARRY = { turn: 3, knock: .15, bare: .85, unseen: 1.4 };
// Running into something: under `share` of his speed along his line for `ticks` ticks costs him `balance`.
export const CRASH = { share: .4, ticks: 2, balance: 60 };
// What follows what: chance of a second thrust, of a thrust after the bash (within near), of the long wait; most blows in a string, by whether he is bare and the tier.
export const STRING = { second: .5, afterBash: .5, near: 3.2, longWait: .5, most: (bare, tier) => bare && tier > 1 ? 3 : 2 };

/* ---------- choosing ---------- */
// What the hero does makes some blows likelier. circled: radians round the foe in `circleTime`. hugging: nearer than hug for hugTime, or two clanks in clankTime. away: no foe nearer than far for farTime.
export const CHOOSE = {
  circled: 1.2, circleTime: 1.5, circling: 5, hug: 1.9, hugTime: 1.2, clankTime: 3, hugging: 6, far: 4, farTime: 2, away: 4,
  again: 1,   // coming in, he thinks again after so long if the hero is still out of reach
  habitTier: 2, habit: 3, bashHabit: 3,   // from this tier his last three answers count
};

// From tier 1 a shade who stands ready slips back like smoke when a stroke starts in front of him (`chance`, by tier; never while he rests, reels or is drawn back, and not from a lunge).
// near: the hero is this near. after: so long into the stroke. far: metres. again: seconds before he can do it again. Mashing then cuts air; waiting for his blow and striking him at rest does not.
export const SLIP = { chance: [0, .5, .5, .5], near: 3.4, after: .06, far: 2.3, again: 3, unready: .6, wary: 3 };

/* ---------- turns ---------- */
// points: how many may attack at once, by tier. wait: after his turn he waits this long, by tier; `overlap` if his string ran beside another's. apart: no two contacts closer than this.
// reach: only foes this near get a turn. give: one who has not come near enough to strike in this time lets the next one try.
export const TURNS = { points: [2, 2, 3, 4], wait: [[.3, .9], [.3, .9], [.3, .9], [.2, .6]], overlap: .9, apart: .5, reach: 9.5, give: 2.5 };
// Waiting on the ring: at least `apart` from the next one, one gap of `open` kept free, at `speed` of his walk; further out than `run` he runs.
// held: the second bronze-shield of the Broken Wall stays this far out, for at most heldTime.
// sight: he leaves this much free, to each side, between the camera and the hero; lens: with a lock the camera stands so far round to the hero's right.
export const RING = { apart: .9, open: 1.4, sight: .5, lens: .46, speed: .6, run: 7, held: 8, heldTime: 35 };
// Giving up: seconds without getting closer, metres from home, metres from the hero, seconds before he looks again. calm: after so long at home he can be surprised again.
// Walking home he still notices a hero within near and not more than tall above or below.
export const GIVE_UP = { time: 6, home: 42, far: 36, bored: 5, calm: 20, near: 7, tall: 1.5, snag: 2 };   // snag: so long without getting anywhere

/* ---------- finding a way round (paths.js) ---------- */
// Only when the straight way to where he wants to go is not free; where it is, he walks as he always did. Metres and seconds.
// cell: the grid's cell. tile: cells along a tile's side. room: more than his size kept from walls. pad: the search window reaches this far round him and his goal.
// visits: the most cells one search may open. fresh: the most cells worked out for the first time in one tick (a search that needs more goes on next tick). greed: how much the search leans toward the goal (1 finds the shortest). again: a way is asked for anew this often,
// moved: or when its goal has moved so far from its end. none: after a search that found nothing, he asks again so late. long, more: a way longer than `long` times
// the straight line and `more` metres longer is no way. near, tall: a way to the hero may end this near him and so much above or below his feet. reach: a corner
// this near is reached (end: the way's last). over: a way's end must see over what stands between by so much. margin: to leave a way the straight one must be free by so much more. hold: ticks a free verdict holds while neither end moves 20 cm.
// progress: metres a way must shorten to count as getting closer (as GIVE_UP counts the straight line). steep: metres up or down a metre that no way takes
// (put() refuses 1.25). climb: a step up onto a floor no higher than this (land.ground climbs .62). sea: the lowest ground he walks on (put() refuses 0.1). sample: the ground is tested this often along a line.
// queue: two foes too close on their ways to the same goal: the one with this much less way left goes first and is not pushed; the other gives all the room (rules.js keeps bodies apart). Like people at a door.
// ease: a corner is moved up to this far off the wall where there is room. graze: pulling a way straight lets a line brush a wall by so much (push slides him past; no more than room, so it is never narrower than he is).
// A way to the hero also ends anywhere within the reach of the blow he means (minds.js), if the line between is open at chest height.
export const PATHS = { cell: .5, tile: 32, room: .02, pad: 14, visits: 2000, fresh: 600, greed: 1.15, again: .5, moved: 1.5, none: 1, long: 3, more: 15, near: 1.2, tall: 1, reach: .3, end: .1, over: .1, margin: .08, hold: 3,
  progress: .4, steep: 1.15, climb: .6, sea: .25, sample: .4, ease: .2, graze: .02, queue: .3 };

/* ---------- the giant ---------- */
// The only blow of his a shield can meet. price: stamina. slide: metres he is pushed. strain: what a turned kick adds toward his fall.
export const KICK = { stops: 'turn', price: 33, slide: 3, strain: 60 };

/* ---------- the events of the fight ---------- */
export const EVENTS = ['swing', 'charge', 'guard', 'block', 'turned', 'guard-broken', 'hit', 'clank', 'opened', 'kneels', 'bare', 'knock', 'finish', 'tell', 'glint', 'rush', 'foe-swing', 'miss', 'crash', 'slip', 'hurt', 'fallen', 'arrow', 'arrow-stop', 'lesson'];

/* ---------- pure helpers ---------- */
// How far a foe is into his blow, for drawing. p 0 to 1 the tell, 1 to 2 flash to contact, 2 to 3 back to guard. still: seconds he has been waiting, drawn back, for the flash.
export function phase(foe) {
  const b = foe.blow; if (!b) return { p: 0, still: 0 };
  if (b.landed) return { p: Math.min(3, 2 + Math.max(0, b.t - b.contact) / .5), still: 0 };
  if (b.lit) return { p: Math.min(2, 1 + (b.t - b.glint) / (b.quiet ? b.draw : b.lead)), still: 0 };   // an arrow: the bow's last stretch, no flash
  const drawn = Math.min(b.coil, b.glint > 0 ? b.glint : b.coil);
  return { p: Math.min(1, b.t / drawn), still: Math.max(0, b.t - drawn) };
}
// Why a blow does not reach him: 'side', 'far', 'jump' (over it), or '' when it does. Only the shape; being safe and the shield come after.
export function escape(blow, foe, hero) {
  const dx = hero.x - foe.x, dz = hero.z - foe.z, d = Math.hypot(dx, dz), off = gap(Math.atan2(dx, dz), foe.face);
  if (blow.id === 'rush') { if (Math.abs(d * Math.sin(off)) > blow.wide) return 'side'; if (d > blow.touch + 1e-6) return 'far'; }
  else { if (off >= blow.half && d > .05) return d - .3 < blow.reach + 1 ? 'side' : 'far'; if (d - .3 >= blow.reach) return 'far'; }
  if (hero.y - foe.y > blow.height) return 'jump';
  return hero.y - foe.y < -2.4 ? 'far' : '';
}
export const meets = (blow, foe, hero) => escape(blow, foe, hero) === '';
// Does his raised shield stand between him and this point?
export const shielded = (foe, from) => {
  if (!foe.guard) return false;
  const a = angle(Math.atan2(from.x - foe.x, from.z - foe.z) - foe.face), arc = FOES[foe.kind]?.arc;
  return arc ? a >= arc[0] && a <= arc[1] : Math.abs(a) <= RAISED_ARC;
};
export const behind = (foe, from) => gap(Math.atan2(from.x - foe.x, from.z - foe.z), foe.face) > BEHIND.arc;
// Is this foe outside the picture? view: the way the camera looks. The camera stands 5.2 m behind the hero.
export function outside(view, hero, foe, rim = .85) {
  const dx = foe.x - hero.x, dz = foe.z - hero.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - view, ahead = 5.2 + d * Math.cos(a);
  return ahead < 1 || Math.abs(d * Math.sin(a)) > rim * ahead;
}
// Seconds to whole ticks of the rules, rounded up as the rules count them.
export const ticks = seconds => Math.ceil(seconds / STEP - 1e-6);
