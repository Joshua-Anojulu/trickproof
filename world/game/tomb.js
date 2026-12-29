// The tomb under the island (step 5): a small beehive tomb cut into the hill east of the start, its passage open to the sky, a door passage, a round vaulted
// chamber and a rock-cut side room (docs/briefs/tomb-design.md; what this file holds, in words: docs/briefs/tomb-ground.md). No graphics in this file.
// TOMB holds every measure and every working name. dig(land) cuts the tomb into the land: game/real/look.js runs it right after settle(land) (never painted.html,
// never the older tools, and not with ?tomb=0). It leaves land.tomb: what was dug, the cap over it, the ceilings, the parts the building is drawn from, how much sky
// each spot sees, the rift the sun comes through, and a walk through it all.
import { Math } from './exact.js';
import { HALF } from './places.js';
import { carve } from './real/crag.js';   // how the realistic look pushes steep rock in and out (numbers only)

const F = 21.0;
export const TOMB = {
  names: { place: 'The Wanax\'s Mound', king: 'The Wanax', cup: 'Cup of the Wanax' },   // working names: the person may change them
  F,                                                  // the floor, metres above the sea
  centre: { x: -41, z: 291 },                         // the chamber's middle; the axis runs along z 291 and the door faces east (+x)
  window: { x0: -53, x1: -5, z0: 273, z1: 303 },      // the land changes nowhere outside this
  forecourt: { x0: -17, x1: -10, z0: 287.5, z1: 294.5, y: 20.6, blend: 3 },   // a hollow levelled; the land eases back to itself over blend metres
  dromos: { x0: -31.5, x1: -17, z0: 289.2, z1: 292.8, y0: F, y1: 20.6, coping: .1, even: .2, longest: 2 },   // open to the sky; the floor falls from y0 at the façade to y1 at the mouth.
                                                      // each wall is cut into lengths over which the hill behind varies by at most `even`: its top is the highest hill there + coping
  passage: { x0: -34.5, x1: -31.5, z0: 289.8, z1: 292.2, high: 4.2 },   // the door passage, under the lintel
  threshold: { x0: -32.4, x1: -31.5, proud: .02 },    // the threshold slab, a finger high (it lies still in this run)
  chamber: { r: 6.5, out: 8.6, dug: 8.5, boxes: 48, crack: .7,   // inner and outer radius of the ring of masonry (the drawn masonry is 1.5 m; the box reaches the first post left as it was: the rules' slope
                                                      // test looks .9 m out from a body against the wall, and the land there is a triangle of posts up to 1.4 m further); posts this far out are dug; the ring in so many boxes; the crack at the top
    vault: [[0, 6.5], [2.4, 6.5], [3.5, 6.3], [5, 5.6], [6.5, 4.4], [8, 2.8], [9, 1.4], [9.5, 0]] },   // the vault: [height above the floor, inner radius]
  blocks: [{ x: -40.2, z: 288.4, r: .6, high: .7 }, { x: -42.3, z: 287.6, r: .6, high: .7 }],   // two blocks fallen from the vault
  bier: { x: -46.9, z: 291, w: .9, d: 2.2, high: .6 },   // along z; the king lies on it (the next run)
  hearth: { x: -36.8, z: 287.6, r: .5, high: .45, ember: .62, flame: .3, smoke: 1.5 },   // just inside the door, north of the axis: embers on the floor; they burn (and light) as strongly as an unlit altar's (ember), their flames
                                                      // stand so high beside an altar's (flame), and a little smoke rises from them (puffs a second; game/real/effects.js)
  reek: { tall: 46, foot: .10, grow: .045, colour: [.15, .135, .12], pace: 1.1 },   // the thread of its smoke that comes out of the rift on top of the mound (drawn by game/real/fire.js)
  side: { x0: -42, x1: -40, z0: 283.0, z1: 284.6, high: 2.8 },   // the side door, through the ring to the side room
  room: { x0: -43.1, x1: -38.9, z0: 278.8, z1: 283.0, high: 3.0 },   // the rock-cut side room
  bench: { z0: 278.8, z1: 279.4, high: .5, cup: { x: -40.1, z: 279.1 } },   // along the side room's south wall. The cup stands a pace east of the door's middle: there his own back does not hide it from the camera as he
                                                      // comes in, and the straight way to it still leads over the slab
  slab: { x0: -41.9, x1: -40.1, z0: 279.4, z1: 282.0, pivot: 280.7 },   // the tipping slab over the pit (it lies still in this run: a floor)
  pit: { floor: 19.1, posts: { x0: -42, x1: -40, z0: 279, z1: 282 }, frame: .2 },   // the pit under the slab: the land is dug to its floor, its walls are four solids
  wall: { reach: .52, under: .4, thick: 1.5 },        // reach: the rules' slope test looks .9 m out from a body .38 m round, so every post row nearer than this behind a wall's face is
                                                      // dug with the next, and the box reaches back to the first row left as it was. under: box tops under the cap are the cap less this
  cap: { r: 9.6, band: .2, lift: .1, tuck: .15, under: 1, slab: .3,   // the hill's skin over all of it: lift over the old hill, easing to 0 at the rim over band metres,
                                                      // then tuck below the land for `under` metres (drawn only, it hides the coarse land far off); slab: how thick it counts for the eye
    room: 3, passage: { x0: -36.5, x1: -30.5, z0: 286, z1: 296 }, facade: -31.5 },   // also over the side room and its walls + room metres, and over the door passage; never east of the façade
  rift: { from: [-38.4, 292.6], to: [-46.1, 294.5], wide: .8, hours: [10, 14] },   // an old earthquake rift through the hill along the sun's path: the sun reaches the crack from 10 to 14 h
  loose: [{ at: .12, side: 1, r: .45, high: .5 }, { at: .38, side: -1, r: .6, high: .55 }, { at: .63, side: 1, r: .4, high: .4 }, { at: .86, side: -1, r: .5, high: .5 }],   // tumbled blocks beside the rift
  grass: { edge: [9.5, 11] },                         // no grass on the cap: its edge wanders between these radii
  road: .5,                                           // trodden earth on the dug ground (dromos, forecourt and under the hill)
  keep: 1,                                            // things are taken away within this many metres of anything dug or built
  hold: 4,                                            // the rock beside what was dug is pushed in (game/real/crag.js) less and less towards it over this many metres
  // What stands on steep rock within `reach` metres of the mound or the cut is set down on the ground as it is drawn. high: how high each kind is, foot: its underside from the middle out
  // ([radius, height]), both at size 1; where the land is steeper than `rest` no loose thing lies, and none is sunk deeper than `deep` of its height: those are taken away.
  settle: { reach: 25, rest: 1.2, deep: .6, high: { boulder: 2, rock: .33, cliff: 8.4, olive: 4.8, cypress: 9.3, pine: 7.6, bush: 1, laurel: 1.5 }, foot: { boulder: [[.8, .1], [1.2, .35]], rock: [[.75, -.7], [1.05, -.6]], cliff: [[1, -.3], [2, 0], [3, .4]], olive: [[.3, 0]], cypress: [[.22, 0]], pine: [[.3, 0]], bush: [[.25, 0]], laurel: [[.25, 0]] } },
  place: { id: 'tomb', name: 'The Wanax\'s Mound', x: -24, z: 291, r: 1.6 },   // for the next run: found between the dromos walls (not in PLACES: see the design, section 12)
  cover: { x0: -50, z0: 274, step: .5, nx: 84, nz: 52, rays: 40, bounce: 2, stone: .9, passes: 20,   // the sky each half-metre cell sees from a metre over its floor (land.tomb.cover); light off the ground outside counts bounce, off the stone inside stone, passed on so many times
    least: .09,                                       // as drawn (game/real/terrain.js) every cell under the hill sees this much more (1 - (1 - open) x (1 - least)): the pale stone passes light on further than the cells reckon
    eyes: { power: 1.45, most: 15, him: .85, in: 1.2, out: .8, night: .6, lamp: .6,
      ahead: { x: -38, z: 291, from: 7, full: 2.2, share: .72, look: [.15, .7] },   // before the door they also read the place inside at x, z: from `from` metres before the facade, wholly at `full`, as far as the camera looks in (look: cosine to the axis), and open by this share (in steps of brightness)
      door: [.68, 1],   // how much of that opening is given back by what lies outside the hill, seen from under it or before its door (a power of it): at noon, at night
      burn: .75 } },   // burn: how much of that is kept from the sun's own light where it strikes under the hill (a power of it)   // eyes that get used to the dark (game/real/stage.js): under a ceiling the picture brightens to (1 / open at the eye) ^ power, between 1 and most, metered at the eye and (him: so much) at his chest,
                                                      // in over `in` seconds, back over `out`; at night (eyes already used to the dark outside) power counts `night` less. The hearth's light eases in over `lamp` s
                                                      // once the eye is under the hill or in the cut before the door (game/real/fire.js). Brighter than the design's 1 + 4 x (1 - open): the lead's bar is a fight readable like a dim stone church
  // The building as drawn (game/real/tomb.js, docs/briefs/tomb-build.md). Feet and the eye go by the parts dig() makes, never by these.
  drawn: {
    fit: .03, lean: .08,                              // a drawn face stands at most fit off a solid's face where people go (up to 2.4 m over a floor); the vault's courses higher up at most lean off its table
    courses: 24, course: [.50, .28], block: [.7, 1.6], deep: [.6, 1.0],   // the vault: courses from the floor to the crown, their height at the foot and at the top, the blocks' length along a course and depth into the hill
    wall: { course: [.42, .72], block: [.8, 1.9] },   // the dromos walls and the façade: rough blocks, course heights and lengths
    coping: { length: [1, 1.8], thick: [.35, .5], lip: [.03, .08] },
    lintel: { long: 4.6, high: 1.1, deep: 1.0 },      // the façade's lintel over the door (its ends run into the hill behind the dromos walls)
    inner: { high: .9, deep: 1.1, crack: .03 },       // the inner lintel at the chamber's end of the door passage, cracked through
    triangle: { base: 2.4, high: 2.3, back: .25 },    // the relieving triangle over the façade's lintel; its loose fill stands this far behind the façade
    nails: { courses: [6, 18], step: .55 },           // rows of nail holes on these courses of the vault, a hole about every step metres
    soot: { r: 2.4, high: 4.2 },                      // soot on the stone round the hearth and up the wall over it
    roots: 18, thistles: 12, near: 60, far: 600,      // roots through the crack, dry clumps on the cap; the fine building within near metres of the eye, the coarse one to far
  },
  stones: { x0: -37.5, x1: -33.3, passage: [289.8, 292.2], chamber: [289.0, 293.0], count: 7 },   // the stones over the inner door that will fall (the next run's trap; drawn now only as hidden meshes)
  spots: {   // for the hooks (?at=...): where he stands, facing (degrees, 0 = +z, 90 = +x)
    'tomb': { x: -13, z: 291, face: -90 },            // the forecourt, facing in
    'tomb-door': { x: -33.6, z: 291, face: -90 },     // in the door passage, under the lintel, facing the chamber
    'tomb-king': { x: -44.6, z: 291, face: -90 },     // before the bier
    'tomb-room': { x: -41, z: 282.6, face: 180 },     // in the side room by its door, facing the bench
    'tomb-wall': { x: -35.5, z: 293.6, face: -115 },  // his back to the chamber wall by the door, facing in
    'tomb-cap': { x: -41.5, z: 291.5, face: 90 },     // on the hill over the chamber, facing the dromos
    'tomb-rift': { x: -42.6, z: 292.4, face: 160 },   // on the hill beside the rift
  },
  // The spots a player passes, in order, and back out again (feet on the floor all the way: tools/tomb.mjs walks it, tools/eye.mjs films it).
  walk: [['forecourt', -13, 291], ['dromos', -24, 291], ['threshold', -32, 291], ['door passage', -33.6, 291], ['chamber', -41, 291], ['bier', -45.6, 291],
    ['', -40, 292.5], ['by the door', -35.5, 293.6], ['', -38.6, 288.6], ['', -40.6, 286.0], ['side door', -41, 283.8], ['side room', -41, 282.6], ['', -42.3, 281.6], ['bench', -42.3, 279.95],
    ['', -42.3, 281.6], ['side room', -41, 282.6], ['side door', -41, 283.8], ['', -40.6, 286.0], ['', -38.0, 289.3], ['chamber', -36.2, 291], ['door passage', -33.6, 291], ['threshold', -32, 291],
    ['dromos', -24, 291], ['forecourt', -13, 291]],
};

const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const T = TOMB, C = T.centre, inBox = (b, x, z, m = 0) => x >= b.x0 - m && x <= b.x1 + m && z >= b.z0 - m && z <= b.z1 + m;
const rOf = (x, z) => Math.hypot(x - C.x, z - C.z);
// The vault: its inner radius at a height over the floor, and the height of its surface over a radius (Infinity outside it).
export function vaultRadius(h) { const V = T.chamber.vault; if (h <= 0) return V[0][1]; for (let i = 1; i < V.length; i++) if (h <= V[i][0]) { const [h0, r0] = V[i - 1], [h1, r1] = V[i]; return r0 + (r1 - r0) * (h - h0) / (h1 - h0); } return 0; }
export function vaultHeight(r) { const V = T.chamber.vault; if (r > V[0][1]) return Infinity; for (let i = V.length - 1; i > 1; i--) if (r <= V[i - 1][1]) { const [h0, r0] = V[i - 1], [h1, r1] = V[i]; if (r >= r1) return h0 + (h1 - h0) * (r0 - r) / Math.max(1e-9, r0 - r1); } return V[1][0]; }
// The sun's way at an hour (as game/real/stage.js sets it), a unit vector toward the sun.
export function sunAt(hour) { const a = (hour - 6) / 12 * Math.PI, up = Math.sin(a), d = [Math.cos(a), Math.max(.06, Math.abs(up)), .351], l = Math.hypot(...d); return d.map(v => v / l); }
// Post rows behind a straight wall's face (face: its coordinate; out: +1 or -1, away from the room): the rows dug, and where the wall's box ends (the first row left alone).
function rows(face, out) { const p = out > 0 ? Math.ceil(face + 1e-9) : Math.floor(face - 1e-9), dug = Math.abs(p - face) < T.wall.reach ? [p, p + out] : [p]; return { dug, back: dug[dug.length - 1] + out }; }

export function dig(land) {
  if (land.tomb) return land.tomb;
  const began = typeof performance === 'undefined' ? Date.now() : performance.now(), now = () => (typeof performance === 'undefined' ? Date.now() : performance.now()) - began;
  const N = land.N, H = land.H, W = T.window, WN = W.x1 - W.x0 + 1, WD = W.z1 - W.z0 + 1, at = (x, z) => (z + HALF) * N + x + HALF, wi = (x, z) => (z - W.z0) * WN + x - W.x0;
  const old = new Float32Array(WN * WD); for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) old[wi(x, z)] = H[at(x, z)];
  // the land's height before the dig (the same two triangles a square as land.height), here and everywhere else
  const skin = (x, z) => { if (!(x >= W.x0 && x < W.x1 && z >= W.z0 && z < W.z1)) return land.height(x, z); const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, h00 = old[wi(i, j)], h10 = old[wi(i + 1, j)], h01 = old[wi(i, j + 1)], h11 = old[wi(i + 1, j + 1)];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); };
  const before = land.things.map(t => land.height(t.x, t.z));

  /* ---------- the cap: where it lies and how high ---------- */
  const R = T.room, cp = T.cap, roomCap = { x0: R.x0 - cp.room, x1: R.x1 + cp.room, z0: R.z0 - cp.room, z1: R.z1 + cp.room };
  const boxIn = (b, x, z) => Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);   // how far inside a box (below 0 outside)
  const capIn = (x, z) => Math.max(cp.r - rOf(x, z), boxIn(roomCap, x, z), boxIn(cp.passage, x, z));   // how far inside the cap's rim, below 0 outside it
  const lift = e => e >= cp.band ? cp.lift : e >= 0 ? cp.lift * e / cp.band : -cp.tuck * Math.min(1, -e / cp.band);
  const capTop = (x, z) => { if (x > cp.facade) return null; const e = capIn(x, z); return e >= 0 ? skin(x, z) + lift(e) : null; };   // the walkable cap, or null
  const capSkin = (x, z) => { if (x > cp.facade) return null; const e = capIn(x, z); return e >= -cp.under ? skin(x, z) + lift(e) : null; };   // as drawn: on beyond the rim, tucked under the land

  /* ---------- the forecourt: levelled, the land eased back to itself round it ---------- */
  const fc = T.forecourt, share = (x, z) => { const dx = Math.max(fc.x0 - x, 0, x - fc.x1), dz = Math.max(fc.z0 - z, 0, z - fc.z1), d = Math.hypot(dx, dz); return d >= fc.blend ? 0 : 1 - smooth(d / fc.blend); };
  for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) { const w = share(x, z); if (w > 0) H[at(x, z)] += (fc.y - H[at(x, z)]) * w; }

  /* ---------- what is dug, and to what height ---------- */
  const D = T.dromos, P = T.passage, S = T.side, pit = T.pit.posts, grade = x => D.y0 + (D.y1 - D.y0) * (x - D.x0) / (D.x1 - D.x0);
  const dS = rows(D.z0, -1), dN = rows(D.z1, 1), pS = rows(P.z0, -1), pN = rows(P.z1, 1), rW = rows(R.x0, -1), rE = rows(R.x1, 1), rSo = rows(R.z0, -1);
  const span = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); return z => z >= lo && z <= hi; };
  const inDromos = span(dS.dug[dS.dug.length - 1], dN.dug[dN.dug.length - 1]), inPassage = span(pS.dug[0], pN.dug[0]);
  const floorOf = (x, z) => {   // the dug height of a post, or null where it stays
    if (x >= pit.x0 && x <= pit.x1 && z >= pit.z0 && z <= pit.z1) return T.pit.floor;
    if (x >= Math.ceil(D.x0) && x <= D.x1 && inDromos(z)) return grade(x);
    if (x >= Math.ceil(P.x0) && x <= Math.floor(P.x1) && inPassage(z)) return F;
    // Keep both ends of the land mesh's diagonal under the roof. Otherwise
    // the last dug triangle leaves a hollow just outside the circular rim.
    if (rOf(x, z) <= T.chamber.dug && rOf(x + 1, z - 1) <= cp.r && rOf(x - 1, z + 1) <= cp.r) return F;
    if (x >= Math.ceil(S.x0) && x <= Math.floor(S.x1) && z >= Math.ceil(S.z0) && z <= Math.floor(S.z1)) return F;
    if (x >= rW.dug[0] && x <= rE.dug[0] && z >= rSo.dug[0] && z <= Math.floor(R.z1)) return F;
    return null;
  };
  const hill = new Float32Array(WN * WD);   // the land after the forecourt, before the trench: the dromos walls' tops follow it
  for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) { hill[wi(x, z)] = H[at(x, z)]; const y = floorOf(x, z); if (y !== null) H[at(x, z)] = y; }
  const changed = new Uint8Array(WN * WD); let moved = 0; for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) if (H[at(x, z)] !== old[wi(x, z)]) { changed[wi(x, z)] = 1; moved++; }
  // dug(x, z): was the post nearest (x, z), or one next to it, changed (for a point between posts: any post round it); reach: posts this much further out count too
  const dug = (x, z, reach = 1) => { const i0 = Math.floor(x) - reach, i1 = Math.ceil(x) + reach, j0 = Math.floor(z) - reach, j1 = Math.ceil(z) + reach; if (i1 < W.x0 || i0 > W.x1 || j1 < W.z0 || j0 > W.z1) return false;
    for (let j = Math.max(j0, W.z0); j <= Math.min(j1, W.z1); j++) for (let i = Math.max(i0, W.x0); i <= Math.min(i1, W.x1); i++) if (changed[wi(i, j)]) return true; return false; };
  // dug.hold(x, z), for the finest squares: how much of its push the rock keeps from getting, 1 where the dig changed the land and under the hill's skin, less and less over the next T.hold metres.
  // Pushed in at once, the rock broke off just behind the cut's wall in a row of black teeth.
  { const far = T.hold + 2, hw = WN + 2 * far, hd = WD + 2 * far, from = new Uint8Array(hw * hd), near = new Float32Array(hw * hd).fill(far + 1), hi = (x, z) => (z - W.z0 + far) * hw + x - W.x0 + far;
    for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) from[hi(x, z)] = changed[wi(x, z)] || capSkin(x, z) !== null ? 1 : 0;
    for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) if (from[hi(x, z)]) for (let b = -far; b <= far; b++) for (let a = -far; a <= far; a++) { const k = hi(x + a, z + b), m = Math.max(Math.abs(a), Math.abs(b)); if (m < near[k]) near[k] = m; }
    dug.hold = (x, z) => { if (dug(x, z)) return 1; const i = Math.floor(x), j = Math.floor(z); if (i < W.x0 - far || i >= W.x1 + far || j < W.z0 - far || j >= W.z1 + far) return 0; const a = x - i, b = z - j, k = hi(i, j), m = (near[k] * (1 - a) + near[k + 1] * a) * (1 - b) + (near[k + hw] * (1 - a) + near[k + hw + 1] * a) * b, t = Math.max(0, Math.min(1, (m - 2) / T.hold)); return 1 - t * t * (3 - 2 * t); }; }

  /* ---------- the parts: every wall, floor, ceiling and stone, as feet and the eye meet them and the building is drawn ---------- */
  const parts = [], box = (name, kind, x0, x1, z0, z1, more = {}) => { const p = { name, kind, shape: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, turn: 0, x0, x1, z0, z1, ...more }; parts.push(p); return p; };
  const lowCap = (x0, x1, z0, z1) => { let m = Infinity; for (let z = z0; z <= z1 + 1e-9; z += Math.min(.1, (z1 - z0) / 2 || .1)) for (let x = x0; x <= x1 + 1e-9; x += Math.min(.1, (x1 - x0) / 2 || .1)) { const c = capTop(Math.min(x, cp.facade), z); if (c !== null) m = Math.min(m, c); } return m; };
  const under = (x0, x1, z0, z1) => lowCap(x0, x1, z0, z1) - T.wall.under - .02;   // a box under the cap: its top (2 cm for the cap's slope between the samples)
  const underTurned = (x, z, w, d, turn) => { let m = Infinity; const c = Math.cos(turn), n = Math.sin(turn); for (let u = -w / 2; u <= w / 2 + 1e-9; u += .1) for (let v = -d / 2; v <= d / 2 + 1e-9; v += .1) { const px = x + u * c + v * n, pz = z - u * n + v * c, cap = capTop(Math.min(px, cp.facade), pz); if (cap !== null) m = Math.min(m, cap); } return m - T.wall.under - .02; };
  const hillAt = (x, z) => { const i = Math.floor(x), a = x - i; return hill[wi(i, z)] * (1 - a) + hill[wi(i + 1, z)] * a; };   // along a post row z: the hill as it stands after the dig (it is not dug there)
  // the dromos walls, in lengths that follow the hill behind them; their outer face is the first post row left alone
  for (const [side, face, back] of [['south', D.z0, dS.back], ['north', D.z1, dN.back]]) {
    const z0 = Math.min(face, back), z1 = Math.max(face, back), xs = []; for (let k = 0; D.x0 + k * .1 < D.x1 - 1e-6; k++) xs.push(+(D.x0 + k * .1).toFixed(4)); xs.push(D.x1);   // every 10 cm, posts included
    for (let a = 0, n = 0; a < xs.length - 1;) {   // a length runs on while the hill behind it varies by no more than `even` and it is no longer than `longest`
      let lo = hillAt(xs[a], back), hi = lo, b = a + 1; for (; b < xs.length; b++) { const h = hillAt(xs[b], back); if (Math.max(hi, h) - Math.min(lo, h) > D.even || xs[b] - xs[a] > D.longest + 1e-9) break; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      b = Math.max(a + 1, b - 1); for (let i = a; i <= b; i++) hi = Math.max(hi, hillAt(xs[i], back));
      box(`dromos ${side} wall ${++n}`, 'wall', xs[a], xs[b], z0, z1, { top: hi + D.coping, bottom: grade(xs[b]) - .5, side, back }); a = b;
    }
  }
  // the door passage's walls (through the ring) and its ceiling
  for (const [side, face, back] of [['south', P.z0, pS.back], ['north', P.z1, pN.back]]) { const z0 = Math.min(face, back), z1 = Math.max(face, back); box(`passage ${side} wall`, 'wall', P.x0 - .2, P.x1, z0, z1, { top: under(P.x0 - .2, P.x1, z0, z1), bottom: F - .5 }); }
  const doorIn = C.x + Math.sqrt(vaultRadius(P.high) ** 2 - ((P.z1 - P.z0) / 2) ** 2) - .05;   // the door passage reaches in to the vault's face at the lintel's height
  box('passage lintel', 'lid', doorIn, P.x1, P.z0, P.z1, { bottom: F + P.high, top: 'cap' });
  box('facade', 'face', D.x0, D.x0, D.z0, D.z1, { bottom: F, top: capTop(D.x0, C.z), lintel: F + P.high, door: [P.z0, P.z1] });   // the face to draw: masonry from the floor to the cap, the door in it
  box('threshold', 'floor', T.threshold.x0, T.threshold.x1, P.z0, P.z1, { y: F, high: T.threshold.proud, slab: 'threshold' });
  box('dromos floor', 'floor', D.x0, D.x1, D.z0, D.z1, { land: true, y0: D.y0, y1: D.y1 });   // the land itself: drawn paving lies on it
  box('forecourt', 'floor', fc.x0, fc.x1, fc.z0, fc.z1, { land: true, y: fc.y });
  box('passage floor', 'floor', P.x0, P.x1, P.z0, P.z1, { land: true, y: F });
  // the ring: boxes round the chamber, none across a door; those beside the side room reach only the drawn masonry's depth, so as not to stand in it
  const K = T.chamber, step = 2 * Math.PI / K.boxes, wide = 2 * K.r * Math.tan(step / 2) + .15, drawn = 1.5;
  for (let k = 0; k < K.boxes; k++) {
    const a = k * step, ca = Math.cos(a), sa = Math.sin(a), corners = out => { const c = []; for (const t of [-wide / 2, wide / 2]) for (const r of [K.r, out]) c.push([C.x + r * ca + t * sa, C.z + r * sa - t * ca]); return c; };
    let out = K.out, cs = corners(out); if (cs.some(([px, pz]) => px > R.x0 && px < R.x1 && pz < R.z1)) cs = corners(out = K.r + drawn);
    if (cs.some(([px, pz]) => px > C.x && Math.abs(pz - C.z) < (P.z1 - P.z0) / 2 - .02) || cs.some(([px, pz]) => pz < C.z && px > S.x0 + .02 && px < S.x1 - .02)) continue;   // the door and the side door
    const mid = (K.r + out) / 2, x = C.x + mid * ca, z = C.z + mid * sa;
    parts.push({ name: `ring ${k}`, kind: 'wall', shape: 'box', x, z, w: wide, d: out - K.r, turn: Math.PI / 2 - a, top: underTurned(x, z, wide, out - K.r, Math.PI / 2 - a), bottom: F - .5, angle: a, drawn });
  }
  parts.push({ name: 'vault', kind: 'lid', shape: 'vault', x: C.x, z: C.z, r: K.r, out: K.out, y: F, table: K.vault, crack: K.crack, top: 'cap' });
  parts.push({ name: 'chamber floor', kind: 'floor', shape: 'round', x: C.x, z: C.z, r: K.r, land: true, y: F });
  T.blocks.forEach((b, i) => parts.push({ name: `fallen block ${i + 1}`, kind: 'loose', shape: 'round', x: b.x, z: b.z, r: b.r, bottom: F - .1, top: F + b.high }));
  { const b = T.bier; box('bier', 'floor', b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, { y: F, high: b.high }); }
  { const h = T.hearth; parts.push({ name: 'hearth', kind: 'loose', shape: 'round', x: h.x, z: h.z, r: h.r, bottom: F - .1, top: F + h.high }); }
  // the side door, the side room, its bench, the slab and the pit
  box('side door lintel', 'lid', S.x0, S.x1, S.z0, S.z1 + .1, { bottom: F + S.high, top: 'cap' });
  box('side door floor', 'floor', S.x0, S.x1, S.z0, S.z1, { land: true, y: F });
  const wx = rW.back, ex = rE.back, sz = rSo.back;
  box('side room west wall', 'wall', wx, R.x0, sz, R.z1, { top: under(wx, R.x0, sz, R.z1), bottom: F - .5 });
  box('side room east wall', 'wall', R.x1, ex, sz, R.z1, { top: under(R.x1, ex, sz, R.z1), bottom: F - .5 });
  box('side room south wall', 'wall', wx, ex, sz, R.z0, { top: under(wx, ex, sz, R.z0), bottom: F - .5 });
  box('side door west jamb', 'wall', wx, S.x0, R.z1, S.z1, { top: under(wx, S.x0, R.z1, S.z1), bottom: F - .5 });
  box('side door east jamb', 'wall', S.x1, ex, R.z1, S.z1, { top: under(S.x1, ex, R.z1, S.z1), bottom: F - .5 });
  box('side room ceiling', 'lid', R.x0, R.x1, R.z0, R.z1, { bottom: F + R.high, top: 'cap' });
  const sl = T.slab, fr = T.pit.frame;
  box('side room floor', 'floor', R.x0, R.x1, R.z0, R.z1, { y: F, high: 0, hole: { x0: sl.x0, x1: sl.x1, z0: sl.z0, z1: sl.z1 } });
  box('bench', 'floor', R.x0, R.x1, T.bench.z0, T.bench.z1, { y: F, high: T.bench.high });
  box('slab', 'floor', sl.x0, sl.x1, sl.z0, sl.z1, { y: F, high: 0, slab: 'tipping', pivot: sl.pivot });
  box('pit', 'pit', sl.x0, sl.x1, sl.z0, sl.z1, { land: true, y: T.pit.floor });
  for (const [n, x0, x1, z0, z1] of [['west', sl.x0 - fr, sl.x0, sl.z0 - fr, sl.z1 + fr], ['east', sl.x1, sl.x1 + fr, sl.z0 - fr, sl.z1 + fr], ['south', sl.x0, sl.x1, sl.z0 - fr, sl.z0], ['north', sl.x0, sl.x1, sl.z1, sl.z1 + fr]])
    box(`pit ${n} side`, 'frame', x0, x1, z0, z1, { top: F, bottom: T.pit.floor - .3 });   // the pit's sides, up to the floor: no wall to the paths, he walks over them
  // the cap, and the rift through it with stones tumbled beside it
  const rf = T.rift, [ax, az] = rf.from, [bx, bz] = rf.to, rl = Math.hypot(bx - ax, bz - az), rux = (bx - ax) / rl, ruz = (bz - az) / rl;
  parts.push({ name: 'cap', kind: 'cap', shape: 'cap', r: cp.r, x: C.x, z: C.z, room: roomCap, passage: cp.passage, facade: cp.facade, lift: cp.lift, band: cp.band, tuck: cp.tuck, under: cp.under });
  parts.push({ name: 'rift', kind: 'rift', shape: 'line', from: rf.from, to: rf.to, wide: rf.wide, crack: { x: C.x, y: F + K.vault[K.vault.length - 1][0], z: C.z, r: K.crack / 2 } });
  T.loose.forEach((s, i) => { const x = ax + (bx - ax) * s.at - ruz * s.side * (rf.wide / 2 + s.r + .15), z = az + (bz - az) * s.at + rux * s.side * (rf.wide / 2 + s.r + .15), y = capTop(x, z); parts.push({ name: `tumbled block ${i + 1}`, kind: 'loose', shape: 'round', x, z, r: s.r, bottom: y - .3, top: y + s.high, on: 'cap' }); });

  /* ---------- the ceilings: land.lid(x, z), the underside's height over a point (Infinity where none) ---------- */
  const lidBoxes = parts.filter(p => p.kind === 'lid' && p.shape === 'box');
  // under a door's lintel the lintel is the ceiling, though the vault's curve would come lower there
  const opening = (x, z) => z > P.z0 && z < P.z1 && x >= doorIn && x <= P.x1 || x > S.x0 && x < S.x1 && z >= S.z0 && z <= S.z1 + .1;
  const lid = (x, z) => { let best = Infinity; for (const b of lidBoxes) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.bottom < best) best = b.bottom; const r = rOf(x, z); if (r < K.r && !opening(x, z)) best = Math.min(best, F + vaultHeight(r)); return best; };
  // For the eye: how far a point is from the stone and earth over the rooms (below 0 inside it): each lintel or ceiling as a block from its underside up to the cap, and in the
  // chamber the vault, min(its height over this radius - y, its radius at this height - r), up to the cap (min(lid - y, R(y - F) - r)), inside the ring's face. Infinity where none is near.
  const lidBound = { x0: C.x - K.out - 1, x1: P.x1 + 1, z0: Math.min(R.z0, S.z0, C.z - K.out) - 1, z1: C.z + K.out + 1 };
  // where a door goes through the ring, below its lintel: the vault's wall is not there, only its curve overhead
  const doorway = (x, y, z) => z > P.z0 && z < P.z1 && x > C.x && y < F + P.high || x > S.x0 && x < S.x1 && z < C.z && y < F + S.high;
  const lidGap = (x, y, z) => {
    let g = Infinity;
    for (const b of lidBoxes) { const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1), out = dx || dz ? Math.hypot(dx, dz) : 0; if (out >= g) continue;
      const dh = out > 0 ? out : -Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z); let dv = b.bottom - y;   // the block's top (the cap over it) is asked only above its underside
      if (dv <= 0) { const cx = Math.max(b.x0, Math.min(b.x1, x)), cz = Math.max(b.z0, Math.min(b.z1, z)), top = capTop(Math.min(cx, cp.facade), cz) ?? skin(cx, cz); dv = y > top ? y - top : -Math.min(y - b.bottom, top - y); }
      const d = dh > 0 ? dv > 0 ? Math.hypot(dh, dv) : dh : dv > 0 ? dv : Math.max(dh, dv); if (d < g) g = d; }
    const r = rOf(x, z); if (r < K.r && y > F - .5 && !(opening(x, z) && y < F + (inBox(S, x, z, .1) ? S.high : P.high))) {    // inside the ring's face (the ring itself is boxes); the vault's crown lies well under the cap
      if (y < F + K.vault[K.vault.length - 1][0] + .2 || y < (capTop(x, z) ?? Infinity)) { const over = F + vaultHeight(r) - y, v = doorway(x, y, z) ? over : Math.min(over, vaultRadius(y - F) - r); if (v < g) g = v; } }
    return g; };

  /* ---------- maps: no grass on the cap or the dug ground, trodden earth on the dug ground ---------- */
  const edge = a => T.grass.edge[0] + (T.grass.edge[1] - T.grass.edge[0]) * (.5 + .3 * Math.sin(3 * a + 1.3) + .2 * Math.sin(7 * a + .4));
  for (let z = W.z0; z <= W.z1; z++) for (let x = W.x0; x <= W.x1; x++) {
    const k = at(x, z), w = share(x, z), bare = changed[wi(x, z)] || rOf(x, z) < edge(Math.atan2(z - C.z, x - C.x)) || boxIn(roomCap, x, z) > -.6 - .5 * Math.sin(x * 1.7 + z * .9) || x <= cp.facade && boxIn(cp.passage, x, z) > -.5;
    if (bare) land.maps.grass[k] = 0; else if (w > 0) land.maps.grass[k] = Math.round(land.maps.grass[k] * (1 - w));
    const trod = changed[wi(x, z)] && floorOf(x, z) !== null ? 1 : w; if (trod > 0) land.maps.road[k] = Math.max(land.maps.road[k], Math.round(T.road * 255 * trod));
  }

  /* ---------- things: none within a metre of what is dug or built, no tree or boulder on the cap; the rest follow the ground (or stand on the cap) ---------- */
  const near = T.keep, toRift = (x, z) => { const t = Math.max(0, Math.min(rl, (x - ax) * rux + (z - az) * ruz)); return Math.hypot(x - ax - rux * t, z - az - ruz * t); };
  const SOLID = new Set(['olive', 'cypress', 'pine', 'boulder', 'cliff', 'piece0', 'piece1', 'piece2']);
  const away = t => inBox(fc, t.x, t.z, near) || inBox({ x0: D.x0, x1: D.x1, z0: dS.back, z1: dN.back }, t.x, t.z, near) || inBox({ x0: P.x0 - .2, x1: P.x1, z0: pS.back, z1: pN.back }, t.x, t.z, near) || rOf(t.x, t.z) < K.out + near
    || inBox({ x0: wx, x1: ex, z0: sz, z1: S.z1 }, t.x, t.z, near) || toRift(t.x, t.z) < rf.wide / 2 + near || SOLID.has(t.kind) && capTop(t.x, t.z) !== null || changed[wi(Math.round(t.x), Math.round(t.z))] && floorOf(Math.round(t.x), Math.round(t.z)) !== null;
  const removed = [], kept = []; land.things.forEach((t, i) => { if (t.x > W.x0 - 1 && t.x < W.x1 + 1 && t.z > W.z0 - 1 && t.z < W.z1 + 1 && away(t)) { removed.push(t); return; } const c = capTop(t.x, t.z), dy = (c ?? land.height(t.x, t.z)) - before[i]; if (dy) t.y += dy; kept.push(t); });
  // Every thing is set down on the land as the rules have it, but the realistic look pushes steep rock in by up to 3 m: so stones and trees hang before it. None may near the mound: there each comes down
  // until its foot meets the drawn ground on every side. (The rest of the island, the painted page and ?tomb=0 are left as they were.)
  const drawnRound = (cx, cz, reach) => {   // the drawn ground round a point: its posts through carve(), as game/real/ground.js makes its finest squares. Returns the height over (x, z)
    const i0 = Math.floor(cx - reach), j0 = Math.floor(cz - reach), w = Math.ceil(cx + reach) - i0 + 1, d = Math.ceil(cz + reach) - j0 + 1, P = new Float32Array(w * d * 3), U = new Int8Array(w * d * 4), C = new Float32Array(w * d), list = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = i0 + i, z = j0 + j, gx = (H[at(x + 1, z)] - H[at(x - 1, z)]) / 2, gz = (H[at(x, z + 1)] - H[at(x, z - 1)]) / 2, l = 127 / Math.hypot(gx, 1, gz); P[k * 3] = x; P[k * 3 + 1] = C[k] = H[at(x, z)]; P[k * 3 + 2] = z; U[k * 4] = -gx * l; U[k * 4 + 1] = l; U[k * 4 + 2] = -gz * l; if (i < w - 1 && j < d - 1) list.push(k, k + w, k + 1, k + w + 1, k + 1, k + w); }
    const { P: Q, list: L } = carve(P, U, C, list, 1.5, .85, dug);
    return (x, z) => { let best = capSkin(x, z) ?? -Infinity; for (let i = 0; i < L.length; i += 3) { const a = L[i] * 3, b = L[i + 1] * 3, c = L[i + 2] * 3, t = (Q[b + 2] - Q[c + 2]) * (Q[a] - Q[c]) + (Q[c] - Q[b]) * (Q[a + 2] - Q[c + 2]); if (Math.abs(t) < 1e-9) continue;
      const u = ((Q[b + 2] - Q[c + 2]) * (x - Q[c]) + (Q[c] - Q[b]) * (z - Q[c + 2])) / t, v = ((Q[c + 2] - Q[a + 2]) * (x - Q[c]) + (Q[a] - Q[c]) * (z - Q[c + 2])) / t; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) best = Math.max(best, u * Q[a + 1] + v * Q[b + 1] + (1 - u - v) * Q[c + 1]); } return best; };
  };
  const ST = T.settle, hung = [], fromTomb = (x, z) => Math.min(rOf(x, z), Math.hypot(Math.max(D.x0 - x, 0, x - fc.x1), Math.max(D.z0 - z, 0, z - D.z1)));
  const stays = t => { const foot = ST.foot[t.kind]; if (!foot || fromTomb(t.x, t.z) > ST.reach) return true; const wide = foot[foot.length - 1][0] * t.size; let steep = 0; for (let k = 0; k < 8; k++) steep = Math.max(steep, land.steep(t.x + Math.cos(k * .785) * wide, t.z + Math.sin(k * .785) * wide)); if (steep < .6) return true;   // only steep rock is pushed
    const ground = drawnRound(t.x, t.z, wide + 3.5); let air = -Infinity; for (let k = 0; k < 16; k++) air = Math.max(air, Math.min(...foot.map(([r, y]) => t.y + (y - ground(t.x + Math.cos(k * .3927) * r * t.size, t.z + Math.sin(k * .3927) * r * t.size) / t.size) * t.size))); if (air < .06) return true;
    const down = air + .04, stay = land.steep(t.x, t.z) < ST.rest && ground(t.x, t.z) - (t.y - down) < ST.deep * ST.high[t.kind] * t.size; hung.push({ kind: t.kind, x: t.x, z: t.z, down: stay ? down : 0, away: !stay }); if (stay) t.y -= down; else removed.push(t); return stay; };
  land.things.length = 0; land.things.push(...kept.filter(stays));
  // The boulder straddling the north edge sinks into the slope on its uphill side.
  const stone = land.things.find(t => t.kind === 'boulder' && Math.hypot(t.x + 13.24, t.z - 303.58) < .05);
  if (stone) stone.solidTop = 18;

  /* ---------- what feet and the eye meet: solids and floors ---------- */
  for (const p of parts) {
    if ((p.kind === 'wall' || p.kind === 'loose' || p.kind === 'frame') && p.shape === 'box') land.addSolid({ x: p.x, z: p.z, w: p.w, d: p.d, turn: p.turn, top: p.top, bottom: p.bottom, wall: p.kind === 'wall', snug: true, of: 'tomb ' + p.name });
    // The first block lies across a steep slope. Keep its uphill edge above step height.
    else if (p.kind === 'loose') land.addSolid({ x: p.x, z: p.z, r: p.r, top: p.top + (p.name === 'tumbled block 1' ? .8 : 0), bottom: p.bottom, wall: false, snug: true, of: 'tomb ' + p.name });
    else if (p.kind === 'floor' && !p.land) { const hole = p.hole, hw = p.w / 2, hd = p.d / 2; land.addFloor({ x: p.x, y: p.y, z: p.z, turn: 0, far: Math.hypot(hw, hd) + .5, of: 'tomb ' + p.name,
      at: (u, v) => Math.abs(u) <= hw && Math.abs(v) <= hd && !(hole && p.x + u > hole.x0 && p.x + u < hole.x1 && p.z + v > hole.z0 && p.z + v < hole.z1) ? p.high : null }); }
  }
  // Follow the undug row halfway through the boxes' height variation. The
  // last stone runs down to the old lip so the approach stays as it was.
  const copingAt = (x, side) => {
    const back = side === 'south' ? dS.back : dN.back;
    const run = Math.min(1, (D.x1 - x) / D.coping);
    return hillAt(x, back) + D.coping + D.even * .5 * run * run;
  };
  const dcz = (dS.back + dN.back) / 2; land.addFloor({ x: (D.x0 + D.x1) / 2, y: 0, z: dcz, turn: 0, far: Math.hypot((D.x1 - D.x0) / 2, (dN.back - dS.back) / 2) + .5, of: 'tomb dromos walls',
    at: (u, v) => { const x = (D.x0 + D.x1) / 2 + u, z = dcz + v; if (x <= D.x0 || x > D.x1) return null; return z >= dS.back && z <= D.z0 ? copingAt(x, 'south') : z >= D.z1 && z <= dN.back ? copingAt(x, 'north') : null; } });
  const capFar = Math.max(cp.r, Math.hypot(Math.max(Math.abs(roomCap.x0 - C.x), Math.abs(roomCap.x1 - C.x)), Math.abs(roomCap.z0 - C.z))) + 1;
  land.addFloor({ roof: true, x: C.x, y: 0, z: C.z, turn: 0, far: capFar, of: 'tomb cap', at: (u, v) => capTop(C.x + u, C.z + v) });   // a roof: walkable from above, and the camera passes under it

  /* ---------- where he is, how much sky a spot sees ---------- */
  const space = (x, z, y = -Infinity) => {   // the space a point is in (y: his feet; over the cap's top he is on the cap)
    const c = capTop(x, z); if (c !== null && y > c - .7) return 'cap';
    if (inBox(fc, x, z)) return 'forecourt'; if (inBox(D, x, z)) return 'dromos'; if (x >= P.x0 - .2 && x <= P.x1 && z > P.z0 && z < P.z1) return 'door passage';
    if (rOf(x, z) < K.r) return 'chamber'; if (inBox(S, x, z)) return 'side door'; if (inBox(sl, x, z) && y < F - .5) return 'pit'; if (inBox(R, x, z)) return 'side room'; return null; };
  // the dromos walls' tops, every 10 cm along each side (the sky test asks them often)
  const tops = { south: new Float32Array(Math.ceil((D.x1 - D.x0) * 10) + 1), north: new Float32Array(Math.ceil((D.x1 - D.x0) * 10) + 1) };
  for (const p of parts) if (p.kind === 'wall' && p.side) for (let k = Math.round((p.x0 - D.x0) * 10); k <= Math.round((p.x1 - D.x0) * 10); k++) tops[p.side][k] = Math.max(tops[p.side][k], p.top);
  const air = (x, y, z) => {   // is this point in the open air of the tomb's spaces or above the land (for the sky test)?
    if (y < land.height(x, z)) return false; if (x < W.x0 || x > W.x1 || z < W.z0 || z > W.z1) return true; const c = capSkin(x, z);
    if (c === null || y >= c) { if (x >= D.x0 && x <= D.x1) { const k = Math.round((x - D.x0) * 10); if (z >= dS.back && z <= D.z0 && y < tops.south[k] || z >= D.z1 && z <= dN.back && y < tops.north[k]) return false; } return true; }
    if (x >= P.x0 - .2 && x <= P.x1 && z > P.z0 && z < P.z1) return y < F + P.high; const r = rOf(x, z); if (r < K.r) return y < F + vaultHeight(r) && r < vaultRadius(y - F);
    if (inBox(S, x, z)) return y < F + S.high; if (inBox(R, x, z)) return y < F + R.high; return false; };
  let cover = null; const CV = T.cover;
  // open: the share of the sky seen from a metre above the floor, cosine-weighted as light falls on a floor. A ray that meets the bright ground or walls outside counts
  // `bounce`; one that meets stone under the hill counts `bounce` of the share already found where it struck (one bounce inside). lid: the ceiling's height, 0 where none.
  function makeCover() {
    const t0 = typeof performance === 'undefined' ? Date.now() : performance.now(), n = CV.nx * CV.nz, open = new Float32Array(n).fill(1), lids = new Float32Array(n), dirs = [], cells = [], hits = [];
    for (let i = 0; i < CV.rays; i++) { const u = (i + .5) / CV.rays, a = i * 2.39996323, s = Math.sqrt(u); dirs.push([Math.cos(a) * s, Math.sqrt(1 - u), Math.sin(a) * s]); }
    const cellOf = (x, z) => { const i = Math.floor((x - CV.x0) / CV.step), j = Math.floor((z - CV.z0) / CV.step); return i < 0 || j < 0 || i >= CV.nx || j >= CV.nz ? -1 : j * CV.nx + i; };
    for (let j = 0; j < CV.nz; j++) for (let i = 0; i < CV.nx; i++) {
      const x = CV.x0 + (i + .5) * CV.step, z = CV.z0 + (j + .5) * CV.step, k = j * CV.nx + i, l = lid(x, z); lids[k] = Number.isFinite(l) ? l : 0;
      const where = space(x, z); if (!where || where === 'cap') continue; const y0 = land.ground(x, z, F + .7, .62, -Infinity) + 1;
      let lit = 0; const inner = [];
      for (const [dx, dy, dz] of dirs) { let got = 1, px = x, py = y0, pz = z; for (let t = .3; t < 40; t += t < 12 ? .3 : .8) { const qx = x + dx * t, qy = y0 + dy * t, qz = z + dz * t; if (qy > 46) break;
          if (!air(qx, qy, qz)) { const c = capSkin(qx, qz); if (c !== null && qy < c) { got = 0; inner.push(cellOf(px, pz)); } else got = CV.bounce; break; } px = qx; py = qy; pz = qz; } lit += got; }   // what meets nothing in 40 m is sky
      open[k] = lit / dirs.length; cells.push(k); hits.push(inner);
    }
    const sky = open.slice(), known = new Set(cells); for (let pass = 0; pass < CV.passes; pass++) { const was = open.slice(); cells.forEach((k, m) => { let more = 0; for (const h of hits[m]) more += known.has(h) ? was[h] : was[k]; open[k] = Math.min(1, sky[k] + CV.stone * more / dirs.length); }); }   // the light passed on from the stone it struck (a cell whose middle lies in the stone counts as the one it was seen from)
    return { ...CV, open, lid: lids, ms: (typeof performance === 'undefined' ? Date.now() : performance.now()) - t0 };
  }
  const openAt = (x, y, z) => { const c = capSkin(x, z); if (c === null || y >= c) { const where = space(x, z); if (where !== 'dromos' && where !== 'forecourt') return 1; } if (!cover) cover = makeCover(); const i = Math.floor((x - CV.x0) / CV.step), j = Math.floor((z - CV.z0) / CV.step); return i < 0 || j < 0 || i >= CV.nx || j >= CV.nz ? 1 : cover.open[j * CV.nx + i]; };

  const spots = {}; for (const [id, s] of Object.entries(T.spots)) { const y = id === 'tomb-cap' || id === 'tomb-rift' ? capTop(s.x, s.z) : land.ground(s.x, s.z, F + .7, .62, -Infinity); spots[id] = { ...s, y, face: s.face * Math.PI / 180 }; }
  const walk = T.walk.map(([id, x, z]) => ({ id, x, z, y: land.ground(x, z, F + .7, .62, -Infinity) }));
  land.skin = skin; land.lid = lid;
  // keep(step): for game/real/ground.js, where carve() must leave the land as it lies in a square of that fineness (posts `step` metres apart): a coarse square's
  // slopes come from the fine posts and its long edges are split, so what the dig changed reaches further there
  const keep = step => step > 1 ? (x, z) => dug(x, z, Math.ceil(step * 1.5 + 1)) : dug;
  land.tomb = { window: W, dug, keep, cap: capTop, capSkin, copingAt, lid, lidGap, lidBound, skin, place: { ...T.place }, walk, spots, rift: { ...rf, crack: parts.find(p => p.name === 'rift').crack }, parts, space, openAt, removed, hung, moved,
    get cover() { return cover || (cover = makeCover()); }, ms: 0 };
  land.tomb.ms = now(); return land.tomb;
}
