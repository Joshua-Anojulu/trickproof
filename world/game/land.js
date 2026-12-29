// The island as plain numbers: how high the ground is, what grows where, what you bump into. No graphics in this file, so tests can walk on it too.
import { Math } from './exact.js';
import { SIZE, HALF, PLACES, ALTARS, place } from './places.js';
import { layLedges } from './ledges.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const dice = seed => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// Opens art/land/island.bin. In the browser pass what fetch returned, in Node pass the unpacked bytes.
export async function openLand(source) {
  let bytes = source; if (source.body) bytes = new Uint8Array(await new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))), N = head.size, C = N * N; let at = 4 + length;
  const H = new Float32Array(C), low = bytes.subarray(at, at + C), high = bytes.subarray(at + C, at + 2 * C); at += 2 * C; let first = 0;
  for (let j = 0; j < N; j++) { let v = first; for (let i = 0; i < N; i++) { const k = j * N + i; v = v + (low[k] | high[k] << 8) & 65535; if (!i) first = v; H[k] = v / 65535 * head.span + head.low; } }
  const maps = {}; for (const name of head.planes) { maps[name] = bytes.subarray(at, at + C); at += C; }
  return makeLand(N, H, maps, head.roads);
}

function makeLand(N, H, maps, roads) {
  // The same two triangles per square metre that are drawn near the player, so feet stand exactly on what you see.
  const height = (x, z) => {
    const u = clamp(x + HALF, 0, SIZE - .0001), v = clamp(z + HALF, 0, SIZE - .0001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, h00 = H[k], h10 = H[k + 1], h01 = H[k + N], h11 = H[k + N + 1];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  };
  const map = (name, x, z) => maps[name][clamp(Math.round(z) + HALF, 0, SIZE) * N + clamp(Math.round(x) + HALF, 0, SIZE)] / 255;
  // How the ground falls away: [east, south], in metres per metre, over about two steps.
  const fall = (x, z, r = .9) => [(height(x + r, z) - height(x - r, z)) / (2 * r), (height(x, z + r) - height(x, z - r)) / (2 * r)];
  const land = { N, H, maps, roads, height, map, fall, steep: (x, z) => Math.hypot(...fall(x, z)), things: [], floors: [], solids: new Map() };

  /* ---------- things in the way ---------- */
  const LOW = .4;   // metres a flat rock may stand higher above the feet than any other step (ground)
  const CELL = 8, cell = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);   // each solid is filed in every cell its body, or the camera's keep-out round it (see), comes within a metre of
  land.solidCount = 0; land.near = (x, z) => land.solids.get(cell(x, z)); land.storeyCell = (i, j) => land.storeys.get(i * 4096 + j); land.nearCell = (i, j) => land.solids.get(i * 4096 + j);   // the solids filed in the cell of (x, z), or in cell (i, j) of CELL metres (paths.js)
  land.addSolid = s => { land.solidCount++; const r = Math.max(s.r ?? Math.hypot(s.w, s.d) / 2, s.see ?? 0); for (let i = Math.floor((s.x - r - 1) / CELL); i <= Math.floor((s.x + r + 1) / CELL); i++) for (let j = Math.floor((s.z - r - 1) / CELL); j <= Math.floor((s.z + r + 1) / CELL); j++) { const key = i * 4096 + j; let list = land.solids.get(key); if (!list) land.solids.set(key, list = []); list.push(s); } };
  // Pushes a round body out of everything solid near it. y is where its feet are: what ends below them is no obstacle.
  land.push = (o, size, y = -1e9) => {
    const list = land.solids.get(cell(o.x, o.z)); if (!list) return false; let hit = false;
    for (const s of list) {
      if (s.top !== undefined && s.top < y + .35 || s.bottom !== undefined && s.bottom > y + 1.9) continue;
      if (s.r !== undefined) { const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz), over = s.r + size - d; if (over > 0) { hit = true; if (d > 1e-4) { o.x += dx / d * over; o.z += dz / d * over; } else o.x += over; } }
      else { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), dx = o.x - s.x, dz = o.z - s.z, u = dx * c - dz * n, v = dx * n + dz * c, a = s.w / 2 + size, b = s.d / 2 + size; if (Math.abs(u) < a && Math.abs(v) < b) { hit = true; const pu = a - Math.abs(u), pv = b - Math.abs(v), mu = pu < pv ? Math.sign(u || 1) * pu : 0, mv = pu < pv ? 0 : Math.sign(v || 1) * pv; o.x += mu * c + mv * n; o.z += -mu * n + mv * c; } }
    }
    return hit;
  };
  // Is this point inside something big? Finding a way uses the solid core. The camera (eye) also keeps clear of a boulder's whole bulk,
  // and while it searches for room it passes slim things such as columns (slim false) rather than jumping in front of each one. all: every solid counts, a trunk as well (an arrow).
  land.blocked = (x, z, y, { slim = true, more = 0, eye = false, all = false } = {}) => { const list = land.solids.get(cell(x, z)); if (list) for (const s of list) if ((s.wall || all && !(s.bottom > y) || eye && s.see) && (s.top === undefined || s.top > y) && (slim || !(s.r < 1.2))) { if (s.r !== undefined ? Math.hypot(x - s.x, z - s.z) < (eye && s.see || s.r) + more : (() => { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), dx = x - s.x, dz = z - s.z; return Math.abs(dx * c - dz * n) < s.w / 2 + more && Math.abs(dx * n + dz * c) < s.d / 2 + more; })()) return true; } return false; };

  // Is the straight line from a to b, at height y, free of walls? Checked every 35 cm, so even the thinnest wall in the game (40 cm) is caught.
  // stop leaves out the last metres, for a goal that is itself solid, such as an altar. all: trunks count too, and it is checked closer, for the thinnest is 48 cm wide.
  land.clear = (ax, az, bx, bz, y, stop = 0, all = false) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (all ? .2 : .35)); for (let i = 1; i < n && i * d / n < d - stop; i++) if (land.blocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n, y, { all })) return false; return true; };

  /* ---------- steps and floors ---------- */
  // Buildings bring their own walkable surface: at(x, z) in their own space gives a height above their foot, or null where there is none.
  // Each is filed in every cell it reaches, as the solids are. Going through all of them at every call, and they are of several shapes, made V8 throw its quick version of ground() away ten times a second in a fight: 1.2 ms a picture in Chrome (22 Dec).
  land.storeys = new Map(); land.addFloor = f => { const o = { x: f.x, y: f.y, z: f.z, turn: f.turn || 0, far: f.far, at: f.at, roof: !!f.roof, rock: !!f.rock, of: f.of, c: Math.cos(f.turn || 0), s: Math.sin(f.turn || 0) }; land.floors.push(o); for (let i = Math.floor((f.x - f.far) / CELL); i <= Math.floor((f.x + f.far) / CELL); i++) for (let j = Math.floor((f.z - f.far) / CELL); j <= Math.floor((f.z + f.far) / CELL); j++) { const key = i * 4096 + j, list = land.storeys.get(key); if (list) list.push(o); else land.storeys.set(key, [o]); } };
  // The ground under a person whose feet are at y: the land, or a step or floor not more than half a metre above the feet (a flat rock is never high, so it is ground from wherever one comes: where the land dips under one its edge rises steeper than a step, and at a sprint he went through it for three ticks). roofs: a roof (a floor marked roof) higher than this
  // is not ground (the camera passes it: the house's walls stop it instead).
  land.ground = (x, z, y = 1e9, step = .62, roofs = Infinity) => {
    let best = height(x, z); const list = land.storeys.get(cell(x, z)); if (!list) return best;
    for (const f of list) { const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > f.far * f.far) continue; const h = f.at(dx * f.c - dz * f.s, dx * f.s + dz * f.c); if (h !== null && h + f.y > best && h + f.y <= y + step + (f.rock ? LOW : 0) && !(f.roof && h + f.y > roofs)) best = h + f.y; }
    return best;
  };
  /* ---------- what is dug into the land (game/tomb.js sets these; elsewhere there is nothing) ---------- */
  // lid(x, z): the height of the underside of a ceiling over a point (a tomb's lintel or vault), Infinity where the sky is above. skin(x, z): the land's height there
  // before anything was dug (the paper map and the hill's own skin over the tomb read it); where nothing was dug it is the height itself.
  land.lid = () => Infinity; land.skin = height;
  // How high a flat rock (ledges.js) stands over the land at a place, 0 where there is none: for what grows, which does not grow on it.
  land.slab = (x, z) => { const list = land.storeys.get(cell(x, z)); let best = 0; if (list) for (const f of list) if (f.rock) { const dx = x - f.x, dz = z - f.z, h = dx * dx + dz * dz > f.far * f.far ? null : f.at(dx * f.c - dz * f.s, dx * f.s + dz * f.c); if (h !== null) best = Math.max(best, h + f.y - height(x, z)); } return best; };
  scatter(land); return land;
}

/* ---------- what grows and lies where ---------- */
function scatter(land) {
  const roll = dice(4711), { map, height, steep } = land, flats = PLACES.filter(p => p.flat), busy = (x, z, more) => flats.some(p => Math.hypot(x - p.x, z - p.z) < p.flat[0] + more) || ALTARS.some(a => Math.hypot(x - a.x, z - a.z) < 5 + more), near = (id, x, z) => Math.hypot(x - place(id).x, z - place(id).z);
  const put = (kind, x, z, size, sink = 0) => land.things.push({ kind, x, z, y: height(x, z) - sink, size, turn: roll() * 6.283, tint: roll() });
  const clump = (x, z, s) => .5 + .5 * Math.sin(x / s + 1.7 * Math.sin(z / s * .8 + 2)) * Math.cos(z / s * 1.1 + 1.3 * Math.sin(x / s * .7));
  // Rows of cypresses beside some of the roads, as in the painting.
  land.roads.forEach((way, n) => { if (![0, 1, 3, 7].includes(n)) return; for (let i = 2; i < way.length - 2; i += 1) { const [ax, az] = way[i - 1], [bx, bz] = way[i + 1], l = Math.hypot(bx - ax, bz - az), px = -(bz - az) / l, pz = (bx - ax) / l; if (clump(way[i][0], way[i][1], 31) < .42) continue; for (const side of [-1, 1]) { if (roll() < .32) continue; const off = 4.6 + roll() * 1.2, x = way[i][0] + px * off * side, z = way[i][1] + pz * off * side; if (map('road', x, z) < .05 && steep(x, z) < .6 && height(x, z) > 3 && !busy(x, z, 0)) put('cypress', x, z, .75 + roll() * .5, .15); } } });
  const G = 5.2; for (let j = -96; j < 96; j++) for (let i = -96; i < 96; i++) {
    const x = (i + .15 + roll() * .7) * G, z = (j + .15 + roll() * .7) * G, a = roll(), b = roll(), h = height(x, z); if (h < 1.1) { if (h > -.5 && h < .9 && a < .16 && steep(x, z) < .5 && clump(x, z, 23) > .55) put('reeds', x, z, .7 + b * .6, .1); continue; }
    const s = steep(x, z), road = Math.max(map('road', x, z), map('road', x + 2, z), map('road', x - 2, z), map('road', x, z + 2), map('road', x, z - 2)), wood = near('wood', x, z) < 62, grove = near('grove', x, z) < 58, open = busy(x, z, wood ? -4 : 3), dry = map('dry', x, z), grass = map('grass', x, z), c = clump(x, z, 37), vista = near('lookout', x, z) < 60 && z < place('lookout').z + 4;
    if (road > .04 || open) continue;
    if (s > .95) { if (a < .035 && h < 60) put('cliff', x, z, .5 + b * .8, 1.4); else if (a < .10) put('boulder', x, z, .8 + b * 1.5, .5); continue; }
    if (s > .62) { if (a < .07) put('boulder', x, z, .6 + b * 1.2, .35); else if (a < .12 && h < 70) put('pine', x, z, .7 + b * .5, .3); else if (a < .24) put('bush', x, z, .7 + b * .7, .1); continue; }
    if (wood) { if (a < .42) { put('cypress', x, z, .8 + b * .6, .15); continue; } }
    else if (grove) { if (a < .3) { put('olive', x, z, .95 + b * .45, .15); continue; } }
    else if (!vista) { if (c > .62 && a < .34 && h < 62) { put(dry > .62 && b > .5 ? 'pine' : 'olive', x, z, .75 + b * .5, .15); continue; } if (a < .012 && h < 75) { put(b > .5 ? 'cypress' : 'olive', x, z, .9 + b * .4, .15); continue; } }
    const k = roll(); if (k < .05) put('rock', x, z, .6 + b * 1.6, .02); else if (k < .065) put('boulder', x, z, .45 + b * .9, .25); else if (k < .11 + .1 * dry) put(b > .35 ? 'bush' : 'laurel', x, z, .6 + roll() * .7, .05); else if (grass > .5 && clump(x, z, 13) > .6 && k < .62) put('flowers', x, z, .8 + b * .7, .02);
  }
  // Small broken pieces of old buildings, close to the roads.
  for (const way of land.roads) for (let i = 3; i < way.length - 3; i++) if (roll() < .12) { const [x0, z0] = way[i], a = roll() * 6.28, x = x0 + Math.sin(a) * (4 + roll() * 7), z = z0 + Math.cos(a) * (4 + roll() * 7); if (map('road', x, z) < .02 && steep(x, z) < .4 && height(x, z) > 2 && !busy(x, z, 2)) put('piece' + Math.floor(roll() * 3), x, z, .9 + roll() * .3, .1); }
}

// Once the models exist we know how thick each trunk is: make them solid. A small ruin brings its own walls and drums, sized and turned as it stands (as scenery.js draws it).
// The flat rocks are floors (ledges.js).
export function makeSolid(land, sizes) { layLedges(land); for (const t of land.things) { const s = sizes[t.kind]; if (s?.colliders) { const c = Math.cos(t.turn), n = Math.sin(t.turn), k = t.size; for (const b of s.colliders) { const x = t.x + (b.x * c + b.z * n) * k, z = t.z + (b.z * c - b.x * n) * k, top = t.y + (b.h ?? s.height) * k, wall = s.trunk * k > .9; land.addSolid(b.r !== undefined ? { x, z, r: b.r * k, top, wall } : { x, z, w: b.w * k, d: b.d * k, turn: (b.turn || 0) + t.turn, top, wall }); } } else if (s?.trunk) land.addSolid({ x: t.x, z: t.z, r: s.trunk * t.size, top: t.solidTop ?? t.y + s.height * t.size, wall: s.trunk * t.size > .9, see: t.kind === 'boulder' || t.kind === 'cliff' ? s.radius * t.size * .95 : undefined }); } }
