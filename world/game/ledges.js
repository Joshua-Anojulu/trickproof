// The flat rocks of the island (kind 'rock' among land.things): low outcrops of the bedrock in the turf, 407 of them. Everybody walks over them, so the rules know their shape: a grid of heights for
// each of the three (ledge-shapes.js), measured on the very triangles that are drawn. Which of the three one is, how it is turned and how it lies over with its slope is said here, and growth.js draws by the same rule.
// Until 22 Dec they were only drawn: he and everyone else walked straight through them, up to the waist in the biggest.
import { Math } from './exact.js';
import { STEP, SIDE, TALL, LETTERS, SHAPES } from './ledge-shapes.js';
const GRIDS = SHAPES.map(s => Float64Array.from(s, c => LETTERS.indexOf(c) * TALL)), HALF = (SIDE - 1) / 2, REACH = HALF * STEP;
export const LIES = 1, STEEPEST = .8;   // it lies over with all of the slope under it, up to 39 degrees (as growth.js shears every stone)
export const shapeOf = t => { const v = t.tint * 7.31 + t.x * .013; return Math.floor((v - Math.floor(v)) * GRIDS.length); };
// How high the stone stands over the slope at (u, v), metres from its middle at size 1, before it is turned.
function high(grid, u, v) { const a = u / STEP + HALF, b = v / STEP + HALF, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= SIDE - 1 || j >= SIDE - 1) return 0; const x = a - i, y = b - j, k = j * SIDE + i; return (grid[k] * (1 - x) + grid[k + 1] * x) * (1 - y) + (grid[k + SIDE] * (1 - x) + grid[k + SIDE + 1] * x) * y; }
export function ledge(land, t) {
  const grid = GRIDS[shapeOf(t)], size = t.size, c = Math.cos(t.turn), s = Math.sin(t.turn), slope = (a, b) => Math.max(-STEEPEST, Math.min(STEEPEST, (land.height(t.x + a, t.z + b) - land.height(t.x - a, t.z - b)) / 2)) * LIES, east = slope(1, 0), south = slope(0, 1), eu = east * c - south * s, ev = east * s + south * c;
  return { rock: true, x: t.x, y: t.y, z: t.z, turn: t.turn, far: REACH * size, at: (u, v) => { const h = high(grid, u / size, v / size); return h > .01 ? h * size + eu * u + ev * v : null; } };
}
// A few were scattered on the lip or at the foot of a cliff: no bed comes out of the turf there, and half of the stone would hang in the air. Those are not on the island, for the eye neither.
function finds(land, t) {
  const slope = (a, b) => (land.height(t.x + a, t.z + b) - land.height(t.x - a, t.z - b)) / 2, east = slope(1, 0), south = slope(0, 1), here = land.height(t.x, t.z);
  for (const r of [.6, 1.2]) for (const [a, b] of [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]]) { const x = a * r * t.size, z = b * r * t.size; if (land.steep(t.x + x, t.z + z) > 1.05 || land.height(t.x + x, t.z + z) - here - east * x - south * z < -.55 * t.size) return false; }
  return true;
}
// Once, before anything stands or grows by them (makeSolid in land.js, growth.js, whichever comes first).
export function layLedges(land) {
  if (land.ledges) return; const lost = land.things.filter(t => t.kind === 'rock' && !finds(land, t)); if (lost.length) { const kept = land.things.filter(t => !lost.includes(t)); land.things.length = 0; for (const t of kept) land.things.push(t); }
  land.ledges = []; for (const t of land.things) if (t.kind === 'rock') { land.ledges.push(t); land.addFloor(ledge(land, t)); }
}
