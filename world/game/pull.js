// The golden nail in the heel of the giant on his knee. Everything about it hangs on two numbers: n, how far it is out (0 to 1, own.felled.nail), and q, the seconds since it is free.
// The rules, both bodies, the camera and the sound read them here, so none of them runs ahead of the others. Places are metres in the giant's own frame: x to his left, y up, z ahead. docs/briefs/nail.md tells why.
import { Math } from './exact.js';

export const NAIL = {
  x: -2.15, z: 0, turn: 1.471,   // where the hero stands to draw it, and how far he is turned from the way the giant looks
  high: .954, low: .74, top: 1.13,   // the nail over the giant's ground, and how low and how high over a man's feet his hands still hold it
  near: 2.2, ready: 1.2,   // from how far he takes hold of it, and how many seconds after the last blow
  step: .25, pace: 3.6, hands: .90,   // seconds and metres a second of the way in; seconds until both hands are on it
  pull: 3.6, gives: [.2326, .5814],   // seconds of pulling in all; where the first and the second heave end
  tap: .5, leave: .3,   // a tap pulls for so long; so long he walks before he lets go
  stagger: .38, reel: .45,   // it comes free: metres back, in seconds
  gaze: .8, stands: 4.4,   // how much longer than he needs he looks at his hand; when he stands on his guard again
  roll: 3.9, look: 4.3, done: 4.7,   // from when a roll, a step, anything ends it
};

// His round shapes on the ground, [x, z, radius, how high]: on one knee, his face in the grass at the end, his right arm in the four places it comes to, and the nail that lies there. On his knee he is not the same on both sides.
export const SAT = [[-1.05, 0, .42, 1.2], [-1.2, .8, .48, 1.3], [-1.2, 1.6, .5, 1.4], [-1.35, 2.35, .5, 1.8], [.5, 1.2, .9, 2.9], [.6, 2.4, 1.05, 2.9], [.5, 3.4, .8, 2.6], [1.8, .9, .45, 2.4], [.12, 4.52, .92, 1.9], [-.75, 3.55, .5, 1.9], [1.65, 3.8, .35, 1.9],
  [2.2, 4.5, .4, 1], [3, 3.9, .5, 1.6], [3.4, 3.5, .45, 2], [2.4, 3.3, .5, 2]];   // these four: his left arm
export const BOWED = [...SAT.slice(0, 11), [2.35, 4.2, .42, .7], [2.9, 3.6, .5, 1.2], [3.35, 2.85, .4, 1.2], [2.25, 2.85, .5, 1.5]];
export const ARMS = [
  [[-2.2, 3, .45, 1.1], [-2.6, 2.6, .4, 2]],
  [[-2.4, 2.02, .36, .6], [-2.38, 2.5, .36, .6], [-2.52, 2.92, .36, 1.1], [-2.8, 3.4, .4, 2], [-2.25, 3.3, .36, 2], [-1.75, 3.15, .45, 2]],
  [[-2.4, 1.54, .36, .6], [-2.38, 2.02, .36, .6], [-2.52, 2.46, .36, .9], [-2.75, 2.95, .4, 1.7], [-2.55, 3.25, .4, 1.8], [-1.85, 3.1, .5, 2]],
  [[-2.28, .92, .36, .6], [-2.27, 1.4, .36, .6], [-2.45, 1.9, .36, .7], [-2.65, 2.35, .38, .9], [-2.8, 2.8, .42, 1.3], [-2.25, 2.9, .42, 1.6], [-1.75, 2.95, .45, 1.9]],
];
export const SHED = [-1.86, .03, .28, .5];
export const FACE = { x: -.03, z: 4.7, near: 4.1, wide: .96, side: 1.75, stand: [-2.65, 6.9] };   // where his face is, and from where the hero hears him speak: so near, and no farther round than so from straight before it. On his right, where the way from the heel leads past him, already from his shoulder on (side): from there he goes the last steps by himself (stand)

// A place in his frame, in the world.
export const beside = (f, x, z) => { const c = Math.cos(f.face), s = Math.sin(f.face); return { x: f.x + x * c + z * s, z: f.z - x * s + z * c }; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// The three heaves, on a ruler of 4.3: where each begins to load, breaks loose, stops and has got its breath, and how far the nail stands out before and after it, metres. It comes in three slips a heave, never in one slide.
const RULER = 4.3, HEAVES = [[0, .25, 1.0, 1.4, .210, .275], [1.4, 1.65, 2.5, 2.95, .275, .340], [2.95, 3.30, 4.3, 4.3, .340, .410]];
const SLIPS = [[0, 0], [.10, .10], [.24, .13], [.42, .46], [.56, .50], [.84, .96], [1, 1]];
const slips = x => { let i = 0; while (i < SLIPS.length - 2 && SLIPS[i + 1][0] < x) i++; const [a, p] = SLIPS[i], [b, q] = SLIPS[i + 1]; return mix(p, q, soft((x - a) / (b - a))); };
// n: the heave it is in (k: 0 to 2), how far the nail stands out (out, metres), how hard he hangs on it (effort, 0 to 1), how far the bronze hand has come (hand, 0 to 3), and how much he rests between two heaves (rest).
export function pullAt(n) {
  const w = clamp(n) * RULER; let k = 0; while (k < 2 && w >= HEAVES[k][3]) k++;
  const [from, loose, stops, , before, after] = HEAVES[k], low = k ? .25 : 0, load = soft((w - from) / (loose - from));
  return { k, out: mix(before, after, slips((w - loose) / (stops - loose))), effort: w < loose ? mix(low, 1, load) : w < stops ? 1 : 1 - .75 * soft((w - stops) / .3),
    hand: k + soft((w - loose - .05) / (stops - loose + (k < 2 ? .05 : -.10))), rest: k && w < loose ? 1 - load : 0 };
}
// What is heard of the three heaves, by n: the bronze breaks loose, bites twice on its way, the great hand comes down behind him, and he gets his breath; in the last one its finger finds his sword.
export const HEARD = HEAVES.flatMap(([, loose, stops], k) => { const at = x => (loose + (stops - loose) * x) / RULER, long = x => (stops - loose) * x / RULER * NAIL.pull;
  return [{ what: 'loose', at: at(0), k }, { what: 'bites', at: at(.24), long: long(.20), k }, { what: 'bites', at: at(.56), long: long(.30), k }, { what: 'falls', at: (stops + (k < 2 ? .10 : -.05)) / RULER, k }, k < 2 ? { what: 'breath', at: (stops + .06) / RULER, k } : { what: 'rings', at: (stops - .05) / RULER, k }]; });
// What of him is solid: while the arm is under way, both places it lies between.
export const armsAt = n => { const h = pullAt(n).hand, k = Math.floor(h + 1e-9); return h > k + 1e-9 ? [...ARMS[k], ...ARMS[k + 1]] : ARMS[k]; };
export const solidsOf = (lies, n) => [...(lies === 'bowed' ? BOWED : SAT), ...armsAt(n)];

// It drops out of his hands, 164 kilos of bronze: every thirtieth of a second the middle of its disc, u (from where he stood towards the heel) and y, and how many degrees its tip hangs down.
// Reckoned once as a stiff body that his hands brake for .15 s. The rim strikes at .43, it rocks once and lies still from .80.
const FALL = [[.427, .954, 0], [.411, .951, .2], [.392, .941, 1], [.371, .925, 2.1], [.348, .902, 3.7], [.325, .869, 5.4], [.301, .825, 7.1], [.277, .770, 8.8], [.254, .704, 10.5], [.230, .628, 12.2], [.207, .540, 13.9], [.183, .442, 15.6], [.159, .333, 17.3],
  [.138, .225, 20.5], [.142, .244, 26.4], [.150, .272, 30.1], [.159, .290, 33.8], [.167, .298, 35.8], [.172, .299, 35.8], [.173, .292, 34.6], [.172, .277, 32.1], [.167, .255, 28.4], [.162, .238, 25.8], [.160, .244, 26.6], [.158, .242, 26.4]];
export const STRIKES = .43;
export function fallAt(q) { const at = clamp(q * 30, 0, FALL.length - 1), i = Math.min(FALL.length - 2, Math.floor(at)), [u, y, tip] = FALL[i].map((a, j) => mix(a, FALL[i + 1][j], at - i)); return { u, y, tip }; }

// It cuts his palm. open: the cut; run: how far the blood has run down over the ball of his hand. Then the red runs gold: gold fills the cut from its middle to both ends (gold) and pushes the red before it down the run (push), and a thin thread of it creeps on over his palm where no red has been (creep). Drops fall at DROPS.
export const DROPS = { red: [1.40, 1.95], gold: 3.30 }, SWELLS = .5;   // SWELLS: so long before it falls a drop begins to hang there (hang); after the last one a small one stays
export const bleedAt = q => ({ open: soft((q - .15) / .08), run: soft(q - .3), gold: soft((q - 2.50) / .40), push: soft((q - 2.90) / .35), creep: .6 * (1 - (1 - clamp((q - 2.95) / .7)) ** 2), hang: q > DROPS.gold ? .55 * soft((q - DROPS.gold - .1) / 1.2) : [...DROPS.red, DROPS.gold].reduce((x, at) => q < at ? Math.max(x, soft((q - at + SWELLS) / SWELLS)) : x, 0) });
