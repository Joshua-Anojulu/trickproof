// How a foe finds his way round what is solid: round the corner of a house, through the gap in a wall, along the foot of a cliff to where the slope lets him up.
// It decides nothing about whom he chases or when: minds.js asks "which way do I step now", and this answers only when the straight way is not free.
// Where the straight way is free it answers null and today's walking runs untouched. The numbers are PATHS in fight.js. No graphics, no chance, no clock:
// the work is spread over the ticks by tick number and foe id, so the same inputs always give the same ways.
//
// What counts as in the way is what land.push would push a body out of (every solid whose top is above his knees, wall or not, grown by his size with the
// same square corners), ground steeper than put() lets him walk (for a way: ground steeper than PATHS.steep in any direction), the sea, and the edge of a raised floor higher than a step. The search runs on a grid of
// cells (PATHS.cell), each computed once when first needed from those same tests; a cell next to a wall keeps the nearest spot in it where the body fits,
// so a door a little wider than the body is found although no cell's middle lies in it. A* with a limit on the cells it opens, then the way is pulled
// straight with the exact free-line test, so he walks from corner to corner.
import { Math } from './exact.js';
import { TOMB } from './tomb.js';
import { PATHS as P, ticks } from './fight.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const BIG = 256;   // the largest search window, in cells along a side
const scratch = { g: new Float32Array(BIG * BIG), from: new Int32Array(BIG * BIG), seen: new Uint32Array(BIG * BIG), shut: new Uint32Array(BIG * BIG), heap: new Int32Array(BIG * BIG), hf: new Float32Array(BIG * BIG), run: 0 };

export function createPaths(land, { on = true, timer = null } = {}) {
  const able = !!on && typeof land.near === 'function' && typeof land.nearCell === 'function';
  const states = new Map();   // foe -> what he is doing about his way. Kept out of the foe, so a foe who never needs a way is exactly what he was.
  const grids = new Map();    // body size -> his grid. Each world keeps its own: how far a search gets in one tick (PATHS.fresh) then depends only on this world's own play.
  const cost = { ticks: 0, total: 0, worst: 0, searches: 0, cells: 0, opened: 0, worstSearch: 0, now: 0 };   // filled only when a timer is given (tests)
  let clock = 0;
  if (!able) return { on: false, chase: () => null, closer: () => false, open: () => true, tick() {}, keep() {}, read: () => null, first: () => .5, print: () => [], cost, free: () => true, find: () => null, lineOpen: () => true };

  /* ---------- what is in the way ---------- */
  const counts = (s, y) => !(s.top !== undefined && s.top < y + .35 || s.bottom !== undefined && s.bottom > y + 1.9);   // as land.push: what ends below the knees, or starts above the head, is no obstacle
  // Is a body of radius r with its feet at y inside something solid at (x, z)? The same test land.push makes.
  function inside(x, z, y, r) {
    const list = land.near(x, z); if (!list) return false;
    for (const s of list) { if (!counts(s, y)) continue;
      if (s.r !== undefined) { const dx = x - s.x, dz = z - s.z, R = s.r + r; if (dx * dx + dz * dz < R * R) return true; }
      else { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), dx = x - s.x, dz = z - s.z; if (Math.abs(dx * c - dz * n) < s.w / 2 + r && Math.abs(dx * n + dz * c) < s.d / 2 + r) return true; } }
    return false;
  }
  // Does the segment a-b come nearer than r to solid s? Answers where along it (0 to 1, the nearest point), or -1. Boxes count with round corners: where
  // land.push's square corners stand in the way it slides him round them, so a line that misses the round corner is walked. A segment that starts nearer
  // (a body pressed against it, which push leaves at his size, a hair inside the test's) may not go nearer, but may leave or slide along it, as push lets him.
  function cuts(s, ax, az, bx, bz, r) {
    if (s.r !== undefined) {
      let R = s.r + r; const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 1e-12 ? clamp(((s.x - ax) * dx + (s.z - az) * dz) / l2) : 0, ex = ax + dx * t - s.x, ez = az + dz * t - s.z;
      const a2 = (ax - s.x) ** 2 + (az - s.z) ** 2; if (a2 < R * R) R = Math.sqrt(a2) - 1e-6;
      return ex * ex + ez * ez < R * R ? t : -1;
    }
    const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), A = s.w / 2, B = s.d / 2, ax0 = ax - s.x, az0 = az - s.z, bx0 = bx - s.x, bz0 = bz - s.z;
    const u0 = ax0 * c - az0 * n, v0 = ax0 * n + az0 * c, du = bx0 * c - bz0 * n - u0, dv = bx0 * n + bz0 * c - v0;
    const far2 = (u, v) => { const p = Math.max(Math.abs(u) - A, 0), q = Math.max(Math.abs(v) - B, 0); return p * p + q * q; };
    let R = r; const start = far2(u0, v0); if (start < R * R) { R = Math.sqrt(start) - 1e-6; if (R <= 0) return -1; }
    // through the box itself?
    let t0 = 0, t1 = 1, through = true;
    if (Math.abs(du) < 1e-12) { if (u0 < -A || u0 > A) through = false; } else { let p = (-A - u0) / du, q = (A - u0) / du; if (p > q) { const k = p; p = q; q = k; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) through = false; }
    if (through) { if (Math.abs(dv) < 1e-12) { if (v0 < -B || v0 > B) through = false; } else { let p = (-B - v0) / dv, q = (B - v0) / dv; if (p > q) { const k = p; p = q; q = k; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) through = false; } }
    if (through) return t0;
    // else the nearest approach: at an end, or across from a corner (the distance to a box is smooth outside it)
    const l2 = du * du + dv * dv; let best = far2(u0 + du, v0 + dv), bt = 1; if (start < best) { best = start; bt = 0; }
    if (l2 > 1e-12) for (let k = 0; k < 4; k++) { const cu = k & 1 ? A : -A, cv = k & 2 ? B : -B, t = clamp(((cu - u0) * du + (cv - v0) * dv) / l2), d = far2(u0 + du * t, v0 + dv * t); if (d < best) { best = d; bt = t; } }
    return best < R * R ? bt : -1;
  }
  // Does anything solid stand on the segment, for a body of radius r whose feet go from ay to by? Walks the land's cells of solids along it.
  // Going up, his feet stay where they were until he stands on the higher floor (land.push judges by them): what is solid is judged at the lower.
  function solidOn(ax, az, ay, bx, bz, by, r, only = null) {
    const C = 8; let i = Math.floor(ax / C), j = Math.floor(az / C); const bi = Math.floor(bx / C), bj = Math.floor(bz / C), dx = bx - ax, dz = bz - az;
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tdx = dx ? Math.abs(C / dx) : Infinity, tdz = dz ? Math.abs(C / dz) : Infinity;
    let tx = dx ? ((dx > 0 ? (i + 1) * C : i * C) - ax) / dx : Infinity, tz = dz ? ((dz > 0 ? (j + 1) * C : j * C) - az) / dz : Infinity;
    for (let guard = 0; guard < 400; guard++) {
      const list = land.nearCell(i, j);
      if (list) for (const s of list) { if (only && !only(s)) continue; const t = cuts(s, ax, az, bx, bz, r); if (t >= 0 && counts(s, Math.min(ay, ay + (by - ay) * t))) return true; }
      if (i === bi && j === bj) return false;
      if (tx < tz) { if (tx > 1) return false; i += si; tx += tdx; } else { if (tz > 1) return false; j += sj; tz += tdz; }
    }
    return false;
  }
  // Nothing solid, wall or not, stands across the line between two bodies at the height seen() looks (a metre over the higher feet): a blow could begin.
  // more: what stands between must end so much lower (a way's end must see the hero for certain, as seen() will judge it there).
  const lineOpen = (ax, az, ay, bx, bz, by, more = 0) => { const H = Math.max(ay, by) + 1 - more, y = H - .35 - 1e-6; return !solidOn(ax, az, y, bx, bz, y, 0, s => s.top === undefined || s.top > H); };
  // The floor he stands on at (x, z): the land, or a step or seat of a building (not a roof).
  // (By the land's cells of floors: since 22 Dec every flat rock is one, and going through all of them for each cell of the grid would take the time of the search.)
  const NONE = [], floorsNear = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, C = 8, i1 = Math.floor((Math.max(ax, bx) + 1) / C), j0 = Math.floor((Math.min(az, bz) - 1) / C), j1 = Math.floor((Math.max(az, bz) + 1) / C); let out = NONE;
    for (let i = Math.floor((Math.min(ax, bx) - 1) / C); i <= i1; i++) for (let j = j0; j <= j1; j++) { const list = land.storeyCell(i, j); if (list) for (const f of list) { if (f.roof || out.includes(f)) continue; const t = clamp(((f.x - ax) * dx + (f.z - az) * dz) / l2); if (Math.hypot(ax + dx * t - f.x, az + dz * t - f.z) < f.far + 1) { if (out === NONE) out = []; out.push(f); } } } return out; };
  function standOn(x, z, h, floors) { let best = h; for (const f of floors) { const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > f.far * f.far) continue; const k = f.at(dx * f.c - dz * f.s, dx * f.s + dz * f.c); if (k !== null && k + f.y > best) best = k + f.y; } return best; }
  // Can he walk this ground from a to b: no sea, no slope put() would refuse, no raised floor's edge higher than a step?
  // flat (a way's own lines): nor ground steeper than PATHS.steep however he crosses it, where he stands on the land itself. A line across a steep face
  // rises little, but put() only lets him on it because he already stands on steep ground, and there he sticks (the ledge, 18 Dec).
  const slides = (x, z, h, y) => y < h + .05 && land.steep(x, z) > P.steep;
  function groundOn(ax, az, bx, bz, stop = 0, flat = false) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / P.sample)), floors = floorsNear(ax, az, bx, bz), step = d / n; let h0 = land.height(ax, az), y0 = floors.length ? standOn(ax, az, h0, floors) : h0;
    for (let k = 1; k <= n; k++) { if (k * step > d - stop + 1e-9 && k > 1) break; const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, h = land.height(x, z); if (h < P.sea || Math.abs(h - h0) > P.steep * step) return false;
      if (floors.length) { const y = standOn(x, z, h, floors); if (y - y0 > P.climb || flat && slides(x, z, h, y)) return false; y0 = y; } else if (flat && slides(x, z, h, h)) return false; h0 = h; }
    return true;
  }
  // The straight way from a to b is free for a body of radius r: nothing solid on it (grown by r), and ground he can walk. stop: the last metres are not tested (a body stands there).
  function free(ax, az, ay, bx, bz, by, r, stop = 0, flat = false) {
    const d = Math.hypot(bx - ax, bz - az); if (d < 1e-6) return true; const u = stop > 0 ? Math.max(0, d - stop) / d : 1, ex = ax + (bx - ax) * u, ez = az + (bz - az) * u, ey = ay + (by - ay) * u;
    return !solidOn(ax, az, ay, ex, ez, ey, r) && groundOn(ax, az, bx, bz, stop, flat);
  }

  // The nearest spot to (x, z), within most of a cell, where the body fits: on the edge of each thing it touches (grown by the body and a hair), or where
  // land.push puts it. The edges matter in a door: the strip where a body fits may be narrower than a cell, and push may send a spot out forward instead.
  function spot(x, z, y, r) {
    const list = land.near(x, z), e = r + .005; let best = null, bd = G * .9; const tryAt = (px, pz) => { const d = Math.hypot(px - x, pz - z); if (d < bd && !inside(px, pz, y, r)) { bd = d; best = { x: px, z: pz }; } };
    if (list) for (const s of list) { if (!counts(s, y)) continue;
      if (s.r !== undefined) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1e-9, R = s.r + e; if (d < R + G) tryAt(s.x + dx / d * R, s.z + dz / d * R); continue; }
      const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), dx = x - s.x, dz = z - s.z, u = dx * c - dz * n, v = dx * n + dz * c, A = s.w / 2 + e, B = s.d / 2 + e;
      if (Math.abs(u) > A + G || Math.abs(v) > B + G) continue; const uc = clamp(u, -A, A), vc = clamp(v, -B, B), at = (pu, pv) => tryAt(s.x + pu * c + pv * n, s.z - pu * n + pv * c);
      at(-A, vc); at(A, vc); at(uc, -B); at(uc, B); }
    const o = { x, z }; for (let k = 0; k < 3; k++) { land.push(o, e, y); if (!inside(o.x, o.z, y, r)) { tryAt(o.x, o.z); break; } }
    return best;
  }

  /* ---------- the grid ---------- */
  // One per body size. A tile holds T x T cells: 0 not known yet, 1 nothing can stand there, 2 he can, 3 he can but only off the middle (beside a wall);
  // and where in the cell he stands, and his feet's height.
  const T = P.tile, G = P.cell;
  function gridOf(r) {
    const key = r.toFixed(3), stamp = land.solidCount + ':' + land.floors.length; let grid = grids.get(key);
    if (!grid || grid.stamp !== stamp) grids.set(key, grid = { r, stamp, tiles: new Map() });
    return grid;
  }
  function tileOf(grid, ti, tj) { const key = ti * 65536 + tj; let t = grid.tiles.get(key); if (!t) grid.tiles.set(key, t = { k: new Uint8Array(T * T), x: new Float32Array(T * T), z: new Float32Array(T * T), h: new Float32Array(T * T), y: new Float32Array(T * T) }); return t; }
  // Works out cell (i, j) of a tile the first time anyone asks.
  function make(grid, t, i, j, at) {
    const r = grid.r + P.room, x = (i + .5) * G, z = (j + .5) * G; cost.cells++;
    let h = land.height(x, z); if (h < P.sea) { t.k[at] = 1; return; }
    const floors = floorsNear(x, z, x, z), y = floors.length ? standOn(x, z, h, floors) : h; let fx = x, fz = z, k = 2;
    if (inside(x, z, y, r)) { const o = spot(x, z, y, r); if (!o) { t.k[at] = 1; return; } fx = o.x; fz = o.z; k = 3; h = land.height(fx, fz); if (h < P.sea) { t.k[at] = 1; return; } }
    const fy = floors.length ? standOn(fx, fz, h, floors) : h; if (slides(fx, fz, h, fy)) { t.k[at] = 1; return; }   // ground he would slide down (the hero does): a way never crosses it, however gently it would cut across
    t.k[at] = k; t.x[at] = fx; t.z[at] = fz; t.h[at] = h; t.y[at] = fy;
  }

  // One cell as the search sees it, for tests: where in it a body of this size stands, or null.
  function cellAt(size, x, z) { const grid = gridOf(size), i = Math.floor(x / G), j = Math.floor(z / G), t = tileOf(grid, Math.floor(i / T), Math.floor(j / T)), at = (j - Math.floor(j / T) * T) * T + (i - Math.floor(i / T) * T); if (!t.k[at]) make(grid, t, i, j, at); return t.k[at] < 2 ? null : { x: t.x[at], z: t.z[at], y: t.y[at], off: t.k[at] === 3 }; }

  /* ---------- the search ---------- */
  const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
  // From (sx, sz) to anywhere within `near` of (gx, gz), or within `reach` of it, whose feet are within `tall` of gy and whose line to it is open at chest
  // height (no ending across a wall). Answers { points, len } (the corners, pulled straight from where he stands), or null when there is no such way
  // within PATHS.visits cells.
  const LATER = { later: true };   // find() stopped at PATHS.fresh new cells: the same search goes on next tick, from the cells now known
  function find(sx, sz, sy, gx, gz, gy, size, near, tall, reach = 0, minZ = -Infinity) {
    if (!Number.isFinite(sx + sz + sy + gx + gz + gy)) return null;   // nothing to find without both ends
    const grid = gridOf(size), r = size + P.room, s = scratch, run = ++s.run, made = cost.cells;
    const ci = Math.floor(sx / G), cj = Math.floor(sz / G), gi = Math.floor(gx / G), gj = Math.floor(gz / G), pad = Math.round(P.pad / G);
    const i0 = Math.max(Math.min(ci, gi) - pad, Math.floor((ci + gi) / 2) - BIG / 2 + 1), j0 = Math.max(Math.min(cj, gj) - pad, Math.floor((cj + gj) / 2) - BIG / 2 + 1);
    const W = Math.min(BIG, Math.max(ci, gi) + pad - i0 + 1), H = Math.min(BIG, Math.max(cj, gj) + pad - j0 + 1);
    // the window's tiles, looked up once each
    const t0i = Math.floor(i0 / T), t0j = Math.floor(j0 / T), TW = Math.floor((i0 + W - 1) / T) - t0i + 1, tiles = new Array(TW * (Math.floor((j0 + H - 1) / T) - t0j + 1)).fill(null);
    let tile = null, at = 0;   // set by cell(): the tile and the place in it of the cell asked for
    const cell = (i, j) => { const ti = Math.floor(i / T), tj = Math.floor(j / T), k = (tj - t0j) * TW + (ti - t0i); tile = tiles[k] || (tiles[k] = tileOf(grid, ti, tj)); at = (j - tj * T) * T + (i - ti * T); if (!tile.k[at]) make(grid, tile, i, j, at); return tile.k[at] >= 2 && tile.z[at] >= minZ; };
    // where he starts: the nearest cell round his own that he can walk to in a line
    let start = -1; { let best = Infinity; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const i = ci + di, j = cj + dj; if (i < i0 || j < j0 || i >= i0 + W || j >= j0 + H || !cell(i, j)) continue; const x = tile.x[at], z = tile.z[at], y = tile.y[at], d = Math.hypot(x - sx, z - sz); if (d < best && (d < 1e-6 || !solidOn(sx, sz, sy, x, z, y, r))) { best = d; start = (j - j0) * W + (i - i0); } } }
    if (start < 0) { cost.searches++; return null; }
    const far = Math.max(near, reach), goal = (x, z, y) => Math.abs(y - gy) <= tall && Math.hypot(x - gx, z - gz) <= far && lineOpen(x, z, y, gx, gz, gy, P.over);
    // Nowhere near the goal to stand (he is on a roof, or a ledge): no search. Asked from the goal outwards, ring by ring: a hero on open ground answers it with the first cell. It keeps to the tick's budget like the search below.
    { let any = false; const R = Math.ceil(far / G) + 1;
      for (let q = 0; q <= R && !any; q++) for (let dj = -q; dj <= q && !any; dj++) for (let di = -q; di <= q && !any; di += Math.abs(dj) === q ? 1 : 2 * q) { const i = gi + di, j = gj + dj; if (i < i0 || j < j0 || i >= i0 + W || j >= j0 + H) continue;
        if (cost.cells - made > P.fresh) { cost.searches++; return LATER; } if (!cell(i, j)) continue; any = Math.abs(tile.y[at] - gy) <= tall && Math.hypot(tile.x[at] - gx, tile.z[at] - gz) <= far; }
      if (!any) { cost.searches++; return null; } }
    const hx = (i, j) => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return Math.max(0, (Math.max(dx, dz) + .41421356 * Math.min(dx, dz)) * G - far); };
    let count = 0; const push = (n, f) => { let k = count++; while (k > 0) { const p = (k - 1) >> 1; if (s.hf[p] <= f) break; s.heap[k] = s.heap[p]; s.hf[k] = s.hf[p]; k = p; } s.heap[k] = n; s.hf[k] = f; };
    const pop = () => { const top = s.heap[0], last = s.heap[--count], lf = s.hf[count]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= count) break; if (c + 1 < count && s.hf[c + 1] < s.hf[c]) c++; if (s.hf[c] >= lf) break; s.heap[k] = s.heap[c]; s.hf[k] = s.hf[c]; k = c; } s.heap[k] = last; s.hf[k] = lf; return top; };
    s.g[start] = 0; s.from[start] = -1; s.seen[start] = run; push(start, hx(start % W + i0, Math.floor(start / W) + j0));
    let end = -1, opened = 0;
    while (count && opened < P.visits) {
      if (cost.cells - made > P.fresh) { cost.searches++; return LATER; }
      const n = pop(); if (s.shut[n] === run) continue; s.shut[n] = run; opened++;
      const i = n % W + i0, j = (n - (n % W)) / W + j0; cell(i, j); const x = tile.x[at], z = tile.z[at], h = tile.h[at], y = tile.y[at], off = tile.k[at] === 3;
      if (goal(x, z, y)) { end = n; break; }
      for (let k = 0; k < 8; k++) {
        const ni = i + DI[k], nj = j + DJ[k]; if (ni < i0 || nj < j0 || ni >= i0 + W || nj >= j0 + H) continue; const m = (nj - j0) * W + (ni - i0); if (s.shut[m] === run) continue;
        if (k > 3 && (!cell(i + DI[k], j) || !cell(i, j + DJ[k]))) continue;   // no cutting a corner
        if (!cell(ni, nj)) continue; const bx = tile.x[at], bz = tile.z[at], by = tile.y[at], step = Math.hypot(bx - x, bz - z);
        if (Math.abs(tile.h[at] - h) > P.steep * Math.max(step, G * .5) || by - y > P.climb) continue;
        if (by > y + .05 && inside(bx, bz, y, r)) continue;   // a step up onto something solid (a block of the theatre's seats): push holds him at his feet's height
        if ((off || tile.k[at] === 3 || step > 1.8 * r) && solidOn(x, z, y, bx, bz, by, size)) continue;   // between two middles of cells a step cannot cross a wall (each is thicker, grown by the body); to or from a spot moved off a wall it might squeeze past where he does not fit: tested at his size, as push moves him
        const g = s.g[n] + Math.max(step, G * .2); if (s.seen[m] === run && g >= s.g[m]) continue;
        s.seen[m] = run; s.g[m] = g; s.from[m] = n; push(m, g + hx(ni, nj) * P.greed);
      }
    }
    cost.searches++; cost.opened = opened; if (end < 0) return null;
    const cells = []; for (let n = end; n >= 0; n = s.from[n]) { cell(n % W + i0, (n - (n % W)) / W + j0); cells.push([tile.x[at], tile.z[at], tile.y[at]]); } cells.reverse();
    // Pulled straight: from where he stands, the furthest cell he can walk to in a line, then on from there.
    // Each cell's spot eased off the walls first where there is room (PATHS.ease), so he does not brush every corner; a graze of PATHS.graze is let pass (push slides him).
    for (const c of cells) { const o = { x: c[0], z: c[1] }; land.push(o, r + P.ease, c[2]); if ((o.x !== c[0] || o.z !== c[1]) && Math.hypot(o.x - c[0], o.z - c[1]) <= P.ease + 1e-6 && !inside(o.x, o.z, c[2], r) && Math.abs(land.height(o.x, o.z) - land.height(c[0], c[1])) < P.steep * P.ease) { c[0] = o.x; c[1] = o.z; } }
    const points = [], see = (a, b) => free(a[0], a[1], a[2], b[0], b[1], b[2], r - P.graze, 0, true), last = cells.length - 1; let a = [sx, sz, sy], k = -1;
    for (let guard = 0; guard < 400 && k < last; guard++) {
      if (see(a, cells[last])) { points.push(cells[last]); break; }
      let j = k + 1, jump = 1; while (j + jump <= last && see(a, cells[j + jump])) { j += jump; jump *= 2; }
      let hi = Math.min(j + jump, last); while (hi - j > 1) { const m = (j + hi) >> 1; if (see(a, cells[m])) j = m; else hi = m; }
      points.push(cells[j]); a = cells[j]; k = j;
    }
    let len = 0, px = sx, pz = sz; for (const p of points) { len += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; }
    return { points, len, opened };
  }

  /* ---------- a foe and his way ---------- */
  // what: 'hero' or 'home' (or any other spot). Answers the way to step now, or null for the straight way of today.
  // r: his size. near: how close to the goal is there. state: { what, gx, gz, way, at, asked, planned, best, none, free }.
  function stateOf(f) { let s = states.get(f); if (!s) states.set(f, s = { what: null, way: null, at: 0, asked: -1, planned: -1e9, none: -1e9, best: Infinity, gx: 0, gz: 0, gy: 0, near: 0, tall: 0, reach: 0, free: -1e9, fx: 0, fz: 0, tx: 0, tz: 0, closer: false, used: 0, left: 0 }); return s; }
  const remaining = (s, x, z) => { const w = s.way; if (!w) return Infinity; let len = 0, px = x, pz = z; for (let k = s.at; k < w.points.length; k++) { const p = w.points[k]; len += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; } return len; };
  // reach: any spot this near with an open line to the goal will do (the blow he means, or the ring he waits on).
  function chase(f, size, gx, gz, gy, { what = 'hero', near = P.near, tall = P.tall, reach = 0, stop = 0 } = {}) {
    const s = stateOf(f); s.used = clock; s.closer = false;
    if (s.what !== what) { s.what = what; s.way = null; s.asked = -1; s.none = -1e9; s.best = Infinity; s.free = -1e9; }
    s.gx = gx; s.gz = gz; s.gy = gy; s.near = near; s.tall = tall; s.reach = reach; s.size = size;
    const t0 = timer ? timer() : 0, answer = steer(f, s, size, gx, gz, gy, stop); if (timer) cost.now += timer() - t0;
    return answer;
  }
  function steer(f, s, size, gx, gz, gy, stop) {
    const r = size + P.room, d = Math.hypot(gx - f.x, gz - f.z);
    // The straight way, tested first. A free verdict holds a few ticks while neither end has moved: today's walking runs then, which is what a free way asks.
    const recent = clock - s.free <= P.hold && Math.hypot(f.x - s.fx, f.z - s.fz) < .2 && Math.hypot(gx - s.tx, gz - s.tz) < .2;
    if (!s.way && recent) return null;
    const wide = s.way ? P.margin : 0;   // leaving a way asks for a little more room than not taking one, so he does not flicker between the two at a corner
    if ((!s.way || (clock + f.id) % 2 === 0) && free(f.x, f.z, f.y, gx, gz, gy, r + wide, stop)) { s.way = null; s.free = clock; s.fx = f.x; s.fz = f.z; s.tx = gx; s.tz = gz; return null; }
    // Not free: walk the way he has, and ask for a new one when it is old, used up, or the goal has moved from its end.
    const w = s.way;
    if (w) {
      while (s.at < w.points.length - 1 && Math.hypot(w.points[s.at][0] - f.x, w.points[s.at][1] - f.z) < P.reach) s.at++;
      if (s.at < w.points.length - 1 && (clock + f.id) % 4 === 0 && free(f.x, f.z, f.y, w.points[s.at + 1][0], w.points[s.at + 1][1], w.points[s.at + 1][2], r, 0, true)) s.at++;   // the next corner is in sight: go there
      const p = w.points[s.at], done = s.at === w.points.length - 1 && Math.hypot(p[0] - f.x, p[1] - f.z) < P.end;   // the way's end itself is walked to more closely: it is where he can see
      const stale = clock - s.planned > ticks(P.again) || Math.hypot(w.gx - gx, w.gz - gz) > P.moved || done;
      if (stale && s.asked < 0) s.asked = clock;
      const left = remaining(s, f.x, f.z); if (left < s.best - P.progress) { s.best = left; s.closer = true; } s.left = left;
      if (!done) return Math.atan2(p[0] - f.x, p[1] - f.z);
      return null;
    }
    if (s.asked < 0 && clock - s.none > ticks(P.none)) s.asked = clock;   // no way yet: ask (after a search that found none, only every PATHS.none seconds)
    return null;
  }
  // Once a tick, before anybody moves: one search, for the foe who has asked longest ago (ties by id).
  function tick(now) {
    if (timer && cost.ticks++) { cost.total += cost.now; cost.worst = Math.max(cost.worst, cost.now); } cost.now = 0;   // what the last tick cost, all foes together
    clock = now; const t0 = timer ? timer() : 0; let pick = null, ps = null;
    for (const [f, s] of states) { if (s.asked < 0 || f.mode === 'dead') continue; if (!pick || s.asked < ps.asked || s.asked === ps.asked && f.id < pick.id) { pick = f; ps = s; } }
    if (pick) {
      const s = ps, d = Math.hypot(s.gx - pick.x, s.gz - pick.z), way = find(pick.x, pick.z, pick.y, s.gx, s.gz, s.gy, s.size, s.near, s.tall, s.reach, pick.kind === 'king' ? TOMB.side.z1 : undefined);
      if (way === LATER) s.later = (s.later || 0) + 1;   // still first in line: it goes on next tick
      else { s.asked = -1; s.planned = clock; s.later = 0;
      if (!way || way.len > P.long * d && way.len > d + P.more) { s.way = null; s.none = clock; }
      else { const keep = s.way; s.way = { points: way.points, gx: s.gx, gz: s.gz, len: way.len }; s.at = 0; if (!keep) s.best = way.len; else s.best = Math.min(s.best, way.len + P.progress); } }
    }
    if (now % 600 === 0) for (const [f, s] of [...states]) if (f.mode === 'dead' || now - s.used > 600) states.delete(f);
    if (timer) { const dt = timer() - t0; cost.now += dt; if (pick) cost.worstSearch = Math.max(cost.worstSearch, dt); }
  }
  // The foes are taken away (a rest, a staged fight): what they were doing about their ways goes too, so no search is spent on a foe who is gone.
  function keep(list) { const live = new Set(list); for (const f of [...states.keys()]) if (!live.has(f)) states.delete(f); }
  // Did he come nearer along his way in this tick? (minds.js counts it as getting closer, so a foe on his way round does not give up for want of progress.)
  const closer = f => !!states.get(f)?.closer;
  // A blow may begin: the line between the two is open at chest height (lineOpen).
  const open = (f, h) => lineOpen(f.x, f.z, f.y, h.x, h.z, h.y);
  // For game.fight.read(): whether he walks a way now (this tick or the last), and the corners left.
  function read(f) { const s = states.get(f); if (!s?.way || clock - s.used > 1) return { way: false, corners: [] }; return { way: true, corners: s.way.points.slice(s.at).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]) }; }
  // Everything the play depends on, for rules.print(): empty while nobody walks a way, so a print is what it was before ways existed.
  function print() { const out = []; for (const [f, s] of states) if (s.way || s.asked >= 0) out.push([f.id, s.at, s.asked, s.planned, s.best, s.way?.points ?? null]); return out; }
  // Two bodies too close (rules.js): the share of the push the first takes. Both on their ways to the same goal, this tick: the one with less way left goes first and stays (0 for a, 1 for b); else half each, as always.
  function first(a, b) {
    const sa = states.get(a), sb = states.get(b); if (!sa?.way || !sb?.way || sa.used !== clock || sb.used !== clock || sa.what !== sb.what) return .5;
    return sa.left < sb.left - P.queue ? 0 : sb.left < sa.left - P.queue ? 1 : .5;
  }
  return { on: true, chase, closer, open, tick, keep, read, first, print, cost, free, find, inside, lineOpen, cellAt, states };
}
