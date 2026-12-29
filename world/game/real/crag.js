// Rock faces. The land is a grid of heights, and where it falls steeply its triangles are pulled long and flat. Here they are split up and pushed in and out to ledges, cracks and folds.
// Only faces too steep to walk on are touched, and they mostly go inwards, so the road beside a wall stays free.
import { Math } from '../exact.js';
const M = 32, table = (() => { let s = 4711; const t = new Float32Array(M * M * M); for (let i = 0; i < t.length; i++) { s = s * 16807 % 2147483647; t[i] = s / 2147483647; } return t; })();
function cloud(x, y, z) {   // soft random value 0 to 1 in space
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), i0 = i & 31, i1 = i + 1 & 31, j0 = (j & 31) * M, j1 = (j + 1 & 31) * M, k0 = (k & 31) * M * M, k1 = (k + 1 & 31) * M * M;
  const p = table[i0 + j0 + k0] + (table[i1 + j0 + k0] - table[i0 + j0 + k0]) * a, q = table[i0 + j1 + k0] + (table[i1 + j1 + k0] - table[i0 + j1 + k0]) * a, r = table[i0 + j0 + k1] + (table[i1 + j0 + k1] - table[i0 + j0 + k1]) * a, s = table[i0 + j1 + k1] + (table[i1 + j1 + k1] - table[i0 + j1 + k1]) * a, e = p + (q - p) * b; return e + (r + (s - r) * b - e) * c;
}
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// How far the face stands out at a point of space, in metres: beds of stone with a lip and a hollow below it, upright cracks, big folds, rough grain.
function relief(x, y, z) {
  const bend = cloud(x * .045, y * .03, z * .045), bed = (y + 7 * bend) / (2.6 + 1.6 * cloud(x * .02 + 9, 3, z * .02)), f = bed - Math.floor(bed), n = Math.floor(bed), lip = soft(0, .16, f) * (1 - .75 * soft(.2, 1, f)) * (.35 + .9 * cloud(x * .11 + n * 5.3, n * 3.1, z * .11));
  const c = cloud(x * .23, y * .045, z * .23), crack = Math.pow(1 - Math.abs(2 * c - 1), 9), fold = cloud(x * .085 + 4, y * .05, z * .085), grain = cloud(x * .7, y * .9, z * .7) + .5 * cloud(x * 1.7, y * 1.9, z * 1.7);
  return -1.5 + 2.1 * (fold - .5) + 1.05 * lip - 1.35 * crack + .42 * (grain - .75);
}

// Refines the steep triangles of one square of land. P, U, C: places, directions (Int8, 4 each) and coarse heights; list: triangles. Returns new ones.
// keep(x, z), if given: true where the land must be drawn exactly where land.height puts it (what game/tomb.js dug: walls and floors stand on it), so it is split but not pushed.
export function carve(P, U, C, list, longest, smooth, keep = null) {
  const p = Array.from(P), n = new Array(U.length / 4 * 3), c = Array.from(C), out = [], mid = new Map(), steep = i => n[i * 3 + 1] < .80; for (let i = 0; i < U.length / 4; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = U[i * 4 + k] / 127;
  const long = (a, b) => (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2, L = longest * longest;
  const half = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mid.get(key); if (m === undefined) { m = p.length / 3; for (let k = 0; k < 3; k++) p.push((p[a * 3 + k] + p[b * 3 + k]) / 2); const x = n[a * 3] + n[b * 3], y = n[a * 3 + 1] + n[b * 3 + 1], z = n[a * 3 + 2] + n[b * 3 + 2], l = Math.hypot(x, y, z) || 1; n.push(x / l, y / l, z / l); c.push((c[a] + c[b]) / 2); mid.set(key, m); } return m; };
  const cut = (a, b, d, deep) => { const ab = long(a, b), bd = long(b, d), da = long(d, a), top = Math.max(ab, bd, da); if (top <= L || deep > 14) { out.push(a, b, d); return; } if (top === ab) { const m = half(a, b); cut(a, m, d, deep + 1); cut(m, b, d, deep + 1); } else if (top === bd) { const m = half(b, d); cut(a, b, m, deep + 1); cut(a, m, d, deep + 1); } else { const m = half(d, a); cut(a, b, m, deep + 1); cut(m, b, d, deep + 1); } };
  for (let i = 0; i < list.length; i += 3) cut(list[i], list[i + 1], list[i + 2], 0);
  const total = p.length / 3, Q = new Float32Array(p), V = new Int8Array(total * 4), K = new Float32Array(c), h = .22;
  for (let i = 0; i < total; i++) {
    let nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2]; const held = keep ? keep.hold ? keep.hold(p[i * 3], p[i * 3 + 2]) : +keep(p[i * 3], p[i * 3 + 2]) : 0, w = soft(.80, .60, ny) * (1 - held);   // keep.hold: beside what was dug the rock is pushed in less and less
    if (w > 0) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], d = relief(x, y, z), gx = (relief(x + h, y, z) - d) / h, gy = (relief(x, y + h, z) - d) / h, gz = (relief(x, y, z + h) - d) / h, l = Math.hypot(nx, .12, nz), ox = nx / l, oy = .12 / l, oz = nz / l; Q[i * 3] += ox * d * w; Q[i * 3 + 1] += oy * d * w; Q[i * 3 + 2] += oz * d * w; K[i] = Q[i * 3 + 1]; const along = gx * nx + gy * ny + gz * nz, s = w * smooth; nx -= (gx - along * nx) * s; ny -= (gy - along * ny) * s; nz -= (gz - along * nz) * s; }
    const l = 127 / Math.hypot(nx, ny, nz); V[i * 4] = nx * l; V[i * 4 + 1] = ny * l; V[i * 4 + 2] = nz * l;
  }
  return { P: Q, U: V, C: K, list: total > 65535 ? new Uint32Array(out) : new Uint16Array(out) };
}

/* ---------- the cliffs as they are drawn (ground.js) ----------
   carve() above stays as it is: game/tomb.js sets things down by it, and tools/setdown.mjs checks by it. What one sees is hewn here, from the same heights. */

// One bed of stone is broken by upright joints into blocks. Returns how far the block at (x, z) in bed n stands out (0 to 1) and, in `joint`, 1 in the crack between two blocks.
let joint = 0;
function block(x, z, n, size) {
  const u = x / size, v = z / size, i0 = Math.floor(u), j0 = Math.floor(v); let d1 = 9, d2 = 9, k1 = 0, k2 = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const k = (i & 31) + (j & 31) * M + (n * 7 & 31) * M * M, a = i + .15 + .7 * table[k] - u, b = j + .15 + .7 * table[k + 5077 & 32767] - v, g = a * a + b * b; if (g < d1) { d2 = d1; k2 = k1; d1 = g; k1 = k; } else if (g < d2) { d2 = g; k2 = k; } }
  const gap = (Math.sqrt(d2) - Math.sqrt(d1)) * size, t = soft(0, .7, gap), a = table[k1 + 911 & 32767], b = table[k2 + 911 & 32767]; joint = 1 - soft(0, .55, gap); return (a + b) / 2 * (1 - t) + a * t;
}
// How far the drawn face stands out at a point, in metres, mostly inwards: beds of unequal height, each with a lip, a slope above it and blocks of its own; cracks, big folds, rough grain.
// fine: 1 where the triangles are small enough to show beds, 0 where only the folds are left. What is smaller than a triangle does not vanish: single corners fall into it and the wall gets pits.
const MEAN = -1.25, OUT = .1;
function face(x, y, z, fine) {
  const a = cloud(x * .13 + 11, y * .07, z * .13) - .5, b = cloud(x * .13, y * .07 + 6, z * .13 + 3) - .5, fold = cloud(x * .085 + 4, y * .05, z * .085) - .5; x += 4.4 * a; z += 4.4 * b; let d = MEAN + 2.1 * fold;
  if (fine > 0) {
    const raw = (y + 4.6 * cloud(x * .045, y * .03, z * .045)) / (2.6 + 1.6 * cloud(x * .02 + 9, 3, z * .02)), bed = raw + .55 * (cloud(3.3, raw * .62, 8.1) - .5) + 1.7 * (cloud(5.7, raw * .23, 1.9) - .5), n = Math.floor(bed), f = bed - n, out = block(x, z, n, 2.4 + 1.8 * table[n * 13 & 1023]), strong = (.35 + .9 * cloud(x * .11 + n * 5.3, n * 3.1, z * .11)) * (.35 + 1.2 * out) * (.25 + 1.2 * table[n * 37 + 11 & 1023]);   // thick beds and thin ones, and some that hardly stand out: with all of them alike a flank in a high sun was striped like a zebra
    const lip = soft(0, .3, f) * (1 - .72 * soft(.34, 1, f)) * strong, crack = (1 - Math.abs(2 * cloud(x * .23, y * .045, z * .23) - 1)) ** 3 * soft(.35, .7, cloud(x * .06, y * .06 + 9, z * .06));
    d += fine * (1.25 * (lip - .3) - 1.1 * crack - .3 * joint * soft(.05, .35, f) * (1 - soft(.8, 1, f)) + .3 * (cloud(x * .7, y * .9, z * .7) - .5));
  }
  return d > OUT ? OUT : d;   // the camera and feet keep to the land as the rules have it: nothing may stand far out of it
}

// Everything that stands on a slope, by squares of `size` metres. Beside it the rock is not pushed in, or just so far that a plant set down lower (setdown.js) still stands on it; under a stone the ground comes up to meet it.
// lean(t): how the drawn stone leans, in metres a metre to the east and south.
const FOOT = { boulder: 1.36, cliff: 3, olive: .45, cypress: .35, pine: .45, bush: .6, laurel: .6, flowers: .35, rock: 1, piece0: .9, piece1: .9, piece2: .9 };
export function footings(land, size, drawnAt, lean) {
  const squares = new Map(), half = (land.N - 1) / 2, cell = v => Math.floor((v + half) / size);
  for (const t of land.things) {
    const r = FOOT[t.kind] * t.size, y = drawnAt(t); if (!r || y === null) continue; const stone = t.kind === 'boulder' || t.kind === 'cliff', near = stone ? r * 1.12 : r, far = near + (stone ? 2.5 : 1.3); let steep = 0; for (let k = 0; k < 9; k++) steep = Math.max(steep, land.steep(t.x + (k < 8 ? Math.cos(k * .785) * r : 0), t.z + (k < 8 ? Math.sin(k * .785) * r : 0)));
    if (steep < (stone ? .12 : .7)) continue; const here = land.steep(t.x, t.z), h = { x: t.x, y, z: t.z, r, near, far, stone, d: stone ? 0 : -Math.min(2.5, Math.max(0, land.height(t.x, t.z) - y - .15) / Math.max(.6, here)) };
    if (stone) { const gx = land.height(t.x + r, t.z) - land.height(t.x - r, t.z), gz = land.height(t.x, t.z + r) - land.height(t.x, t.z - r), g = Math.hypot(gx, gz) || 1; [h.hx, h.hz] = lean(t); h.ux = gx / g; h.uz = gz / g; h.wide = 1 / (1 + .5 * soft(.6, 1.6, g / r / 2)); h.deep = r * (1.1 + .9 * cloud(t.x * .7, t.y, t.z * .7)); h.far = Math.max(far, r * 2.2);   // u: uphill
      // It keeps to the stone's own round (1.16 of its size, 2.4 for a cliff piece) wherever he can walk beside it: how far it may reach, in 24 directions.
      const own = h.own = (t.kind === 'cliff' ? 2.4 : 1.16) * t.size + .12; h.reach = Float32Array.from({ length: 25 }, (_, k) => { const c = Math.cos(k * .2617994), s = Math.sin(k * .2617994); let m = own; while (m < h.far && land.steep(t.x + c * (m + .3), t.z + s * (m + .3)) > 1.1) m += .3; return m; }); }
    for (let i = cell(t.x - h.far - 8); i <= cell(t.x + h.far + 8); i++) for (let j = cell(t.z - h.far - 8); j <= cell(t.z + h.far + 8); j++) { const k = i + ',' + j; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(h); }
  }
  return squares;
}
// The ledge a stone stands on. The rules set a stone on a slope by its middle, so most of its foot is over air. Here is what should be there: a nose of rock below its foot, wider along the hill than the stone.
// Is this point in that rock? hew() pushes the land out to its rim, so ledge and wall are one piece.
function under(t, x, y, z) {
  const a = x - t.x, b = z - t.z, r = Math.hypot(a, b); if (r > t.far) return false; const way = (Math.atan2(b, a) / .2617994 + 24) % 24, i = way | 0; if (r > Math.min(t.reach[i], t.reach[i + 1])) return false;
  const k = r > t.r * 1.15 ? t.r * 1.15 / r : 1, down = t.y + (t.hx * a + t.hz * b) * k + .1 * t.r - .16 * Math.max(0, r - t.r) - y; if (down < 0 || down > t.deep) return false;
  const along = a * t.ux + b * t.uz, across = (a * t.uz - b * t.ux) * t.wide, most = t.r * (.86 + .5 * cloud(a / t.r * 1.2 + t.x, y / t.r * .8, b / t.r * 1.2 + t.z)); return along * along + across * across < most * most * (1 - down / t.deep);
}

// Flat stones that came off the rock above and lie at its lower rim and at the foot of walls, two thirds in the ground. For the eye only: they stand no higher than his ankle. Gives places and triangles for one square.
function litter(land, X0, Z0, size, foot) {
  const P = [], I = [], C = 2.4; for (let j = Math.ceil(Z0 / C); j * C < Z0 + size; j++) for (let i = Math.ceil(X0 / C); i * C < X0 + size; i++) {
    const d = q => table[(i * 389 + j * 7919 + q * 1031) & 32767], x = (i + .8 * (d(0) - .5)) * C, z = (j + .8 * (d(1) - .5)) * C; if (d(2) > .6 || x < X0 || z < Z0 || x >= X0 + size || z >= Z0 + size) continue; const [gx, gz] = land.fall(x, z), s = Math.hypot(gx, gz); if (s < .1 || s > .6) continue;   // on a steeper bank nothing loose lies still: there they looked like holes in the turf
    const y = land.height(x, z), ux = gx / s, uz = gz / s, rock = land.map('rock', x, z), rim = rock < .5 && (land.map('rock', x + ux * 2, z + uz * 2) > .45 || land.map('rock', x + ux * 4, z + uz * 4) > .5), wall = land.steep(x + ux * 2.6, z + uz * 2.6) > 1.4; if (!rim && !wall || y < 1.6 || land.map('road', x, z) > .05 || land.height(x, z) !== land.skin(x, z) || foot?.some(t => t.stone && Math.hypot(t.x - x, t.z - z) < t.near + .5)) continue;
    const r = .18 + .46 * d(3) ** 2, high = Math.min(.15, r * (.22 + .2 * d(4))), from = P.length, M7 = 7, tip = (d(5) - .5) * .3, tap = (d(6) - .5) * .3, put = (a, q, h) => { const u = Math.cos(a) * q, v = Math.sin(a) * q; P.push([x + u, y + u * (gx * .8 + tip) + v * (gz * .8 + tap) + h, z + v]); }; put(0, 0, high);
    for (let k = 0; k < M7; k++) put((k + .5 * d(k + 8)) / M7 * 6.2832, r * (.55 + .3 * d(k + 16)), high * (.9 + .2 * d(k + 24))); for (let k = 0; k < M7; k++) { const a = (k + .5 * d(k + 8)) / M7 * 6.2832, q = r * (.8 + .4 * d(k + 16)); put(a, q, high * .35); } for (let k = 0; k < M7; k++) put((k + .5 * d(k + 8)) / M7 * 6.2832, r * (.9 + .4 * d(k + 16)), -.12);
    for (let k = 0; k < M7; k++) { const a = from + 1 + k, b = from + 1 + (k + 1) % M7; I.push(from, b, a); for (const q of [0, M7]) I.push(a + q, b + q, a + q + M7, b + q, b + q + M7, a + q + M7); }
  } return P.length ? { P, I } : null;
}

// Room to work in, made once: a square of cliffs has up to 40,000 corners, and lists that grow cost more time than the stone itself.
const ROOM = 1 << 16, SLOTS = 1 << 18; let work = null, turn = 0;
const workshop = () => work ??= { px: new Float64Array(ROOM), py: new Float64Array(ROOM), pz: new Float64Array(ROOM), nx: new Float32Array(ROOM), ny: new Float32Array(ROOM), nz: new Float32Array(ROOM), ox: new Float32Array(ROOM), oz: new Float32Array(ROOM), cy: new Float32Array(ROOM), hi: new Float32Array(ROOM), lo: new Float32Array(ROOM), dx: new Float32Array(ROOM), dy: new Float32Array(ROOM), dz: new Float32Array(ROOM),
  mx: new Float32Array(ROOM), my: new Float32Array(ROOM), mz: new Float32Array(ROOM), pushed: new Uint8Array(ROOM), touched: new Uint8Array(ROOM), side: new Uint8Array(ROOM), id: new Int32Array(ROOM), keyA: new Int32Array(SLOTS), keyB: new Int32Array(SLOTS), val: new Int32Array(SLOTS), mark: new Int32Array(SLOTS), T: new Int32Array(ROOM * 6) };

// One square of the land as triangles, `size` metres across, its posts `step` metres apart, from post (x0, z0) on. Steep faces are split and pushed in and out (face), the rest is left as feet have it.
// long: no edge of rock longer than this; short: none split below it; slack: an edge between the two is split where the push bends by more than this between its ends. fine: as in face(). bent: the light follows the drawn triangles where they are small (0); far off, where they stand in teeth along a wall, it follows the hill, bent so much by the beds and cracks that the triangles no longer show. loose: with the flat stones of litter().
// keep: what game/tomb.js dug is drawn just as land.height has it. foot: this square of footings(). fade(x, z): written into the corners for the paint, 1 where all is as the maps say, 0 where a road runs out; a stone's ledge gets -1.
// A generator: ground.js runs it a few milliseconds a picture. Only one may be under way at a time.
export function* hew(land, x0, z0, size, step, { long, short, slack, fine, bent = 0, loose = false }, { keep = null, foot = null, fade = null } = {}) {
  const { px, py, pz, nx, ny, nz, ox, oz, cy, hi, lo, dx, dy, dz, mx, my, mz, pushed, touched, side, id, keyA, keyB, val, mark, T } = workshop(), H = land.H, N = land.N, top = N - 1, half = top / 2, q = size / step, w = q + 3, X0 = x0 - half, Z0 = z0 - half;
  const high = (i, j) => H[(j < 0 ? 0 : j > top ? top : j) * N + (i < 0 ? 0 : i > top ? top : i)], height = (x, z) => { let u = x + half, v = z + half; u = u < 0 ? 0 : u > top - .001 ? top - .001 : u; v = v < 0 ? 0 : v > top - .001 ? top - .001 : v; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; };
  let count = 0, tris = 0, rock = 0; turn++;
  const CELL = 8, cells = size / CELL + 2, beds = foot ? Array.from({ length: cells * cells }, () => null) : null; if (beds) for (const t of foot) { const c = v => Math.floor(v / CELL) + 1; for (let j = Math.max(0, c(t.z - t.far - Z0)); j <= Math.min(cells - 1, c(t.z + t.far - Z0)); j++) for (let i = Math.max(0, c(t.x - t.far - X0)); i <= Math.min(cells - 1, c(t.x + t.far - X0)); i++) (beds[j * cells + i] ??= []).push(t); }
  const overHim = (t, x, y, z) => { const up = y - height(x, z); return up > .15 && up < 2.3 && (x - t.x) ** 2 + (z - t.z) ** 2 > (.85 * t.own) ** 2 && land.steep(x, z) < 1.05; };   // would rock stand here in the way of whoever can stand below it? Within the stone's own round nobody can.
  // How far corner i is pushed. Nothing at the brow and at the foot of a wall (nor on a bank no higher than he is), all of it some two metres off them: the push once set in within one step of the brow, and the rock broke off under it in a row of dark tents.
  const push = i => {
    pushed[i] = 0; dx[i] = dy[i] = dz[i] = 0; const y = py[i]; let k = soft(.74, .52, ny[i]); const x = px[i], z = pz[i], list = beds && beds[(Math.min(cells - 1, Math.max(0, Math.floor((z - Z0) / CELL) + 1))) * cells + Math.min(cells - 1, Math.max(0, Math.floor((x - X0) / CELL) + 1))]; if (k <= 0 && !list || y < -3) return; const wild = cloud(x * .55, y * .55, z * .55) - .5;
    k *= soft(.45 + .6 * wild, 2.6 + 1.4 * wild, hi[i] - y) * soft(-.2, 1.6 + wild, y - lo[i]) * soft(1, 4.5, hi[i] - lo[i]); const held = keep ? keep.hold ? keep.hold(x, z) : +keep(x, z) : 0; k *= 1 - held; const l = Math.hypot(ox[i], oz[i]) || 1, ax = ox[i] / l, az = oz[i] / l; let d = k > 0 ? face(x, y, z, fine) : 0;
    if (d < -.3) for (let t = 1.1; t < 5; t += 1.1) if (height(x - ax * t, z - az * t) < y + .15) { d = Math.max(d, -.38 * t); break; }   // a thin rib gives way no more than it can bear
    d *= k; if (list && k > 0) for (const t of list) { const a = x - t.x, b = z - t.z, g = a * a + b * b; if (g < t.far * t.far) d += (t.d + (t.stone ? Math.max(-.45, Math.min(.12, (d - MEAN * .8) * .4)) : 0) - d) * (1 - soft(t.near, t.near + (t.stone ? 2.5 : 1.3), Math.sqrt(g))); }
    let vx = ax * d, vy = .12 * d, vz = az * d;
    if (list && held < .5) for (const t of list) if (t.stone && (x - t.x) ** 2 + (z - t.z) ** 2 < t.far * t.far) {   // out along the face to the rim of the ledge, if there is any in that way
      const n = 1 / Math.hypot(nx[i], ny[i] * .7, nz[i]), ex = nx[i] * n, ey = ny[i] * .7 * n, ez = nz[i] * n; if ((t.x - x) * ex + (t.z - z) * ez > .2 * t.r) continue;   // a face with the stone in front of it is the wall across the gully, not the one that bears it
      const qx = x + vx, qy = y + vy, qz = z + vz; let hit = 0, step = t.r * .2; for (let m = 10; m > 0 && !hit; m--) if (under(t, qx + ex * m * step, qy + ey * m * step, qz + ez * m * step)) hit = m * step; if (!hit && !under(t, qx, qy, qz)) continue;
      for (let m = 0; m < 4; m++) { step /= 2; if (under(t, qx + ex * (hit + step), qy + ey * (hit + step), qz + ez * (hit + step))) hit += step; } while (hit > .03 && overHim(t, qx + ex * hit, qy + ey * hit, qz + ez * hit)) hit -= t.r * .1; if (hit > .03) { vx += ex * hit; vy += ey * hit; vz += ez * hit; if (hit > .12) pushed[i] = 2; } }
    if (vx * vx + vy * vy + vz * vz < 2e-5) { pushed[i] = 0; return; } pushed[i] ||= 1; rock++; dx[i] = vx; dy[i] = vy; dz[i] = vz; };
  // the posts, and one row more on every side: the light on the rim comes from the triangles on both sides of it
  for (let j = 0; j < w; j++) { for (let i = 0; i < w; i++) {
    const X = x0 + (i - 1) * step, Z = z0 + (j - 1) * step, k = count++, gx = (high(X + 1, Z) - high(X - 1, Z)) / 2, gz = (high(X, Z + 1) - high(X, Z - 1)) / 2, l = 1 / Math.sqrt(gx * gx + 1 + gz * gz), s = step >> 1, y = s > 1 && l < .8 ? (4 * high(X, Z) + 2 * (high(X - s, Z) + high(X + s, Z) + high(X, Z - s) + high(X, Z + s)) + high(X - s, Z - s) + high(X + s, Z - s) + high(X - s, Z + s) + high(X + s, Z + s)) / 16 : high(X, Z), oi = i - 1 & 1, oj = j - 1 & 1; px[k] = X - half; py[k] = y; pz[k] = Z - half; nx[k] = -gx * l; ny[k] = l; nz[k] = -gz * l;
    cy[k] = oi && oj ? (high(X + step, Z - step) + high(X - step, Z + step)) / 2 : oi ? (high(X - step, Z) + high(X + step, Z)) / 2 : oj ? (high(X, Z - step) + high(X, Z + step)) / 2 : y; side[k] = (i === 1 ? 1 : 0) | (i === q + 1 ? 2 : 0) | (j === 1 ? 4 : 0) | (j === q + 1 ? 8 : 0);
    { const a = high(X - 2, Z) - high(X + 2, Z) - gx, b = high(X, Z - 2) - high(X, Z + 2) - gz, m = Math.hypot(a, b) || 1; ox[k] = a / m; oz[k] = b / m; }   // out of the wall, over a wider stretch than the light: folds of a metre would push corners through each other
    let a = y, b = y; if (l < .82) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const h = high(X + u, Z + v); if (h > a) a = h; if (h < b) b = h; } hi[k] = a; lo[k] = b; push(k); } if (!(j & 7)) yield; }
  const L2 = long * long, S2 = short * short, E2 = slack * slack, len = (a, b) => (px[a] - px[b]) ** 2 + (py[a] - py[b]) ** 2 + (pz[a] - pz[b]) ** 2;
  // The middle of an edge, or -1 where the edge may stay whole. That hangs on the edge alone, so the triangles on both sides decide alike, in the next square too, and no gap opens.
  const middle = (a, b) => {
    if (a > b) { const t = a; a = b; b = t; } let h = Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA77); h = (h ^ h >>> 15) & SLOTS - 1; while (mark[h] === turn) { if (keyA[h] === a && keyB[h] === b) return val[h]; h = h + 1 & SLOTS - 1; }
    mark[h] = turn; keyA[h] = a; keyB[h] = b; const l2 = len(a, b), m = count; if (l2 <= S2 || l2 <= L2 && !(pushed[a] | pushed[b]) || m >= ROOM - 1) return val[h] = -1;
    px[m] = (px[a] + px[b]) / 2; py[m] = (py[a] + py[b]) / 2; pz[m] = (pz[a] + pz[b]) / 2; const x = nx[a] + nx[b], y = ny[a] + ny[b], z = nz[a] + nz[b], l = 1 / Math.sqrt(x * x + y * y + z * z || 1); nx[m] = x * l; ny[m] = y * l; nz[m] = z * l; ox[m] = (ox[a] + ox[b]) / 2; oz[m] = (oz[a] + oz[b]) / 2; cy[m] = (cy[a] + cy[b]) / 2; hi[m] = (hi[a] + hi[b]) / 2; lo[m] = (lo[a] + lo[b]) / 2; side[m] = side[a] & side[b]; push(m);
    if (l2 <= L2) { const x = dx[m] - (dx[a] + dx[b]) / 2, y = dy[m] - (dy[a] + dy[b]) / 2, z = dz[m] - (dz[a] + dz[b]) / 2; if (x * x + y * y + z * z <= E2) return val[h] = -1; } count++; return val[h] = m; };
  const cut = (a, b, c, deep) => {
    if (deep < 16) { const p = middle(a, b), q = middle(b, c), r = middle(c, a), l = p < 0 ? 0 : len(a, b), m = q < 0 ? 0 : len(b, c), n = r < 0 ? 0 : len(c, a); if (l > 0 && l >= m && l >= n) { cut(a, p, c, deep + 1); cut(p, b, c, deep + 1); return; } if (m > 0 && m >= n) { cut(a, b, q, deep + 1); cut(a, q, c, deep + 1); return; } if (n > 0) { cut(a, b, r, deep + 1); cut(r, b, c, deep + 1); return; } }
    if (tris < T.length - 3) { T[tris++] = a; T[tris++] = b; T[tris++] = c; } };
  // On ground he can walk the triangles are those of land.js. On a wall each cell is cut the way the wall runs, or it stands in teeth.
  let own = 0; for (const rim of [false, true]) { for (let j = 0; j < w - 1; j++) { for (let i = 0; i < w - 1; i++) { if ((i === 0 || j === 0 || i === w - 2 || j === w - 2) !== rim) continue; const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (Math.min(ny[a], ny[b], ny[c], ny[d]) < .62 && Math.abs(py[a] - py[d]) < Math.abs(py[b] - py[c])) { cut(a, c, d, 0); cut(a, d, b, 0); } else { cut(a, c, b, 0); cut(d, b, c, 0); } if (!(i & 3)) yield; } } if (!rim) own = tris; }
  // Where nothing was pushed the light stays the hill's own.
  touched.fill(0, 0, count); if (!bent) for (let t = 0; t < tris; t += 3) if (pushed[T[t]] | pushed[T[t + 1]] | pushed[T[t + 2]]) for (let k = 0; k < 3; k++) { const v = T[t + k]; if (!touched[v]) { touched[v] = 1; mx[v] = my[v] = mz[v] = 0; } }
  for (let t = 0; t < tris; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2]; if (t % 6144 === 0) yield; if (!(touched[a] | touched[b] | touched[c])) continue; const ax = px[a] + dx[a], ay = py[a] + dy[a], az = pz[a] + dz[a], ex = px[b] + dx[b] - ax, ey = py[b] + dy[b] - ay, ez = pz[b] + dz[b] - az, fx = px[c] + dx[c] - ax, fy = py[c] + dy[c] - ay, fz = pz[c] + dz[c] - az, gx = fx - ex, gy = fy - ey, gz = fz - ez, x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx, l1 = ex * ex + ey * ey + ez * ez + 1e-9, l2 = fx * fx + fy * fy + fz * fz + 1e-9, l3 = gx * gx + gy * gy + gz * gz + 1e-9, k1 = 1 / (l1 * l2), k2 = 1 / (l1 * l3), k3 = 1 / (l2 * l3);
    if (touched[a]) { mx[a] += x * k1; my[a] += y * k1; mz[a] += z * k1; } if (touched[b]) { mx[b] += x * k2; my[b] += y * k2; mz[b] += z * k2; } if (touched[c]) { mx[c] += x * k3; my[c] += y * k3; mz[c] += z * k3; } }
  // Only the corners the square itself uses. Round its rim a skirt, drawn in behind the surface, hides the cracks between fine and coarse squares.
  id.fill(-1, 0, count); let used = 0; const rim = []; for (let t = 0; t < own; t += 3) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + (k + 1) % 3]; if (id[a] < 0) id[a] = used++; if (side[a] & side[b]) rim.push(b, a); }
  // On a wall that is not enough: a fine and a coarse square may stand metres apart there (other posts, other push), and a skirt that runs into the rock is seen end on. Between them one saw the sky, a sickle of it in the crag under the temple.
  // So on walls a square goes on past its border by the one row of cells it has anyway, sinking in behind its neighbour, but only as deep as there is rock.
  const apron = []; for (let t = own; t < tris; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2]; if (Math.min(ny[a], ny[b], ny[c]) >= .8 || Math.max(py[a], py[b], py[c]) < -2 || keep && [a, b, c].some(i => (keep.hold ? keep.hold(px[i], pz[i]) : +keep(px[i], pz[i])) > 0)) continue; for (const i of [a, b, c]) { if (id[i] < 0) id[i] = used++; apron.push(i); } }
  const sunk = i => { const far = Math.min(1, Math.max(X0 - px[i], px[i] - X0 - size, Z0 - pz[i], pz[i] - Z0 - size) / step) * (.5 + .7 * step); let e = 0; while (e < far && height(px[i] + dx[i] - nx[i] * (e + .7), pz[i] + dz[i] - nz[i] * (e + .7)) > py[i] + dy[i] - ny[i] * (e + .7) + .3) e += .3; return Math.min(e, Math.max(far, 0)); };
  const more = loose ? litter(land, X0, Z0, size, foot) : null, total = used + rim.length + (more?.P.length ?? 0), P = new Float32Array(total * 3), U = new Int8Array(total * 4), C = new Float32Array(total), list = new (total > 65535 ? Uint32Array : Uint16Array)(own + apron.length + rim.length * 3 + (more?.I.length ?? 0));
  for (let i = 0; i < count; i++) {
    if (!(i & 511)) yield; const k = id[i]; if (k < 0) continue; const e = apron.length ? sunk(i) : 0; P[k * 3] = px[i] + dx[i] - nx[i] * e; P[k * 3 + 1] = py[i] + dy[i] - ny[i] * e; P[k * 3 + 2] = pz[i] + dz[i] - nz[i] * e; C[k] = pushed[i] ? P[k * 3 + 1] : cy[i] - ny[i] * e; let x = nx[i], y = ny[i], z = nz[i]; if (touched[i]) { x = mx[i]; y = my[i]; z = mz[i]; }
    else if (bent) { const m = bent * soft(.74, .54, y); if (m > 0) { const a = px[i], b = py[i], c = pz[i], d = face(a, b, c, 1), gx = (face(a + .3, b, c, 1) - d) / .3, gy = (face(a, b + .3, c, 1) - d) / .3, gz = (face(a, b, c + .3, 1) - d) / .3, along = gx * x + gy * y + gz * z; x -= (gx - along * nx[i]) * m; y -= (gy - along * ny[i]) * m; z -= (gz - along * nz[i]) * m; } }
    const l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); U[k * 4] = x * l; U[k * 4 + 1] = y * l; U[k * 4 + 2] = z * l; U[k * 4 + 3] = pushed[i] === 2 ? -127 : fade ? 127 * fade(px[i], pz[i]) : 127;
  } yield;
  for (let t = 0; t < own; t++) list[t] = id[T[t]]; let s = used, at = own; for (const i of apron) list[at++] = id[i]; const drop = (.12 + step * .3) / 127;
  for (let r = 0; r < rim.length; r += 2) { const a = id[rim[r]], b = id[rim[r + 1]]; for (const k of [a, b]) { for (let c = 0; c < 3; c++) P[s * 3 + c] = P[k * 3 + c] - U[k * 4 + c] * drop; C[s] = C[k] - U[k * 4 + 1] * drop; for (let c = 0; c < 4; c++) U[s * 4 + c] = U[k * 4 + c]; s++; } list[at++] = a; list[at++] = b; list[at++] = s - 2; list[at++] = b; list[at++] = s - 1; list[at++] = s - 2; }
  if (more) { const m = new Float32Array(more.P.length * 3), I = more.I; for (let i = 0; i < I.length; i += 3) { const a = more.P[I[i]], b = more.P[I[i + 1]], c = more.P[I[i + 2]], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2]; for (let k = 0; k < 3; k++) { const v = I[i + k] * 3; m[v] += ey * fz - ez * fy; m[v + 1] += ez * fx - ex * fz; m[v + 2] += ex * fy - ey * fx; } }
    for (const i of I) list[at++] = s + i; more.P.forEach((p, i) => { const l = 127 / (Math.hypot(m[i * 3], m[i * 3 + 1], m[i * 3 + 2]) || 1); P.set(p, s * 3); C[s] = p[1]; for (let k = 0; k < 3; k++) U[s * 4 + k] = m[i * 3 + k] * l; U[s++ * 4 + 3] = -127; }); }
  return { P, U, C, list, rock };
}
