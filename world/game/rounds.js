// The giant's rounds: while nobody fights him, Talos walks round the island (docs/briefs/rounds.md). Here is the way he goes, the trees that make room for it, and what he does on it. No graphics; rules.js calls it.
// All of it hangs on one object of his, f.round (numbers, booleans and short words only: print() walks through it). Without it he is the foe he always was, and within POST metres of his Watch he always is without it: only there does he fight.
import { Math } from './exact.js';
import { ALTARS, place } from './places.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), angle = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------- the way ---------- */
// One closed round, [x, z] every six metres, from beside his Watch over the northern road, the crag's foot, the western ridge, past the Altar of Hermes, along the road, the theatre and the lake back to the Watch. No bend is tighter than 16.5 m.
// Laid and measured on 24 Dec 2026: nothing solid stands nearer to its line than 2.9 m (he sways a little beside it: 2.6), and it is nowhere steeper than .56. After a change to it run tools/rounds.mjs, and tools/setdown.mjs make.
export const WAY = [
  [289.1, -149], [287.13, -154.67], [285.23, -160.37], [283.43, -166.09], [281.69, -171.84], [280.02, -177.6], [278.35, -183.37], [276.58, -189.1], [274.52, -194.74], [271.99, -200.18], [268.78, -205.25], [264.77, -209.71], [259.96, -213.28], [254.5, -215.73], [248.64, -216.99], [242.64, -217.18],
  [236.7, -216.39], [230.96, -214.65], [225.58, -212.01], [220.7, -208.52], [216.45, -204.29], [212.94, -199.43], [210.26, -194.07], [208.42, -188.36], [207.31, -182.46], [206.73, -176.48], [206.19, -170.51], [205.08, -164.61], [202.93, -159.02], [199.69, -153.97], [195.78, -149.42], [191.55, -145.16],
  [187.13, -141.1], [182.58, -137.19], [177.91, -133.41], [173.14, -129.77], [168.3, -126.22], [163.45, -122.68], [158.8, -118.89], [154.51, -114.7], [150.52, -110.2], [146.67, -105.6], [142.79, -101.02], [138.75, -96.58], [134.49, -92.35], [130, -88.37], [125.28, -84.67], [120.32, -81.28],
  [115.13, -78.27], [109.74, -75.64], [104.15, -73.45], [98.39, -71.78], [92.47, -70.75], [86.48, -70.5], [80.52, -71.16], [74.75, -72.77], [69.3, -75.28], [64.17, -78.4], [59.09, -81.6], [53.7, -84.23], [47.92, -85.81], [41.94, -86.27], [35.95, -85.9], [30, -85.11],
  [24.05, -84.33], [18.07, -83.87], [12.07, -84.06], [6.17, -85.13], [0.53, -87.17], [-4.71, -90.08], [-9.49, -93.71], [-13.86, -97.82], [-18.04, -102.12], [-22.37, -106.29], [-27.16, -109.89], [-32.45, -112.73], [-38.03, -114.93], [-43.78, -116.64], [-49.71, -117.57], [-55.67, -117.13],
  [-61.23, -114.93], [-65.79, -111.07], [-69, -106.02], [-70.81, -100.31], [-71.41, -94.34], [-71.07, -88.35], [-70.1, -82.43], [-68.79, -76.57], [-67.44, -70.72], [-66.36, -64.82], [-65.57, -58.87], [-65.03, -52.89], [-64.67, -46.9], [-64.47, -40.9], [-64.45, -34.9], [-64.59, -28.9],
  [-64.91, -22.9], [-65.38, -16.92], [-65.94, -10.94], [-66.55, -4.97], [-67.16, 1], [-67.71, 6.98], [-68.15, 12.97], [-68.44, 18.97], [-68.52, 24.97], [-68.35, 30.97], [-67.9, 36.95], [-67.12, 42.9], [-66.02, 48.8], [-64.63, 54.64], [-62.97, 60.41], [-61.09, 66.12],
  [-59.04, 71.76], [-56.84, 77.34], [-54.56, 82.89], [-52.21, 88.42], [-49.85, 93.94], [-47.56, 99.49], [-45.43, 105.1], [-43.59, 110.81], [-42.22, 116.66], [-41.34, 122.59], [-40.89, 128.58], [-40.77, 134.58], [-40.87, 140.58], [-41.29, 146.57], [-42.09, 152.52], [-42.91, 158.46],
  [-43.16, 164.46], [-42.21, 170.37], [-39.58, 175.74], [-35.33, 179.93], [-29.93, 182.49], [-24.01, 183.42], [-18.03, 183.01], [-12.19, 181.64], [-6.52, 179.68], [-0.97, 177.38], [4.52, 174.97], [10.05, 172.63], [15.69, 170.57], [21.47, 168.95], [27.38, 167.93], [33.37, 167.55],
  [39.36, 167.79], [45.34, 168.35], [51.33, 168.77], [57.32, 168.59], [63.23, 167.57], [68.96, 165.77], [74.47, 163.41], [79.85, 160.74], [85.16, 157.94], [90.44, 155.09], [95.78, 152.33], [101.27, 149.91], [106.97, 148.04], [112.86, 146.92], [118.85, 146.66], [124.85, 146.98],
  [130.84, 147.21], [136.8, 146.54], [142.39, 144.41], [147.29, 140.97], [151.48, 136.67], [155.22, 131.98], [158.82, 127.18], [162.55, 122.47], [166.57, 118.01], [171.01, 113.98], [175.86, 110.44], [180.99, 107.33], [186.46, 104.88], [192.33, 103.68], [198.32, 103.85], [204.27, 104.61],
  [210.27, 104.78], [216.15, 103.67], [221.59, 101.16], [226.46, 97.66], [231, 93.73], [235.38, 89.62], [239.71, 85.46], [244.06, 81.33], [248.46, 77.25], [252.91, 73.22], [257.38, 69.21], [261.81, 65.16], [266.08, 60.94], [269.99, 56.39], [273.4, 51.45], [276.28, 46.19],
  [278.66, 40.68], [280.58, 34.99], [282.1, 29.19], [283.2, 23.29], [283.84, 17.32], [284.05, 11.32], [283.77, 5.32], [282.92, -0.62], [281.51, -6.45], [279.61, -12.14], [277.36, -17.7], [274.93, -23.19], [272.53, -28.7], [270.41, -34.31], [268.86, -40.11], [268.11, -46.06],
  [268.47, -52.04], [270.17, -57.78], [273.35, -62.85], [277.68, -66.99], [282.66, -70.34], [287.83, -73.38], [292.82, -76.72], [297.21, -80.8], [300.58, -85.75], [302.71, -91.35], [303.6, -97.28], [303.43, -103.27], [302.48, -109.19], [301.01, -115.01], [299.23, -120.75], [297.29, -126.43],
  [295.26, -132.08], [293.2, -137.71], [291.12, -143.35]
];
// Between the points runs one smooth curve (Catmull-Rom), laid down once in steps of a metre: whoever asks, in whatever order, gets the same place.
const X = [], Z = []; let long = 0; {
  const n = WAY.length, p = i => WAY[(i + n) % n], D = [], S = [0]; for (let i = 0; i < n; i++) { const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; for (let k = 0; k < 24; k++) { const t = k / 24, on = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); D.push([on(0), on(1)]); } }
  D.forEach((a, i) => { const b = D[(i + 1) % D.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); long = S[D.length];
  for (let j = 0, i = 0, count = Math.round(long); j < count; j++) { const s = long * j / count; while (S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i]), a = D[i], b = D[(i + 1) % D.length]; X.push(a[0] + (b[0] - a[0]) * t); Z.push(a[1] + (b[1] - a[1]) * t); }
}
export const LENGTH = long, metre = m => (m % LENGTH + LENGTH) % LENGTH;   // metre: every number stands for a place on the round
export function at(m) { const k = metre(m) / LENGTH * X.length, i = Math.floor(k), t = k - i, a = i % X.length, b = (a + 1) % X.length; return { x: X[a] + (X[b] - X[a]) * t, z: Z[a] + (Z[b] - Z[a]) * t }; }
export function heading(m, dir = 1) { const a = at(m - 1), b = at(m + 1); return Math.atan2((b.x - a.x) * dir, (b.z - a.z) * dir); }
export const between = (from, to, dir) => metre((to - from) * dir);   // how many metres it is from one place to another for him who walks that way round
// Where a point lies: beside which metre, and how far off (off: positive on the left of him who walks toward higher metres). beside() looks near a metre that is known, nearest() over the whole round.
export function beside(x, z, m) { const p = at(m), a = heading(m), s = Math.sin(a), c = Math.cos(a), dx = x - p.x, dz = z - p.z; return { m: metre(m + dx * s + dz * c), off: dx * c - dz * s }; }
export function nearest(x, z) { let best = 1e9, k = 0; for (let i = 0; i < X.length; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < best) { best = d; k = i; } } return beside(x, z, k * LENGTH / X.length); }

/* ---------- what grew in it ---------- */
// From hand to hand he is five metres wide: no trunk stands nearer to his line than 2.6 m and most of its crown, no bush under his soles. A tree that did is set beside the way where the ground is good and nothing else stands, on the ridge on the side
// away from the Lookout, or it is gone. VIEW: five olives and a cypress that hid him on the ridge from whoever looks up from the Lookout, and where they stand now. His soles have worn the grass thin: from afar a pale line. leg, leaves: how near a tree he goes past where he leaves his way (strays).
const CROWN = { olive: 3.4364, cypress: 1.0865, pine: 4.135 }, ROOM = { tree: 2.6, crown: .85, bush: 1.6, apart: 3, steep: .6, leg: 2.2, leaves: .5 }, RIDGE_SIDE = [470, 620], WORN = { less: .4, half: 1.5, soft: .7 };
const VIEW = [[[-76.36, -33.37], [-86.4, -33.4]], [[-69.01, -27.19], [-60.6, -25.9]], [[-81.05, -43.96], [-86.8, -42.1]], [[-79.85, -50.12], [-83.2, -51.2]], [[-76.42, -80.04], [-78.5, -84]], [[-75.96, -85.93], [-77, -89.3]]];
export function layRounds(land) {
  const { N, HALF = (N - 1) / 2, maps } = land, cells = new Map(), key = (i, j) => i * 4096 + j, C = 8; X.forEach((x, i) => { const k = key(Math.floor(x / C), Math.floor(Z[i] / C)), list = cells.get(k); if (list) list.push(i); else cells.set(k, [i]); });
  const off = (x, z) => { let best = 99; const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const k of cells.get(key(i, j)) ?? []) best = Math.min(best, Math.hypot(X[k] - x, Z[k] - z)); return best; };   // right up to eight metres
  const solid = t => CROWN[t.kind] || ['boulder', 'cliff'].includes(t.kind) || t.kind.startsWith('piece'), gone = new Set(), put = (t, x, z) => { t.y += land.height(x, z) - land.height(t.x, t.z); t.x = x; t.z = z; };
  for (const [[x, z], [u, v]] of VIEW) { const t = land.things.find(t => CROWN[t.kind] && Math.hypot(t.x - x, t.z - z) < .1); if (t) put(t, u, v); }
  for (const t of land.things) {
    if (t.kind === 'bush' || t.kind === 'laurel') { if (off(t.x, t.z) < ROOM.bush) gone.add(t); continue; } if (!CROWN[t.kind]) continue;
    const need = ROOM.tree + ROOM.crown * CROWN[t.kind] * t.size; if (off(t.x, t.z) >= need) continue;
    const by = land.things.filter(o => o !== t && solid(o) && !gone.has(o) && Math.abs(o.x - t.x) < 20 && Math.abs(o.z - t.z) < 20), here = nearest(t.x, t.z), side = here.m > RIDGE_SIDE[0] && here.m < RIDGE_SIDE[1] ? 1 : here.off < 0 ? -1 : 1;
    const good = (x, z) => off(x, z) >= need && land.steep(x, z) < ROOM.steep && [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([i, j]) => land.map('road', x + i, z + j) < .05) && ALTARS.every(a => Math.hypot(a.x - x, a.z - z) > 8) && by.every(o => Math.hypot(o.x - x, o.z - z) >= ROOM.apart) && !land.push({ x, z }, 1);
    let to = null; search: for (const out of [.2, .7, 1.4, 2.2, 3]) for (const on of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) { const p = at(here.m + on), a = heading(here.m + on), d = (need + out) * side, x = p.x + Math.cos(a) * d, z = p.z - Math.sin(a) * d; if (good(x, z)) { to = [x, z]; break search; } }
    if (to) put(t, ...to); else gone.add(t);
  }
  if (gone.size) { const kept = land.things.filter(t => !gone.has(t)); land.things.length = 0; for (const t of kept) land.things.push(t); }
  const worn = new Set(); for (let i = 0; i < X.length; i++) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const x = Math.round(X[i]) + a, z = Math.round(Z[i]) + b, k = (z + HALF) * N + x + HALF; if (worn.has(k)) continue; worn.add(k); maps.grass[k] = Math.round(maps.grass[k] * (1 - WORN.less * soft(WORN.half + WORN.soft, WORN.half, off(x, z)))); }
  return gone.size;
}

/* ---------- what he does on it ---------- */
export const ROUNDS = {
  // How he goes: he looks `ahead` metres along his way (further, the further he is beside it) and turns toward that point, by `turn` radians a second at most (`joins`, when he comes back to his way), always on his feet, never sliding.
  // What lies further round than `behind` (`stands`, when he sets off) he turns to on the spot, one foot after the other. So much bronze needs a second and a pace and a half to stand (`stop`; until 24 Dec half a second: he stopped as if he weighed nothing).
  // As anybody does who means to stand at a certain place he makes his `lasts` metres to there in steps a little longer or shorter (by `fits` of a step at most), so that he comes to rest over one foot while the other draws up beside it (until 24 Dec he stopped in the middle of a stride and brought both feet home at once, in the air).
  ahead: 9, turn: .25, joins: .5, behind: 1.2, stands: .3, go: 3.6, stop: 3, spin: 1.05, gathers: 3.2, lasts: 13, fits: .2,
  // Home: within `post` metres of his Watch he is the foe of old. While the hero is within `near` of it he goes there, `hurry` metres a second, and once he has been over `far` from it for `gone` seconds he sets out again: he leaves his circle where it leads straight to a place of the way `leaves` metres on. empty: from there on the hero sees that nobody is there.
  // Within `heeds` metres of it a hero who has been coming nearer to it for `heads` seconds, by more than `runs` metres a second, calls him home already, until he has not come nearer for as long; but not as long as he would be there `spare` seconds before a hero who sprints. Turning about costs him `about` seconds.
  // While the hero is in the east (x over `east`) he keeps to the eastern `half` of the round.
  post: 30, near: 300, far: 330, gone: 20, hurry: 3.6, leaves: 52, empty: 40, heeds: 500, heads: 3, runs: 2.5, sprints: 8, spare: 5, about: 5, east: 60, half: [883, 342],
  // Set further on (going home, or called), but only unseen: he with the gulls over him (`sky` metres) has been behind land, or further off the hero's view than `off`, for `unseen` seconds, and so has the new place, and both are over `away` metres from the hero.
  // Two eyes must miss them: one `eye` metres over the hero, and the camera's, `back` metres behind him and `lens` over the higher ground of the two.
  sky: 15, eye: 4.5, back: 5, lens: 3, off: 1.309, unseen: 5, away: 70,
  // A new journey: he paces on the `ridge` behind title and cards; first: where he is at the very beginning, in the middle of a stride. With the first tick of play he comes down to `halt`, beside the Altar of Hermes. Until he has met the hero he paces between the two places of `waits`
  // and stands `pauses` seconds at each, for `patience` seconds in all, and only while the hero is in the west.
  // calls: when the hero comes so near to `halt` he goes no further away from there, and turns back if he was going: whoever had just missed him stood at the altar for 40 seconds (24 Dec).
  ridge: [510, 572], first: 539.3, halt: 726.8, waits: [664, 742.8], pauses: 10, patience: 480, west: 90, calls: 50,
  sea: 562, bay: -1.571, gazes: 4,   // once on every round, on the western heights, he stands, turns to where the bay lies open below him (that way, west) and looks out to sea for so many seconds
  // The meeting: he sees the hero from `sees` metres on and halts so that the hero is about `before` metres before him: near enough that his hand is over the boy (from 12.5 m it pointed at nobody, 24 Dec). Whoever comes to him where he stands already he expects at `meets` metres. The full look: he stands .7 s, leaning towards him already, his head goes down, half a second later he bends (2.5 s; later he stood there like a post), holds (4.4; his hand goes out to the boy's red cloak, stops in the air and goes back: walker.js, REACH) and straightens (2). It counts once he has held it `counts` seconds with the hero `within`.
  // He comes to rest with the hero no further round than `askew`. For the long look he leaves his way, by up to `strays` metres, for a hero who stands beside it, and comes as near to him as to one who stands on it; not for one who runs from him (faster than `flies`), and only where the ground is as good as on his way, there and back (until 24 Dec he stopped level with him, eight metres off, and had to turn a quarter round). eases: by so much he stops earlier or later, where a foot is under him.
  // After it only the `short` one, for one before him, not before `rest` seconds have gone and `parted` metres lain between them, and the full one after `again` seconds of play. up: so long he still holds when the hero has got up from an altar. follows: so far he looks after one who runs away. In `passing` only his head turns.
  // tries: whoever runs round him he turns after for so long, then he looks at him as he stands.
  sees: 34, high: 8, before: 4.05, meets: 12.5, askew: .95, strays: 12, flies: 2, awaits: 7, apart: 5.2, soon: 1.2, eases: .5, front: .35, tries: 3.5, bends: 1.3, holds: 4.5, until: 8.2, rises: .25, up: 2.8, counts: 2, within: 36, short: 2, rest: 60, parted: 45, again: 1200, passing: 45, follows: 40,
  // Struck: the stroke after it comes `late` seconds later. The third blow within `patient` seconds: he stamps, and everybody on the ground within `shakes` metres lies on his back. The foot that swings throws whom it meets, once in `kicks` seconds, up to `tall` metres over the ground, more to the side (`aside`) than on, so that it does not come down on him.
  // shy: small foes come no nearer to him. room: so far he keeps from a hero who has his hands full, lies: from one who lies on his back before him.
  // When he goes on after a look his first stride itself turns him past the hero, as a man sets off who has somebody before him: for `parts` seconds he turns on the spot only what lies further round than `wide` (radians); slower than `opens` metres a second he turns quicker, up to `spin`, and he gathers speed the slower the further he has to turn (`slow`). (Until 24 Dec he turned on the spot first and put his feet down for it: he left with a shuffle.)
  parts: 3, wide: 1.1, opens: 3, slow: .9,
  late: .25, patient: 10, shakes: 9, kicks: 1, aside: .8, tall: 1.8, shy: 14, room: 3, lies: 2.4,
  // Whoever stands in his way he goes past, `berth` metres between them, or fewer where it is narrow; he sees to it `heedful` metres before. The side he takes has nothing solid within `body` metres of his middle and is no steeper than `steep`.
  berth: [3.4, 2.8, 2.3], heedful: 17, body: 1.7, steep: .6,
  // The hero who stands still under his look, or has him go by before his eyes, and for `after` seconds behind him, turns round to him on the spot, as soon as he is further round than a neck turns (`neck`: from there on, to there), at most `wheel` radians a second, until the player moves him.
  after: 14, neck: [1.1, .25], wheel: 2.4, wheels: 9,
};
const STEP = 1 / 60, HANDS_FULL = new Set(['pull', 'pulled', 'lift', 'heaved', 'lamp', 'finish', 'interact', 'wakes']);
// A walk from a save, made safe: a metre of the way, which way round, whether he has met the hero (or waits for him no longer), and how far off his way he stands (off; left out on it). Anything else is left out, and he stands at his Watch.
export const cleanWalk = r => r && typeof r === 'object' && Number.isFinite(r.m) && r.m >= 0 && r.m < LENGTH && (r.dir === 1 || r.dir === -1) && typeof r.met === 'boolean' ? { m: r.m, dir: r.dir, met: r.met, ...(Number.isFinite(r.off) && Math.abs(r.off) <= ROUNDS.strays + 2 ? { off: r.off } : {}) } : null;

// What rules.js gives: talos, his numbers there; stomp, those of his stamp; parts(f), where his feet are; toss(from): the hero is thrown off his feet, away from there and without harm; nudge(x, z): he is set aside by so much and the land is asked again; lose(foe, n): a small foe loses balance; on(): does he go on rounds at all.
export function createRounds({ w, land, say, talos, stomp, parts, toss, nudge, lose, on = () => true }) {
  const { own, hero } = w, R = ROUNDS, post = place('watch'), fromPost = (x, z) => Math.hypot(x - post.x, z - post.z), learnt = id => own.learned.includes(id), learn = id => !learnt(id) && !!own.learned.push(id);
  const local = (f, side, ahead) => { const c = Math.cos(f.face), s = Math.sin(f.face); return { x: f.x + side * c + ahead * s, z: f.z - side * s + ahead * c }; };   // his own left is +side
  const giant = () => w.foes.find(f => f.kind === 'talos' && f.mode !== 'dead' && !f.risen);   // not once he has got up again and goes to the sea (rise.js)
  // What outlives f.round, which ends whenever he comes home: for how many seconds of play nobody has had his long look, and for how long the hero has been over `far` from the Watch. print() asks for both (tells), and whether the hero has had that look at all: how he greets him hangs on it.
  let full = 0, alone = R.gone; const HALT = at(R.halt), tells = () => [full, alone, learnt('looked')];
  const sole = f => { const p = local(f, f.beat < 1.2 ? .8 : -.8, 1.86); return { sx: p.x, sy: land.ground(p.x, p.z, f.y + 1), sz: p.z }; };   // where the sole comes down with which this step ends: the left one as his stride begins anew, the right one half a stride later

  /* ---------- his feet ---------- */
  let went = 0, yet = 99, fits = 1;   // how fast he went a tick ago; how many metres on he means to stand; how much quicker his feet go than for his usual step
  const misses = (f, far) => { const off = far / talos.speed - ((.6 - f.beat) % 1.2 + 1.2) % 1.2; return (off - 1.2 * Math.round(off / 1.2)) * talos.speed; }, together = (f, far) => 1 - clamp(misses(f, far) / Math.max(far, .5), -R.fits, R.fits);   // in the middle of a step (.6, 1.8) his feet are side by side: by how many metres he misses that, so many metres on; and how much quicker his feet must go
  function stride(f, v) {
    f.speed = v; f.x += Math.sin(f.face) * v * STEP; f.z += Math.cos(f.face) * v * STEP; const was = f.beat; f.beat = (f.beat + STEP * v / talos.speed * fits) % 2.4; if (was < 1.2 && f.beat >= 1.2 || f.beat < was) say('giant-step', { x: f.x, z: f.z, ...sole(f) });
    f.round.m = beside(f.x, f.z, f.round.m).m;
  }
  const spin = (f, v) => { f.spin = (f.spin || 0) + clamp(v - (f.spin || 0), -R.gathers * STEP, R.gathers * STEP); f.face += f.spin * STEP; f.turning = f.spin; };
  const brakes = f => { if (went <= .05) return false; f.spin = 0; fits = together(f, went * went / 2 / R.stop); stride(f, Math.max(0, went - R.stop * STEP)); return true; };
  // He stands, or comes to a stand first. off: how far round lies what he wants before him; he turns to it on the spot as in a fight. Answers whether he stands still, with it before him.
  function stand(f, off = 0) {
    const r = f.round; if (brakes(f)) return false; r.turns = Math.abs(off) > (r.turns ? R.front / 2 : R.front); spin(f, r.turns ? clamp(off * 2.4, -R.spin, R.spin) : 0); return !r.turns && Math.abs(f.spin) < .05;
  }
  // Where the hero is, seen from his way: beside which metre, how far off it (off), and how many metres further on (on; behind him: below 0).
  function where(r, dx, dz) { const a = heading(r.m); let h = { m: r.m + dx * Math.sin(a) + dz * Math.cos(a) }; for (let i = 0; i < 3; i++) h = beside(hero.x, hero.z, h.m); const on = between(r.m, h.m, r.dir); return { m: h.m, off: h.off, on: on > LENGTH / 2 ? on - LENGTH : on }; }
  // Room for him beside his way, on a straight line: no wall, rock or roof within `body` metres of him, no trunk where his legs go, no water, nothing steeper than `steep`. spot: the place so many metres off his way; back: is there room as he goes back to it from there, as he does (go), pace by pace; ways: how slantwise he does that, the first of ALONG that is free. wood: the trees near him.
  const trees = (land.things ?? []).filter(t => CROWN[t.kind]), wood = f => trees.filter(t => Math.abs(t.x - f.x) < 60 && Math.abs(t.z - f.z) < 60), spot = (m, off) => { const p = at(m), a = heading(m); return { x: p.x + Math.cos(a) * off, z: p.z - Math.sin(a) * off }; };
  function room(a, b, wood) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, n = Math.ceil(l / 1.5);
    for (let i = 1; i <= n; i++) { const x = a.x + dx * i / n, z = a.z + dz * i / n, y = land.height(x, z); if (y < .4 || land.steep(x, z) > R.steep || land.ground(x, z, y + 2) > y + .3 || Number.isFinite(land.lid(x, z)) || land.push({ x, z }, R.body)) return false; }
    return wood.every(t => { const k = clamp(((t.x - a.x) * dx + (t.z - a.z) * dz) / (l * l)); return Math.hypot(t.x - a.x - dx * k, t.z - a.z - dz * k) >= ROOM.leg + ROOM.leaves * CROWN[t.kind] * t.size; });
  }
  const ALONG = [1.5, .9, 2.4, .4, 3.6], ways = (r, p, wood) => ALONG.find(k => back(r, p, wood, k));
  function back(r, p, wood, along) { let { m, off } = beside(p.x, p.z, r.m); for (let i = 0; i < 40 && Math.abs(off) > 1; i++) { const q = at(m + r.dir * (R.ahead + along * Math.abs(off))), k = 1.5 / Math.hypot(q.x - p.x, q.z - p.z), to = { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k }; if (!room(p, to, wood)) return false; p = to; ({ m, off } = beside(p.x, p.z, m)); } return true; }
  // How far off his way he goes for a hero who stands so far beside it: to where he would go past him as he goes past whoever stands in his way (berth); where there is no room, less far, or not at all.
  function strays(f, m, beside) {
    const far = Math.min(Math.abs(beside) - R.berth[0], R.strays) * Math.sign(beside), near = wood(f); for (const k of [1, .75, .5, .25]) { const to = spot(m, far * k); if (room(f, to, near) && ways({ m, dir: f.round.dir }, to, near)) return far * k; } return 0;
  }
  // Where he stands already he waits for a hero who comes to him, and his look with him (holds: its seconds stand still), until that one is `soon` seconds from being near (`awaits` metres). Up to one who stands still, further off than `apart` metres, he goes himself, once he has turned round to him, straight and only where there is room: to `before` metres or, between trees, to a little more (near). Answers whether he is on his way to him. goes: 1 he does, -1 he does not, 0 nobody has asked yet.
  function closes(f, d, dx, dz) {
    const r = f.round, off = angle(Math.atan2(dx, dz) - f.face), flees = (hero.vx * dx + hero.vz * dz) / d, runs = Math.hypot(hero.vx, hero.vz); r.holds = false; if (r.look !== 3 || r.lt >= 1 || r.stamp || r.goes < 0) return false;
    if (!r.goes) { r.holds = r.lt > .9 && flees < -1 && d + flees * R.soon > R.awaits; if (went > .05 || Math.abs(off) > R.front || runs > .5) return false; const near = wood(f), to = b => ({ x: f.x + dx * (1 - b / d), z: f.z + dz * (1 - b / d) }); r.near = d > R.apart ? [0, .5, 1].map(b => R.before + b).find(b => room(f, to(b), near) && ways(r, to(b), near)) : 0; r.goes = r.near ? 1 : -1; if (r.goes < 0) return false; f.beat = off > 0 ? 1.8 : .6; }
    if (runs > R.flies || Math.abs(off) > 1 || d - went * went / 2 / R.stop + flees * went / R.stop <= r.near) { r.goes = -1; return false; }
    f.spin = f.turning = clamp(off * 2.4, -R.turn, R.turn); f.face += f.spin * STEP; fits = together(f, d - r.near); r.turns = false; stride(f, Math.min(talos.speed, went + R.go * STEP)); return true;
  }
  // How near he comes to a hero who lies so far round before he stops, that one no further round than `askew` as he comes to rest. lane: how far beside the hero his way leads.
  const stops = (d, off, lane) => Math.max(R.before, Math.min(d * Math.abs(Math.sin(off)), lane + 1.5) / Math.sin(R.askew));
  // How many metres on he will stand before him, if both go on as they do; 99: further on than counts.
  function brings(f, lane) {
    const brakes = went * went / 2 / R.stop, step = .25, turns = (f.turning || 0) * step / went; let x = f.x - hero.x, z = f.z - hero.z, a = f.face, was = 0; for (let s = 0; s < R.lasts; s += step) {
      const d = Math.hypot(x, z), off = angle(Math.atan2(-x, -z) - a), left = d - brakes * Math.cos(off) + (hero.vx * -x + hero.vz * -z) / d * went / R.stop - stops(d, off, lane); if (left <= 0) return brakes + (s ? s - step * left / (left - was) : 0);
      was = left; a += turns; x += Math.sin(a) * step - hero.vx * step / went; z += Math.cos(a) * step - hero.vz * step / went; } return 99;
  }
  // The point he walks to: on his way, or beside whoever stands in it, on the side that is free and nearer to where he is. Where neither is free he goes straight on, and his feet see to it (legs).
  function aims(f) {
    const r = f.round, mine = beside(f.x, f.z, r.m).off, way = { on: R.ahead + r.along * Math.abs(mine), off: 0 }, dx = hero.x - f.x, dz = hero.z - f.z; r.gives = 0;
    if (hero.hp <= 0 || dx * dx + dz * dz > (r.nears ? R.sees : R.heedful + 2) ** 2 || Math.abs(hero.y - f.y) > R.high || covered(hero)) return way;
    const h = where(r, dx, dz), on = h.on;
    if (r.nears && on > 0 && Math.abs(h.off) > R.berth[0]) { if (w.clock - r.asked >= 30 && (!r.out || Math.abs(h.off - r.beside) > 1.5)) { r.asked = w.clock; r.beside = h.off; r.out = strays(f, h.m, h.off); } return r.out ? { on: Math.max(on, 4), off: r.out } : way; }
    if (on < 0 || on > R.heedful || Math.abs(h.off) > R.berth[0]) return way;
    const free = o => { for (let k = -6; k <= 6; k += 2) { const p = at(h.m + k), a = heading(h.m + k), q = { x: p.x + Math.cos(a) * o, z: p.z - Math.sin(a) * o }; if (land.steep(q.x, q.z) > R.steep || land.push(q, R.body)) return false; } return true; };
    for (const berth of R.berth) { let best = 1e9; for (const side of [1, -1]) { const o = h.off + side * berth, cost = Math.abs(o - mine); if (cost < best && free(o)) { best = cost; r.gives = side; } } if (r.gives) return { on: r.parts > 0 ? clamp(on - 1.5, 2.6, R.ahead) : clamp(on, 4, R.ahead), off: h.off + r.gives * berth }; }
    return way;
  }
  // He walks on along his way. Answers whether he sets off with this tick after he has turned on the spot (exact: how near his face must have come to his way for that).
  function go(f, pace, exact = .05) {
    const r = f.round, to = aims(f), q = at(r.m + to.on * r.dir), a = heading(r.m + to.on * r.dir), dx = q.x + Math.cos(a) * to.off - f.x, dz = q.z - Math.sin(a) * to.off - f.z, off = angle(Math.atan2(dx, dz) - f.face), turned = r.turns, parts = r.parts > 0, open = parts ? clamp(1 - went / R.opens) : 0; r.turns = Math.abs(off) > (parts ? turned ? R.wide / 2 : R.wide : turned ? exact : went < .05 ? R.stands : R.behind);
    if (r.turns) { if (!brakes(f)) spin(f, clamp(off * 2.4, -R.spin, R.spin)); return false; }
    const v = went > pace ? Math.max(pace, went - R.stop * STEP) : Math.min(pace, went + R.go * (parts ? 1 - R.slow * clamp(Math.abs(off) / R.wide) : 1) * STEP), most = Math.max(Math.abs(off) > .4 ? R.joins : R.turn, R.spin * open), t = clamp(2 * v * Math.sin(off) / Math.hypot(dx, dz) + 2.4 * off * open, -most, most);
    if (went < .05) f.beat = t > 0 ? 1.8 : .6; f.face += t * STEP; f.turning = f.spin = t; stride(f, v); return turned;   // out of standing he sets off with the foot on the side he turns to (rules.js, walk)
  }
  const down = f => { f.y += clamp(land.height(f.x, f.z) - f.y, -3 * STEP, 3 * STEP); };

  /* ---------- setting him down ---------- */
  function onto(f, m, dir, state, met = true) {
    f.round = { m: metre(m), dir, state, t: 0, look: 0, lt: 0, bend: 0, sway: 0, until: 0, held: 0, since: 999, parted: true, met, waited: 0, goal: R.halt, heads: 0, called: false, clear: true, turns: false, slow: 0, unseen: 0, bare: 0, low: -1, lows: 0, high: -1, highs: 0, kick: 9, last: 99, before: 99, parts: 0, stamp: 0, side: 1, gives: 0, nears: false, asked: -99, beside: 0, out: 0, along: ALONG[0], goes: 0, holds: false, after: 0, wheel: 0, hx: hero.x, hz: hero.z };
    f.aware = false; f.strain = 0; f.turning = f.spin = 0; if (hero.lock === f.id) hero.lock = null; return f;
  }
  function put(f, m, dir, off = 0) { const p = at(m), a = heading(m); f.x = p.x + Math.cos(a) * off; f.z = p.z - Math.sin(a) * off; f.y = land.height(f.x, f.z); f.face = heading(m, dir); f.round.m = metre(m); f.round.dir = dir; }
  // At his Watch, as addGiant sets him down (rules.js): the foe of old.
  function home(f = giant()) { if (!f?.round) return; delete f.round; Object.assign(f, { x: post.x + 30, z: post.z, face: 0, hp: talos.hp, mode: 'patrol', t: 0, speed: 0, aware: false, strain: 0, pause: 1, beat: 0, turning: 0, spin: 0 }); f.y = land.ground(f.x, f.z); }
  // The land has filled for the first time and the hero stands in it. road: his walk out of the save, where he stands until play goes on; young: a new journey, on the ridge in the middle of a stride; else he is at his Watch, and also when the hero is near it. A hero who comes back beside him is no news to him.
  function begin(road, young) {
    const f = giant(); if (!f || !road && !young || fromPost(hero.x, hero.z) < R.near) return;
    if (road) { onto(f, road.m, road.dir, road.met ? 'round' : 'comes', road.met); put(f, road.m, road.met ? road.dir : shorter(road.m, R.halt), road.off); f.round.along = ways(f.round, f, wood(f)) ?? ALONG[0]; f.round.since = 0; f.round.parted = Math.hypot(hero.x - f.x, hero.z - f.z) > R.parted; } else { onto(f, R.first, 1, 'ridge', false); put(f, R.first, 1); f.speed = talos.speed; f.beat = 0; }
  }
  const shorter = (m, to) => between(m, to, 1) <= between(m, to, -1) ? 1 : -1;

  /* ---------- the hero near him ---------- */
  const handsFull = () => !!w.resting || !!w.talk || !!hero.pull || !!hero.lift || !!hero.finish || HANDS_FULL.has(hero.clip), covered = o => { const lid = land.lid(o.x, o.z); return Number.isFinite(lid) && o.y < lid; };
  // So heavy he neither starts nor stops at once: he bends down in two and a half seconds and up in two, and turns back halfway without a jolt.
  function bow(r, goal) {
    const a = goal ? .64 : 1, left = goal - r.bend; r.sway += clamp(Math.sign(left) * Math.sqrt(2 * a * Math.abs(left)) - r.sway, -a * STEP, a * STEP); r.bend = clamp(r.bend + r.sway * STEP); if (Math.abs(goal - r.bend) < .002 && Math.abs(r.sway) < .08) { r.bend = goal; r.sway = 0; }
  }
  // What the hero makes him do: null, and he goes about his way; or he stands, and turns to what lies so far round (0: he stands as he is).
  function meets(f, d, off) {
    const r = f.round, up = Math.abs(hero.y - f.y), here = hero.hp > 0 && !covered(hero); r.since += STEP; r.nears = false; if (d > R.parted) r.parted = true; else if (r.look === 1 && d < R.berth[0] + .8) r.parted = false;   // gone close by: that was their meeting
    if (r.look < 2) {
      const near = here && up < 20 && d < R.passing + r.look * 2 ? 1 : 0; if (near !== r.look) { r.look = near; r.lt = 0; if (near) say('giant-looks', { how: 1, first: false }); } else if (near) r.lt += STEP;
      if (!here || d >= R.sees || up >= R.high || hero.air || w.danger || w.drill || handsFull() && !w.resting || !land.clear(f.x, f.z, hero.x, hero.z, Math.max(f.y, hero.y) + 1)) return null;
      const how = !learnt('looked') ? r.since > 3 ? 3 : 0 : r.since < R.rest || !r.parted ? 0 : full > R.again ? 3 : r.state === 'home' ? 0 : 2; if (!how || how === 2 && Math.cos(off) < 0) return null;   // for one who walks behind him he does not stop
      // As long as they still come nearer to each other he walks on, until he will come to rest with the hero as far before him as he likes. Standing already he turns to whoever comes to him, and begins so that he is down when the hero gets there.
      const ahead = Math.cos(off), flees = (hero.vx * (hero.x - f.x) + hero.vz * (hero.z - f.z)) / d, lane = Math.max(Math.abs(where(r, hero.x - f.x, hero.z - f.z).off - r.out), R.berth[0]);   // on a bend the hero may be far round now and before him soon: what counts is how near his way comes to him
      if (went * ahead - flees > .4) { if (went <= .05) { if (d + flees * 3 > R.meets) return off; } else if (d - went * went / 2 / R.stop * ahead + flees * went / R.stop - stops(d, off, lane) > (Math.abs(misses(f, went * went / 2 / R.stop)) < .1 ? R.eases : -R.eases)) { yet = brings(f, lane); r.nears = how === 3 && flees < R.flies / 2; return null; } } else if (d > R.meets && r.state !== 'waits' && (went < 2 || ahead > 0 && flees > 0)) return null;   // he stands, stops or sets off for another reason: he goes on with that first, and comes to him; after one who goes away before him he does not look, and does not leave his way
      r.look = how; r.lt = 0; r.goes = 0; r.until = how === 3 ? R.until : R.short; r.held = 0; r.turns = false; hero.lock = null; say('giant-looks', { how, first: false });   // the shade the camera held has let go of the hero for fear of him; held on to, it kept him out of the picture
    }
    if (r.look === 3 && r.lt >= R.holds && r.lt < r.until && d < R.within && r.held < R.counts && (r.held += STEP) >= R.counts) { full = 0; r.met = true; if (learn('looked')) say('giant-looks', { how: 3, first: true }); }
    if (!r.stamp) { if (!here || w.danger || d > R.follows) r.until = Math.min(r.until, r.lt); else if (w.resting) r.until = Math.max(r.until, r.lt + R.up); }   // danger ends it, and so does a hero who is gone
    return r.look === 3 && r.lt < 1 ? off : 0;
  }
  // The seconds of a look: they begin when he stands with the hero before him, or has turned after him in vain for long enough (slow).
  function looks(f, d, still) {
    const r = f.round; if (r.look < 2) { r.slow = 0; if (r.bend) bow(r, 0); return; } if (went <= .05) r.slow += STEP; if ((still || r.lt >= 1 || r.slow > R.tries) && !r.holds) r.lt += STEP; bow(r, r.look === 3 && r.lt >= R.bends && r.lt < r.until ? 1 : 0); if (r.lt < r.until || r.bend > R.rises || r.stamp) return;   // he sets off before he is quite upright
    r.look = d < R.passing ? 1 : 0; r.lt = 0; r.since = 0; r.parted = false; r.turns = false; r.parts = R.parts; r.out = 0; r.asked = -99; r.along = ways(r, f, wood(f)) ?? ALONG[0]; say('giant-goes');
  }
  // A blow of the hero, or his bolt, that reaches him on the road: it rings and does nothing, and the blade jumps back. e: where, with what, on which part. The third in short time he answers.
  function struck(f, e) {
    const r = f.round; say('hit', { id: f.id, ...e, damage: 0, dead: false, kind: 'talos', strong: false, balance: 0, behind: false, ...(learn('rounds') ? { first: true } : {}) }); w.freeze = Math.max(w.freeze, 2); if (!e.bolt) hero.late = R.late; if (r.stamp) return;
    if (r.before < R.patient) { r.last = r.before = 99; r.stamp = -1; r.look = 2; r.lt = 0; r.until = 99; say('giant-looks', { how: 2, first: false }); } else { r.before = r.last; r.last = 0; }
  }
  // stamp: -1, he will as soon as he stands upright; then the seconds since he lifted the foot the hero stands nearer to (side, as in the fight: 1 is his right one).
  function stamps(f, still) {
    const r = f.round, side = s => { const p = local(f, stomp.x * s, stomp.z); return Math.hypot(hero.x - p.x, hero.z - p.z); }; if (r.stamp < 0) { if (still && !r.bend) { r.stamp = STEP; r.side = side(-1) < side(1) ? -1 : 1; } return; }
    const old = r.stamp; r.stamp += STEP; if (r.stamp >= stomp.time) r.stamp = 0; if (old >= stomp.at || old + STEP < stomp.at) return;
    const c = local(f, stomp.x * r.side, stomp.z), near = o => Math.hypot(o.x - c.x, o.z - c.z) < R.shakes && Math.abs(o.y - f.y) < 4 && !covered(o); say('giant-stamps', { x: c.x, y: land.ground(c.x, c.z, f.y + 1), z: c.z }); r.until = r.lt + R.short;
    if (near(hero) && !hero.air && !handsFull()) toss(c); for (const o of w.foes) if (['shade', 'brute', 'archer'].includes(o.kind) && o.mode !== 'rise' && near(o)) lose(o, 1e3);
  }
  // His legs. The one that bears him is solid, in a roll too; the one that swings throws the hero out of its way, on and to the side he stands on. Nobody is thrown who has his hands full: for him he waits (blocked).
  function legs(f) {
    const r = f.round; if (hero.hp <= 0 || Math.abs(hero.y - f.y) > R.tall || handsFull() || covered(hero)) return; const list = parts(f), left = list[list.length - 1], s = Math.sin(f.face), c = Math.cos(f.face);
    for (const p of list) {
      const dx = hero.x - p.x, dz = hero.z - p.z, l = Math.hypot(dx, dz) || .01, over = p.r * .8 + .35 - l; if (over <= 0) continue; const side = p === left ? 1 : -1;
      if (f.speed <= .5 || f.beat < 1.2 === (p === left)) { const n = Math.min(over, .2); nudge(dx / l * n, dz / l * n); continue; }
      if (r.kick < R.kicks) continue; const out = (hero.x - f.x) * c - (hero.z - f.z) * s < 0 ? -R.aside : R.aside, on = Math.sqrt(1 - R.aside * R.aside);
      if (toss({ x: hero.x - out * c - on * s, z: hero.z + out * s - on * c })) { r.kick = 0; say('giant-kicks', { x: p.x, y: f.y + .5, z: p.z }); return; }
    }
  }
  // The hero looks after him. His neck goes so far, then his feet go round; in the page the eye goes with him (walker.js).
  function regards(f, d) {
    const r = f.round, off = angle(Math.atan2(f.x - hero.x, f.z - hero.z) - hero.face); r.after = r.look > 1 || r.look === 1 && r.since > R.after && d < R.meets && Math.abs(off) < R.neck[0] ? R.after : r.after - STEP; if (hero.clip !== 'idle' || hero.lock || w.danger || d > R.passing) r.after = Math.min(r.after, 0); if (r.after <= 0) { r.wheel = 0; return; }
    const to = Math.abs(off) > R.neck[r.wheel ? 1 : 0] ? clamp(off * 2.5, -R.wheel, R.wheel) : 0; r.wheel += clamp(to - r.wheel, -R.wheels * STEP, R.wheels * STEP); hero.face += r.wheel * STEP;
  }
  const blocked = f => { const lies = hero.clip === 'floored' && !hero.air; if (!handsFull() && hero.hp > 0 && !lies) return false; const dx = hero.x - f.x, dz = hero.z - f.z, s = Math.sin(f.face), c = Math.cos(f.face), ahead = dx * s + dz * c; return Math.abs(hero.y - f.y) < 3 && Math.abs(dx * c - dz * s) < (lies ? R.lies : R.room) && ahead > -2 && ahead < R.room + 1.5; };

  /* ---------- which way ---------- */
  // Which way he goes home: the one that takes him less time, with the turning about if it lies behind him. Whatever sends him home asks here: two rules with two answers had him walk to and fro between them. bound: he is on his way home.
  const takes = (r, dir) => between(r.m, 0, dir) / R.hurry + (dir === r.dir ? 0 : R.about), homeward = r => takes(r, 1) <= takes(r, -1) ? 1 : -1, bound = r => r.state === 'home' || r.state === 'round' && r.called;
  function whither(f, out, came) {
    const r = f.round, be = (state, dir = r.dir) => { r.state = state; r.dir = dir; r.t = 0; }, left = m => between(r.m, m, r.dir), reaches = m => { const d = left(m); return d < went * went / 2 / R.stop + .03 || d > LENGTH / 2; };
    r.heads = clamp(r.heads + (came > R.runs * STEP ? STEP : -STEP), 0, R.heads); r.called = out < R.heeds && (r.called ? r.heads > 0 : r.heads === R.heads && takes(r, homeward(r)) > (out - R.post) / R.sprints - R.spare);
    if (r.state === 'ridge') be('comes', 1);   // play has begun
    if (r.state !== 'home' && out < R.near) { r.met = true; be('home', homeward(r)); } else if (r.state === 'home' && out > R.far) be('round');
    if (r.state === 'comes' || r.state === 'waits') {
      r.waited += STEP; if (r.waited > R.patience || hero.x > R.west) r.met = true;
      const there = hero.hp > 0 && Math.hypot(hero.x - HALT.x, hero.z - HALT.z) < R.calls, off = r.goal === R.waits[0];
      if (r.met) be('round', 1); else if (r.state === 'comes') { if (reaches(r.goal)) be('waits'); else if (there && off) { r.goal = R.halt; be('comes', R.halt > r.m ? 1 : -1); } } else if (there ? off : r.t > R.pauses) { r.goal = r.goal === R.waits[1] ? R.waits[0] : R.waits[1]; be('comes', r.goal > r.m ? 1 : -1); }
    }
    if (r.state === 'sea' && (r.called || r.t > R.gazes)) return be('round'); if (r.state !== 'round') return;
    if (!r.called && went > 1 && left(R.sea) < went * went / 2 / R.stop + .03) return be('sea');
    const [from, to] = R.half, east = hero.x > R.east, end = r.dir > 0 ? to : from, dir = homeward(r);
    if (r.called || east && r.m > to + 1 && r.m < from - 1) { if (dir !== r.dir) be('round', dir); } else if (east && (left(end) < 1 || left(end) > LENGTH - 1)) be('round', -r.dir);
  }
  // Out of the hero's sight: far to the side of where he looks, or behind land with the sky over him.
  const covers = (ex, ez, y, x, z, top) => { const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz); for (let s = 3; s < d - 1; s += 2) if (land.height(ex + dx * s / d, ez + dz * s / d) > y + (top - y) * s / d) return true; return false; };
  function hidden(x, z) {
    const dx = x - hero.x, dz = z - hero.z, view = w.view ?? hero.face; if (Math.hypot(dx, dz) < R.away) return false; if (Math.abs(angle(Math.atan2(dx, dz) - view)) > R.off) return true;
    const top = land.height(x, z) + R.sky, bx = hero.x - Math.sin(view) * R.back, bz = hero.z - Math.cos(view) * R.back; return covers(hero.x, hero.z, hero.y + R.eye, x, z, top) && covers(bx, bz, Math.max(hero.y, land.height(bx, bz)) + R.lens, x, z, top);
  }
  // Asked fifteen times a second, and one glance there begins the seconds anew: he himself (unseen), his Watch without him (bare), and on either side of it the nearest place of the way that nobody saw when it was chosen (low, high: metres, -1: none yet; lows, highs: its seconds).
  // So he only ever stands where the hero has not just seen that nobody was. Unseen for long enough, and he may: home at once, or to the nearer of the two.
  function slips(f, may) {
    if (w.clock % 4) return; const r = f.round, left = between(r.m, 0, r.dir) - 10, gone = (long, x, z) => { r[long] = hidden(x, z) ? r[long] + 4 * STEP : -4 * STEP; return r[long] >= 0; }; gone('unseen', f.x, f.z); gone('bare', post.x + 30, post.z); let to = -1, near = left;
    for (const [aim, long, side] of [['low', 'lows', 1], ['high', 'highs', -1]]) {
      if (r[aim] >= 0) { const p = at(r[aim]); if (!gone(long, p.x, p.z) || between(0, r[aim], side) >= left) r[aim] = -1; }
      if (r[aim] < 0 && w.clock % 32 === 0) for (let q = 30; q < left; q += 5) { const p = at(q * side); if (hidden(p.x, p.z)) { r[aim] = metre(q * side); r[long] = 0; break; } }
      if (r[aim] >= 0 && r[long] >= R.unseen && between(0, r[aim], side) < near) { to = r[aim]; near = between(0, to, side); }
    }
    if (!may || r.unseen < R.unseen) return; if (r.state === 'home' && r.bare >= R.unseen) home(f); else if (to >= 0) { const speed = f.speed; put(f, to, to > LENGTH / 2 ? 1 : -1); f.speed = speed; }
  }
  // At his Watch, whole, and nobody near for a while: where his circle next leads straight to one of the two ways out he sets out, without a stop.
  function sets(f) {
    if (f.mode !== 'patrol' || f.aware || f.hp < talos.hp || alone < R.gone || f.t < 10) return false; const dir = [1, -1].find(dir => { const p = at(R.leaves * dir); return Math.abs(angle(Math.atan2(p.x - f.x, p.z - f.z) - f.face)) < .1; });
    if (!dir) return false; onto(f, nearest(f.x, f.z).m, dir, 'round').round.clear = false; return true;
  }

  // One sixtieth of a second. Answers whether he is on his rounds; if not, he is the foe of old this tick (rules.js, moveGiant).
  function lead(f) {
    const out = fromPost(hero.x, hero.z); full += STEP; alone = out < R.far ? 0 : alone + STEP; if (!f.round && !sets(f)) return false; const r = f.round, moved = Math.hypot(hero.x - r.hx, hero.z - r.hz) > 3, came = fromPost(r.hx, r.hz) - out; r.hx = hero.x; r.hz = hero.z;
    if (moved && out < R.near) { home(f); return false; }   // set down near the Watch (an address, the smoke, a test): then he is there
    if (fromPost(f.x, f.z) > R.post + 5) r.clear = true; else if (fromPost(f.x, f.z) < R.post && (r.clear || bound(r))) { delete f.round; f.t = 0; return false; }   // clear: he who has just set out has left his circle behind him
    went = f.speed; f.speed = 0; f.turning = 0; f.t += STEP; f.flash -= STEP; for (const k of ['t', 'kick', 'last', 'before']) r[k] += STEP; r.parts -= STEP;
    if (out < R.empty && fromPost(f.x, f.z) > 2 * R.post && learn('away')) say('giant-away');
    yet = 99; whither(f, out, came); const dx = hero.x - f.x, dz = hero.z - f.z, d = Math.hypot(dx, dz) || 1, to = meets(f, d, angle(Math.atan2(dx, dz) - f.face)); let still = false;
    if (closes(f, d, dx, dz)) yet = 99; else if (r.stamp || to !== null || r.state === 'waits' || r.state === 'sea' || blocked(f)) still = stand(f, r.stamp ? 0 : to ?? (r.state === 'sea' ? angle(R.bay - f.face) : 0)); else { if (r.state === 'comes') yet = Math.min(yet, between(r.m, r.goal, r.dir)); else if (r.state === 'round' && !r.called) yet = Math.min(yet, between(r.m, R.sea, r.dir)); fits = went > 1 && yet < R.lasts ? together(f, yet) : 1; go(f, bound(r) && fromPost(f.x, f.z) > R.post + 15 ? R.hurry : talos.speed); }
    if (r.state === 'sea' && (to !== null || !still)) r.t = 0;   // the look at the hero goes first, and the sea counts from when it lies before him
    if (r.stamp) stamps(f, still); looks(f, d, still); down(f); legs(f); regards(f, d); slips(f, bound(r)); return true;
  }
  // Behind title and cards: so many sixtieths of a second of his pacing alone. Every lap is the same to the last bit, so whole laps are left out, however long the page stood open: while he turns at the northern end his feet bring him to the very place where he set off before, and he sets off with the same face.
  // Answers how many it took: none when he is not there.
  function stroll(n) {
    const f = giant(), r = f?.round, took = Math.max(0, Math.floor(n) || 0); if (r?.state !== 'ridge') return 0; n = took; const p = at(R.ridge[0]), q = at(R.ridge[0] + R.ahead);
    for (let lap = 0; n > 0; n--) {
      went = f.speed; f.speed = 0; f.turning = 0; if (between(r.m, R.ridge[r.dir > 0 ? 1 : 0], r.dir) < went * went / 2 / R.stop + .03) r.dir = -r.dir; const off = go(f, talos.speed, .01); if (r.dir > 0 && r.turns && went <= .05) { const d = Math.hypot(p.x - f.x, p.z - f.z), k = Math.min(1, .1 * STEP / (d || 1)); f.x += (p.x - f.x) * k; f.z += (p.z - f.z) * k; } down(f); if (!off || r.dir < 0) continue;
      put(f, R.ridge[0], 1); f.face = Math.atan2(q.x - p.x, q.z - p.z); f.speed = R.go * STEP; f.beat = .6; f.turning = f.spin = 0; if (lap) n = (n - 1) % (lap - n) + 1; else lap = n;
    }
    return took;
  }

  /* ---------- for rules.js, the page and the tests ---------- */
  const walk = () => { const f = giant(), r = f?.round; if (!r?.clear) return null; const { off } = beside(f.x, f.z, r.m); return { m: r.m, dir: r.dir, met: r.met, ...(Math.abs(off) > 1 ? { off } : {}) }; };   // (until he has left his circle behind him he is still at his Watch)
  // The sea has given the hero back to where he came from (rules.js, ashore): that is neither smoke nor an address, and nothing for the giant to be set down for.
  const swept = () => { const r = giant()?.round; if (r) { r.hx = hero.x; r.hz = hero.z; } };
  const near = o => { const f = giant(); return !!f?.round && Math.hypot(o.x - f.x, o.z - f.z) < R.shy; };
  const read = () => { const f = giant(); return f ? { on: !!f.round, id: f.id, x: f.x, y: f.y, z: f.z, face: f.face, speed: f.speed, beat: f.beat, ...f.round, full, alone } : null; };
  function set(m, dir = 1) { const f = giant(); if (!on() || !f || !Number.isFinite(m)) return null; f.mode = 'patrol'; f.hp = talos.hp; f.speed = 0; f.beat = 0; onto(f, m, dir, 'round'); put(f, m, dir); return read(); }
  return { lead, struck, home, begin, stroll, walk, near, sole, hidden, read, set, swept, tells };
}
