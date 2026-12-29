// The great serpent's shape: where every part of it is at any moment. The rules, the tests and the picture all read it from here, so the sword hits what is drawn.
// No graphics, no chance, no clock, and nothing here acts by itself. The numbers of its fight (health, blows, choosing) are in fight.js; its mind is beasts.js.
// Metres, seconds, radians; a heading a looks along (sin a, cos a). Along the animal, d is metres behind the head's joint with the neck: 0 the joint, 3.2 the neck root, 13.05 the tip of the tail.
import { Math } from './exact.js';
import { phase } from './fight.js';

const { PI, sin, cos, hypot, atan2, min, max, abs, sqrt, acos } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, bend = a => atan2(sin(a), cos(a));

export const SERPENT = {
  names: { beast: 'the Drakon of the Grove', gift: 'Drop of Ambrosia' },
  // It lies before two olives at the grove's upper end; west of it nine metres of open shelf. stone: the flat stone with its gift, behind it, between the trunks. leash: it never goes further from the lair.
  // heard, seen: it wakes when he is heard this near (QUIET in fight.js), or stands this near before its head.
  lair: { x: 24, z: -36, leash: 26, heard: 9, seen: 14, stone: { x: 26, z: -40.9, size: 1.2, turn: .9, sink: .02, top: .18, tint: .4 } },   // stone: a flat rock like the island's others (ledges.js; tint also picks the one of the three that is level in the middle); top: how high over the ground its gift lies, which is where that stone's back is
  long: 14, head: .95, neck: 3.2, body: 9.85,   // the snout to the joint, the joint to the neck root, the neck root to the tip of the tail
  // Half its width, d metres behind the joint. It lies like a loaf: its back is `high` times as high as it is half wide, the middle of it `mid` times.
  wide: [[0, .215], [.25, .21], [1.05, .20], [4.05, .325], [6.55, .31], [13.05, .02]], high: 1.6, mid: .8,
  gap: .25, points: 46,   // the way of the neck root is kept as points so far apart, so many of them: every part of the body goes where the part before it went
  tight: .95,             // it needs this many metres of way to turn by one radian: no corner in its body
  ready: 1.35,
  settle: 36,             // so many times the links of the raised part settle
  room: .5,               // the middle of its body keeps this far from a trunk or a stone
  muzzle: .12,            // its muzzle is so much to each side of the middle of the head
  graze: .3,              // a trunk it only grazes holds the head back less and less over the outer so many metres, so the head does not leap
  // At rest: a flat spiral, the tail outside, entered from the east. out, in: its radius where the tail's tip and the snout would lie. end: where round the middle the snout would lie (south-west, towards who comes up the grove).
  coil: { out: 1.99, in: 1.09, turns: 1.45, end: -PI / 4 },
  raised: { low: 9, rate: 1.4 },   // beyond `low` metres from him it glides with its head low
  lash: { from: 4.5, bow: 2.4, away: -.35, lift: .26, lag: .12, over: .06, most: 2.5 },   // the tail swings about the body `from` metres behind the neck root; the bend is spread over `bow` metres
};
const S = SERPENT;
export const wideAt = d => { const w = S.wide; for (let i = 1; i < w.length; i++) if (d <= w[i][0]) return mix(w[i - 1][1], w[i][1], clamp((d - w[i - 1][0]) / (w[i][0] - w[i - 1][0]))); return w[w.length - 1][1]; };

/* ---------- the lair ---------- */
// The spiral, q metres in from the tail's tip (the neck root lies at S.body, the snout would lie at S.long). Before it a straight way in.
const TURN = S.coil.turns * 2 * PI, SPIRAL = (() => { const list = []; let q = 0; const n = 2000, dr = (S.coil.in - S.coil.out) / TURN; for (let i = 0; i <= n; i++) { const a = TURN * i / n, r = S.coil.out + dr * a; list.push([q, a, r]); q += hypot(r, dr) * TURN / n; } const k = S.long / list[n][0]; return list.map(([q, a, r]) => [q * k, a, r * k]); })();
function coilAt(q) {   // relative to the middle of the lair: x, z and the heading of the way in
  const start = S.coil.end - TURN; if (q < 0) { const r = SPIRAL[0][2], a = start + PI / 2; return { x: r * sin(start) + q * sin(a), z: r * cos(start) + q * cos(a), a }; }
  let lo = 0, hi = SPIRAL.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (SPIRAL[m][0] <= q) lo = m; else hi = m; } const t = clamp((q - SPIRAL[lo][0]) / (SPIRAL[hi][0] - SPIRAL[lo][0])), th = start + mix(SPIRAL[lo][1], SPIRAL[hi][1], t), r = mix(SPIRAL[lo][2], SPIRAL[hi][2], t);
  return { x: r * sin(th), z: r * cos(th), a: th + PI / 2 };
}
export function openLair(land) {
  const { x, z, stone } = S.lair; land.lair = { x, z, y: land.height(x, z), stone: { x: stone.x, z: stone.z, y: land.height(stone.x, stone.z) + stone.top }, coil: q => { const c = coilAt(q); return { x: x + c.x, z: z + c.z, a: c.a }; } }; land.things?.push({ kind: 'rock', x: stone.x, z: stone.z, y: land.height(stone.x, stone.z) - stone.sink, size: stone.size, turn: stone.turn, tint: stone.tint }); return land.lair;
}

/* ---------- the head: where its joint is, as the neck root sees it ---------- */
// Nine numbers: 0 forward along f.face, 1 to its left, 2 over the ground under it, 3 the head's turn from f.face, 4 up or down, 5 the jaw (0 shut, 1 wide open), 6 metres of the body behind the neck root that are raised too, 7 rolled over, 8 whether 0 and 1 count from the neck root (0) or from the foot of what is raised (1).
const NAP = (() => { const root = coilAt(S.body), at = coilAt(S.long - S.head - .15), dx = at.x - root.x, dz = at.z - root.z, a = root.a; return [dx * sin(a) + dz * cos(a), dx * cos(a) - dz * sin(a), .66, bend(at.a - a) - 1.0, -.10, 0, 0, 0, 0]; })();   // asleep: the head laid outward over its own coil
const WAIT = [1.25, 0, 2.1, 0, -.24, 0, 0, 0, 0], GLIDE = [2.5, 0, .72, 0, -.04, 0, 0, 0, 0];
const BLEND = { asleep: .9, rise: 1.2, hunt: .5, blow: .22, rest: .28, reel: .16, dazed: .32, gripped: .2, home: .8, dead: .5 };   // seconds in which it leaves the place it had
const COILED = { strike: [.55, .20, 2.2, 0, -.30, .30, 0, 0, 0], double: [.70, .12, 2.1, 0, -.25, .26, 0, 0, 0], rear: [1.15, 0, 4.1, 0, -.62, .25, 2.0, 0, 1] };
const shot = x => { x = clamp((x - .42) / .58); return Math.pow(x, 1.7); };   // the flash, a held breath, then the whole neck at once
// Along its face and to its left: where a point of the world lies, seen from the neck root.
const seenFrom = (f, p) => { const dx = p.x - f.x, dz = p.z - f.z, s = sin(f.face), c = cos(f.face); return [dx * s + dz * c, dx * c - dz * s]; };

function goal(f) {
  const t = f.t, m = f.mode, b = f.blow;
  if (m === 'asleep') return NAP;
  if (m === 'dead') return [2.55, .35, .17, .25, 0, .30, 0, .9 * ease((t - .5) / 1.4), 0];
  if (m === 'dazed' || m === 'gripped') return [2.75, .10, .18, .06, -.02, .42, 0, 0, 0];
  if (m === 'rest') { const w = f.was ?? WAIT; return [clamp(w[0], 2.1, 2.85), clamp(w[1], -.5, .5), .24, w[3] * .3, -.02, .12, 0, 0, 0]; }
  if (m === 'reel') { const s = f.cast ?? f.side ?? 1, up = [1.55, 1.05 * s, 2.0, .9 * s, .45, .8, 0, 0, 0], low = [2.15, .95 * s, .70, .25 * s, -.15, .45, 0, 0, 0], k = ease((t - .16) / .36); return up.map((v, i) => mix(v, low[i], k)); }
  if (m === 'blow' && b) {
    const { p, still } = phase(f);
    if (b.id === 'lash') { const s = -(b.side ?? 1), back = [1.15, 1.05 * s, 1.75, .85 * s, -.15, .25, 0, 0, 0], on = [1.6, -.5 * s, 1.5, -.5 * s, -.2, .5, 0, 0, 0], k = ease(p - 1); return p <= 1 ? back : back.map((v, i) => mix(v, on[i], k)); }
    const c = [...COILED[b.id]]; c[1] += .05 * sin(still * 5) * (b.id === 'rear' ? 3 : 1); if (p <= 1) return c;
    if (b.id === 'rear') {   // it falls like a tree on the place he stood at when the flash came: the middle of the head comes down there
      const [u, v] = b.aim ? seenFrom(f, b.aim) : [3.4, 0], far = clamp(hypot(u, v), 2.6, 3.6), a = atan2(v, u), end = [(far - .5) * cos(a), (far - .5) * sin(a), .20, a, .02, .10, 0, 0, 0], k = Math.pow(clamp(p - 1), 1.6), lean = k * PI / 2;
      if (p >= 2) return end;
      return [c[0] + (end[0] - c[0]) * sin(lean), c[1] + (end[1] - c[1]) * sin(lean), end[2] + (c[2] - end[2]) * cos(lean), a * k, mix(c[4], end[4] - .9 * sin(2 * lean) * .5, k), mix(.7, end[5], ease((p - 1.5) * 2.2)) * ease((p - 1) * 6) + c[5] * (1 - ease((p - 1) * 6)), mix(c[6], 0, k), 0, 1 - ease(k * 1.4)];
    }
    // strike, double: along its face, to his chest as he stood at the flash, no further than the blow reaches
    const far = b.aim ? clamp(hypot(b.aim.x - f.x, b.aim.z - f.z) - .3, 1.3, b.reach ?? 3.6) : b.reach ?? 3.6, down = ease((2.2 - far) / .9), end = [far - S.head * mix(.97, .85, down), 0, mix(1.04, 1.35, down), 0, mix(.24, -.55, down), 1, 0, 0, 0], k = shot(p - 1), out = c.map((v, i) => mix(v, end[i], k));   // the jaws open on the way and the crown goes back with them
    if (p < 2) out[5] = mix(c[5], 1, ease((p - 1) * 1.5)); else { const q = ease((p - 2) * 8); out[5] = mix(1, .12, q); out[4] = mix(end[4], end[4] - .34, q); } return out;
  }
  const w = WAIT.map((v, i) => mix(GLIDE[i], v, ease(f.high ?? 1)));
  if (m === 'home') return GLIDE; w[1] += .10 * sin(t * 1.7); w[2] += .05 * sin(t * 1.1 + 1); return w;
}
// The eight numbers now. f.was is where it was when the present mode or blow began (mark), so the head never leaps.
function pose(f) { const to = goal(f), w = ease((f.mode === 'blow' && f.blow ? f.blow.t : f.t) / (BLEND[f.mode] ?? .3)); return !f.was || w >= 1 ? [...to] : to.map((v, i) => mix(f.was[i], v, w)); }

/* ---------- the whole animal ---------- */
// shapeOf(land) gives the questions one may ask. f: { x, z, face, way, trail, mode, t, blow, was, high, side, cast }: x, z the neck root, face where the forebody points, way where the body is heading there.
export function shapeOf(land) {
  const N = S.points, G = S.gap, H = land.height, mean = (x, z, a) => { const s = sin(a) * .5, c = cos(a) * .5, h = H(x, z); return max((H(x + s, z + c) + 2 * h + H(x - s, z - c)) / 4, h - .02); };
  const X = new Float64Array(N + 1), Z = new Float64Array(N + 1), A = new Float64Array(N + 1), D = new Float64Array(N + 1), L = new Float64Array(N + 1);   // the ground's part: places, headings, metres behind the neck root, how far it lies on itself
  const M = 20, nx = new Float64Array(M + 1), ny = new Float64Array(M + 1), nz = new Float64Array(M + 1), nd = new Float64Array(M + 1);   // the raised part, from its foot to the joint
  let key = [], count = 0, foot = 0, joint = null; const LOW = new Set(['rest', 'dazed', 'gripped', 'dead']);

  // Called by whoever moves it: the neck root is now here. Points are laid where it went.
  function lay(f) { const q = f.trail; let guard = 0; for (;;) { const dx = f.x - q[0], dz = f.z - q[1], d = hypot(dx, dz); if (d < G || guard++ > 40) break; const k = G / d; q.unshift(q[0] + dx * k, q[1] + dz * k, q[2] + bend(f.way - q[2]) * k); } q.length = min(q.length, 3 * N); }
  // In its coil, asleep. at: metres still to go along the spiral (0: at rest).
  function rest(f, at = 0) { const c = q => land.lair.coil(q), r = c(S.body - at); f.x = r.x; f.z = r.z; f.way = bend(r.a); f.trail = []; for (let i = 0; i < N; i++) { const p = c(S.body - at - i * G); f.trail.push(p.x, p.z, bend(p.a)); } return f; }
  // A straight animal, for tests and the practice fight.
  function stretch(f) { f.trail = []; for (let i = 0; i < N; i++) f.trail.push(f.x - sin(f.way) * G * i, f.z - cos(f.way) * G * i, f.way); return f; }

  function swing(b, w) {   // how far the tail has turned about its root, for a part w (0 at the pivot, 1 at the tip); at contact the part .6 points where it aims
    const { away, lag, over } = S.lash, to = b.turn ?? 0, s = Math.sign(to) || 1, at = b.contact ?? 1.05, flash = b.glint ?? at - .45, t = b.t + lag * (.6 - w), d = t - at, lead = max(.05, at - flash);
    if (d <= 0) { const x = clamp((t - flash) / lead); return mix(s * away * ease(b.t / (b.coil ?? .5)), to, Math.pow(x, 1.8)); }
    return to + 1.8 * (to - s * away) / lead * over * (1 - Math.exp(-d / over));
  }
  function spine(f) {
    const q = f.trail, d0 = hypot(f.x - q[0], f.z - q[1]); count = min(N, q.length / 3) + 1; X[0] = f.x; Z[0] = f.z; A[0] = f.way; D[0] = 0;
    for (let i = 1; i < count; i++) { X[i] = q[i * 3 - 3]; Z[i] = q[i * 3 - 2]; A[i] = q[i * 3 - 1]; D[i] = d0 + (i - 1) * G; }
    const b = f.mode === 'blow' && f.blow?.id === 'lash' ? f.blow : null;
    if (b) {   // the rear swings: every link only turns, so nothing grows longer
      const from = S.lash.from; let px = 0, pz = 0, pa = 0;
      for (let i = 1; i < count; i++) { if (D[i] <= from) continue; const w = clamp((D[i] - from) / (S.body - from)), g = ease((D[i] - from) / S.lash.bow), ox = X[i], oz = Z[i], oa = A[i], first = D[i - 1] <= from, dx = ox - (first ? X[i - 1] : px), dz = oz - (first ? Z[i - 1] : pz), k = swing(b, w) * g, s = sin(k), c = cos(k); px = ox; pz = oz; X[i] = X[i - 1] + dx * c + dz * s; Z[i] = Z[i - 1] - dx * s + dz * c; A[i] = oa + k; pa = oa; }
    }
    // Where it lies over an older part of itself it climbs that part.
    for (let i = count - 1; i >= 0; i--) { let up = 0; const ri = wideAt(S.neck + D[i]); for (let j = i + 7; j < count; j++) { if (D[j] > S.body) break; const rj = wideAt(S.neck + D[j]), dx = X[i] - X[j], dz = Z[i] - Z[j], far = ri + rj + .12; if (abs(dx) > far || abs(dz) > far) continue; const d = hypot(dx, dz); if (d < far) up = max(up, (L[j] + S.high * rj) * ease((far - d) / (.12 + .5 * ri))); } L[i] = up; }
    for (let i = 1; i < count; i++) L[i] = max(L[i], L[i - 1] - .13); for (let i = count - 2; i >= 0; i--) L[i] = max(L[i], L[i + 1] - .13);
    if (b) { const { p } = phase(f), up = S.lash.lift * (p < 2 ? ease(p * 1.2) : 1 - ease((p - 2) * 1.6)); for (let i = 0; i < count; i++) if (D[i] > S.lash.from) L[i] += up * ease((D[i] - S.lash.from) / 2.2); }
  }
  // The body on the ground, s metres behind the neck root: x, z, heading a, y where its belly lies, lift (how much of that is its own coils), r half its width.
  function onGround(s, out = {}) {
    s = clamp(s, 0, D[count - 1]); let i = s <= D[1] ? 0 : min(count - 2, 1 + Math.floor((s - D[1]) / G)); while (i < count - 2 && D[i + 1] < s) i++; const h = D[i + 1] - D[i], t = h > 1e-9 ? (s - D[i]) / h : 0, t2 = t * t, t3 = t2 * t, k0 = 2 * t3 - 3 * t2 + 1, k1 = t3 - 2 * t2 + t, k2 = 3 * t2 - 2 * t3, k3 = t3 - t2;
    out.x = k0 * X[i] + k2 * X[i + 1] - h * (k1 * sin(A[i]) + k3 * sin(A[i + 1])); out.z = k0 * Z[i] + k2 * Z[i + 1] - h * (k1 * cos(A[i]) + k3 * cos(A[i + 1])); out.a = A[i] + bend(A[i + 1] - A[i]) * t;
    out.lift = mix(L[i], L[i + 1], t); out.y = mean(out.x, out.z, out.a) + out.lift; out.r = wideAt(S.neck + s); return out;
  }
  // The raised part: from its foot on the ground to the joint, always as long as it is. It leaves the ground the way the body lies, arrives the way the head looks, takes up its spare length in an S
  // and bends as little as it can, as a spine does: a rough curve of the right length first, then its links settle (always the same number of times, so it is the same for the same moment).
  const base = {}, foot2 = {}, fine = 24, gx = new Float64Array(fine + 1), gy = new Float64Array(fine + 1), gz = new Float64Array(fine + 1), gd = new Float64Array(fine + 1);
  function rough(k, B, J, T0, T1, c, side, wave) {
    const m = c * k, w = wave * k; let long = 0; for (let i = 0; i <= fine; i++) { const t = i / fine, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * m, d = 3 * t2 - 2 * t3, e = (t3 - t2) * m, o = w * sin(2 * PI * t);
      gx[i] = a * B[0] + b * T0[0] + d * J[0] + e * T1[0] + o * side[0]; gy[i] = a * B[1] + b * T0[1] + d * J[1] + e * T1[1]; gz[i] = a * B[2] + b * T0[2] + d * J[2] + e * T1[2] + o * side[1]; if (i) long += hypot(gx[i] - gx[i - 1], gy[i] - gy[i - 1], gz[i] - gz[i - 1]); gd[i] = long; }
    return long;
  }
  const links = (l, times) => { for (let n = 0; n < times; n++) for (let k = 1; k < M - 1; k++) { const i = n % 2 ? M - 1 - k : k, j = i + 1, dx = nx[j] - nx[i], dy = ny[j] - ny[i], dz = nz[j] - nz[i], d = hypot(dx, dy, dz) || 1e-9, w = (i === 1 ? 0 : 1) + (j === M - 1 ? 0 : 1); if (!w) continue; const q = (d - l) / d / w; if (i > 1) { nx[i] += dx * q; ny[i] += dy * q; nz[i] += dz * q; } if (j < M - 1) { nx[j] -= dx * q; ny[j] -= dy * q; nz[j] -= dz * q; } } };
  function neck(f) {
    const p = pose(f), s = sin(f.face), c = cos(f.face); foot = max(0, p[6]); onGround(foot, base); const r0 = S.mid * base.r, long = S.neck + foot, l = long / M; onGround(foot + .5, foot2); const B = [base.x, base.y + r0, base.z], T0 = [sin(base.a), (base.y - foot2.y) / .5, cos(base.a)], l0 = hypot(...T0); for (let i = 0; i < 3; i++) T0[i] /= l0;
    const ox = mix(f.x, base.x, p[8]), oz = mix(f.z, base.z, p[8]); let x = ox + p[0] * s + p[1] * c, z = oz + p[0] * c - p[1] * s, yaw = f.face + p[3], pitch = p[4], held = 0, turn = 0;
    // Its head stays out of the wood. A bite ends at the bark of a trunk that stands in its way: the head is held back on that line, bows down where no room is left for that, and leans aside from a trunk it only grazes.
    // Lying after a blow, dazed or dead it lies beside the trunk, the whole neck turned a little. (Gliding and waiting it points past the trunks: beasts.js.) From one to the other in .3 s, from where it was (f.was).
    const b = f.mode === 'blow' ? f.blow : null, bites = !!b && b.id !== 'lash', lies = LOW.has(f.mode), e = ease(b?.id === 'rear' ? b.lit ? (b.t - b.glint) / .25 : 0 : (b ? b.t : f.t) / .3), held0 = f.mode === 'asleep' ? 0 : f.was?.[9] ?? 0, turn0 = f.mode === 'asleep' ? 0 : f.was?.[10] ?? 0;
    if (bites || lies || (held0 || turn0) && e < 1) {
      const nx = x + sin(yaw) * cos(pitch) * S.head - f.x, nz = z + cos(yaw) * cos(pitch) * S.head - f.z, D = hypot(nx, nz) || 1, to = atan2(nx, nz); turn = mix(turn0, lies ? aside(f) : 0, lies ? ease(f.t / .2) : e); held = mix(held0, bites ? D - reachTo(f.x, f.z, nx / D, nz / D, D) : 0, lies ? ease((f.t - .1) / .3) : e);   // from the bark: first aside, then down
      if (turn) { const dx = x - f.x, dz = z - f.z, ts = sin(turn), tc = cos(turn); x = f.x + dx * tc + dz * ts; z = f.z - dx * ts + dz * tc; yaw += turn; }
      if (held > 0) {
        const ux = sin(to + turn), uz = cos(to + turn), back = clamp((x - f.x) * ux + (z - f.z) * uz - .35, 0, held); x -= ux * back; z -= uz * back; if (held > back) pitch -= acos(clamp(cos(pitch) - (held - back) / S.head)) - abs(pitch);
        if (bites) for (const m of [0, .5, 1]) for (const t of trunks) { const px = x + sin(yaw) * cos(pitch) * S.head * m - t.x, pz = z + cos(yaw) * cos(pitch) * S.head * m - t.z, off = hypot(px, pz) || 1, over = max(e, min(1, 4 * held0)) * (t.r + S.muzzle - off); if (over > 0) { x += px / off * over; z += pz / off * over; } }
      }
    }
    yaw = bend(yaw);
    let y = mean(x, z, f.face) + p[2]; const ground = y - p[2]; if (held > 0) y = max(y, ground + S.muzzle - sin(pitch) * S.head);   // bowed before a trunk, its snout does not go into the ground
    const d = hypot(x - B[0], y - B[1], z - B[2]), far = .97 * long; if (d > far) { const k = far / d; x = B[0] + (x - B[0]) * k; y = B[1] + (y - B[1]) * k; z = B[2] + (z - B[2]) * k; }
    const J = [x, y, z], T1 = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)], ch = hypot(x - B[0], y - B[1], z - B[2]), hx = x - B[0], hz = z - B[2], hl = hypot(hx, hz), sd = f.side ?? 1, k0 = hl > .05 ? 1 - ease(held / .4) : 0, sx = mix(c, hz / (hl || 1), k0), sz = mix(-s, -hx / (hl || 1), k0), sl = hypot(sx, sz) || 1, side = [sx / sl * sd, sz / sl * sd], taut = .85 * ease((ch / long - .84) / .13), wave = mix(.10, .22, 1 - ease((p[2] - .3) / 1.2));
    if (taut > 0) { T0[0] = mix(T0[0], hx / ch, taut); T0[1] = mix(T0[1], (y - B[1]) / ch, taut); T0[2] = mix(T0[2], hz / ch, taut); const n = hypot(...T0); for (let i = 0; i < 3; i++) T0[i] /= n; }   // stretched out, it leaves the ground towards where it reaches
    let lo = 0, hi = 1; while (hi < 14 && rough(hi, B, J, T0, T1, ch, side, wave) < long) { lo = hi; hi *= 1.6; } for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2; if (rough(k, B, J, T0, T1, ch, side, wave) < long) lo = k; else hi = k; } const got = rough((lo + hi) / 2, B, J, T0, T1, ch, side, wave);
    for (let i = 0, j = 0; i <= M; i++) { const want = got * i / M; while (j < fine - 1 && gd[j + 1] < want) j++; const t = clamp((want - gd[j]) / max(1e-9, gd[j + 1] - gd[j])); nx[i] = mix(gx[j], gx[j + 1], t); ny[i] = mix(gy[j], gy[j + 1], t); nz[i] = mix(gz[j], gz[j + 1], t); }
    nx[1] = B[0] + T0[0] * l; ny[1] = B[1] + T0[1] * l; nz[1] = B[2] + T0[2] * l; nx[M - 1] = x - T1[0] * l; ny[M - 1] = y - T1[1] * l; nz[M - 1] = z - T1[2] * l;
    for (let n = 0; n < S.settle; n++) {
      for (let k = 2; k < M - 1; k++) { const i = n % 2 ? M - k : k; nx[i] += .8 * ((-nx[i - 2] + 4 * nx[i - 1] + 4 * nx[i + 1] - nx[i + 2]) / 6 - nx[i]); ny[i] += .8 * ((-ny[i - 2] + 4 * ny[i - 1] + 4 * ny[i + 1] - ny[i + 2]) / 6 - ny[i]); nz[i] += .8 * ((-nz[i - 2] + 4 * nz[i - 1] + 4 * nz[i + 1] - nz[i + 2]) / 6 - nz[i]); }
      links(l, 2); if (n % 4 === 3) for (let i = 2; i < M - 1; i++) ny[i] = max(ny[i], H(nx[i], nz[i]) + .15);
    }
    links(l, 12); nd[0] = 0; for (let i = 1; i <= M; i++) nd[i] = nd[i - 1] + hypot(nx[i] - nx[i - 1], ny[i] - ny[i - 1], nz[i] - nz[i - 1]);
    joint = { x, y, z, yaw, pitch, jaw: p[5], roll: p[7], long, ground, held, turn };
  }
  // How far a head comes along a line (from x0, z0 towards ux, uz, D metres at most) before a trunk or a stone a metre high: D where none stands in its way. trunks: those that stood near.
  const trunks = new Set();
  function reachTo(x0, z0, ux, uz, D) {
    trunks.clear(); if (land.near) for (let m = 0; m < D + .9; m += .9) for (const t of land.near(x0 + ux * min(m, D), z0 + uz * min(m, D)) ?? []) if (t.r !== undefined && !(t.top !== undefined && t.top < H(t.x, t.z) + 1)) trunks.add(t);
    let q = D; for (const t of trunks) {
      const dx = t.x - x0, dz = t.z - z0, u = dx * ux + dz * uz, off = abs(dx * uz - dz * ux), R = t.r + S.muzzle; if (u <= 0 || off >= R) continue;
      const bark = u - sqrt(R * R - off * off); if (bark < D) q = min(q, mix(D, max(0, bark), ease((R - off) / min(S.graze, R)))); } return q;
  }
  // Could its head point that way, D metres from the neck root, and touch no trunk?
  const ahead = (f, a, D) => reachTo(f.x, f.z, sin(a), cos(a), D) === D;
  // How far must the neck turn aside to lie beside a trunk? Reckoned for the place the head is on its way to, so the answer stays the same until it is there.
  function aside(f) {
    const g = goal(f), a = f.face + g[3], s = sin(f.face), c = cos(f.face), l = cos(g[4]) * S.head, x = g[0] * s + g[1] * c + sin(a) * l, z = g[0] * c - g[1] * s + cos(a) * l, D = hypot(x, z), to = atan2(x, z);
    for (let n = 0; n <= 12; n++) for (const k of n ? [1, -1] : [1]) if (ahead(f, to + k * n * .1, D)) return k * n * .1; return 0;
  }
  function build(f) { const b = f.blow, now = [f.x, f.z, f.face, f.way, f.mode, f.t, b?.id, b?.t, b?.aim?.x, b?.aim?.z, b?.turn, b?.glint, f.trail[0], f.trail[1], f.trail.length, f.high, f.side, f.cast, f.was]; if (joint && now.every((v, i) => v === key[i])) return; key = now; spine(f); neck(f); }

  // d metres behind the head's joint (0 to 13.05): the middle of the animal there, with a and up the way towards the head, r half its width, on: whether it lies on the ground. This is what the bones follow.
  function alongAt(f, d, out = {}) {
    build(f); const long = joint.long; if (d >= long) { onGround(d - S.neck, out); out.y += S.mid * out.r; out.up = 0; out.on = true; return out; }
    const s = nd[M] * (1 - clamp(d / long)); let i = 0; while (i < M - 1 && nd[i + 1] < s) i++; const t = clamp((s - nd[i]) / max(1e-9, nd[i + 1] - nd[i])), dx = nx[i + 1] - nx[i], dy = ny[i + 1] - ny[i], dz = nz[i + 1] - nz[i];
    out.x = nx[i] + dx * t; out.y = ny[i] + dy * t; out.z = nz[i] + dz * t; out.a = atan2(dx, dz); out.up = atan2(dy, hypot(dx, dz)); out.r = wideAt(d); out.on = false; out.lift = 0; return out;
  }
  const headAt = (f, out = {}) => { build(f); return Object.assign(out, joint); };
  // m metres before the joint, in the head: .95 is the snout, .8 the fangs.
  const before = (f, m, out = {}) => { build(f); const { x, y, z, yaw, pitch } = joint; out.x = x + sin(yaw) * cos(pitch) * m; out.y = y + sin(pitch) * m; out.z = z + cos(yaw) * cos(pitch) * m; return out; };
  const spineAt = (f, s, out = {}) => { build(f); return onGround(s, out); };
  // What a blade can meet. y: the middle. damage, balance: how many times the blow's own.
  function partsOf(f) {
    const out = [{ name: 'head', ...before(f, .45), r: .45, damage: 1.4, balance: 1.5 }], add = (name, d, r, damage, balance) => { const p = alongAt(f, d); out.push({ name, x: p.x, y: p.y, z: p.z, r, damage, balance, d }); };
    add('neck', .9, .35, .8, .6); add('neck', 2.1, .35, .8, .6); for (let d = 3.3; d < 10; d += 1.2) add('body', d, .38, .5, .2); add('tail', 10.6, .25, .6, .3); add('tail', 11.6, .18, .6, .3); add('tail', 12.6, .12, .6, .3); return out;
  }
  // Where the blow under way is measured from, for escape() in fight.js. Strike and double: the neck root. Lash: the place on its body the tail swings about. Rear: where it comes down (before a trunk, if one holds it up).
  function blowFrom(f, b = f.blow) { build(f); if (b?.id === 'lash') { const p = onGround(S.lash.from); return { x: p.x, y: p.y - p.lift, z: p.z, face: b.at ?? p.a + PI }; } if (b?.id === 'rear' && b.aim) { const { x, z } = joint.held > .3 ? before(f, .45) : b.aim; return { x, y: H(x, z), z, face: f.face }; } return { x: f.x, y: f.y ?? H(f.x, f.z), z: f.z, face: f.face }; }
  // It strikes and rears only out of a body that lies more or less towards him; otherwise it has to glide round first.
  const faces = (f, to) => abs(bend(to - f.way)) < S.ready;
  // Can the tail reach him, and how far must it turn? { at: his bearing from the pivot, turn, far }, or null where that is more than it can turn, or a trunk stands in its way.
  function lashTo(f, o) {
    build(f); const p = onGround(S.lash.from), q = onGround(S.lash.from + .6 * (S.body - S.lash.from)), at = atan2(o.x - p.x, o.z - p.z), turn = bend(at - atan2(q.x - p.x, q.z - p.z)); if (abs(turn) > S.lash.most) return null;
    const b = { id: 'lash', turn, contact: 1.05, glint: .6, coil: .5, t: 0 }, g = { ...f, mode: 'blow', blow: b, was: null }; let free = true; for (let t = .65; t <= 1.3 && free; t += .05) { b.t = t; spine(g); for (let s = S.lash.from + .8; s < S.body && free; s += .5) { const c = onGround(s); if (near(c.x, c.z, c.r + .08)) free = false; } } key = []; return free ? { at, turn, far: hypot(o.x - p.x, o.z - p.z) } : null;
  }
  // After a lash the body lies where the tail came to rest: the way it keeps is laid anew.
  function settle(f) { build(f); const q = f.trail; for (let i = 1; i < count; i++) { q[i * 3 - 3] = X[i]; q[i * 3 - 2] = Z[i]; q[i * 3 - 1] = A[i]; } key = []; }
  // Is something solid within r of this place?
  function near(x, z, r) { const list = land.near?.(x, z); if (list) for (const s of list) { if (s.top !== undefined && s.top < H(x, z) + .3) continue; if (s.r !== undefined ? hypot(x - s.x, z - s.z) < s.r + r : (() => { const c = cos(s.turn || 0), n = sin(s.turn || 0), dx = x - s.x, dz = z - s.z; return abs(dx * c - dz * n) < s.w / 2 + r && abs(dx * n + dz * c) < s.d / 2 + r; })()) return true; } return false; }

  // It glides: `dist` metres, its way turning towards `want` as fast as its body allows, round what is solid and inside its leash. Looks `ahead` metres along the arcs it could take.
  // False when there is no way on (a trunk before it and one beside it, or the end of its leash): then it only turns where it lies, by the shorter side, until one opens. A few ticks, seldom.
  function glide(f, want, dist, ahead = 2.6) {
    const lair = land.lair ?? f.home, STEPS = 8, d = ahead / STEPS, far = lair ? max(S.lair.leash, hypot(f.x - lair.x, f.z - lair.z)) : Infinity, turn = dist / S.tight;
    const free = (way, to) => { let a = way, x = f.x, z = f.z; for (let i = 0; i < STEPS; i++) { a += clamp(bend(to - a), -d / S.tight, d / S.tight); x += sin(a) * d; z += cos(a) * d; if (near(x, z, S.room) || lair && hypot(x - lair.x, z - lair.z) > far) return false; } return true; };
    const arc = way => { for (let n = 0; n <= 12; n++) for (const s of n ? [1, -1] : [1]) if (free(way, want + s * n * .25)) return want + s * n * .25; return null; };   // the free heading nearest to the one it wants
    const best = arc(f.way);
    if (best === null) { const side = Math.sign(bend(want - f.way)) || 1; for (let n = 1; n <= 12; n++) for (const s of [side, -side]) if (arc(f.way + s * n * .25) !== null) { f.way = bend(f.way + s * turn); return false; } return false; }
    f.way = bend(f.way + clamp(bend(best - f.way), -turn, turn)); f.x += sin(f.way) * dist; f.z += cos(f.way) * dist; lay(f); f.y = H(f.x, f.z) + spineLift(f); return true;
  }
  const spineLift = f => { build(f); return L[0]; };
  // Call it just before a new mode or a new blow begins: the head will start from where it is (the last two numbers: how far a trunk held it back, and turned it aside).
  const mark = f => { build(f); const { held, turn } = joint; f.was = [...pose(f), held, turn]; return f; };
  return { rest, stretch, lay, glide, ahead, mark, settle, headAt, before, alongAt, spineAt, partsOf, blowFrom, faces, lashTo, near, poseOf: pose };
}
