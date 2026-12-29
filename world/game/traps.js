// The moving floors belong to one journey. Never change the land shared by two worlds.
import { Math } from './exact.js';
import { TOMB as T } from './tomb.js';

export const TRAPS = {
  head: 1.85, slope: .9,
  stones: { dust: 6, crack: 18, contact: 54, rest: 78, high: 2, harm: 30, push: 3, shake: .26, crush: 60 },   // crush: the harm to a foe who stands there
  slab: { delay: 9, sink: .02, swing: 21, angle: 1.45, harm: 20, shake: .14 },
};
const OUT = ['dead', 'asleep', 'rise', 'lie', 'gripped'];   // a foe in one of these is not struck by the stones
const inside = (p, x, z) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1;
const stones = spent => ({ state: spent ? 'lying' : 'waiting', t: 0 });
const slab = tipped => ({ state: tipped ? 'tipped' : 'flat', t: tipped ? TRAPS.slab.swing : 0, angle: tipped ? TRAPS.slab.angle : 0, sink: 0, armed: null });

// wound: the hero is hit (rules.js). wake: the king hears it. crush(foe, harm): the stones came down on a foe; rules.js says what it does to him.
export function createTraps(w, land, say, wound, wake, crush = () => {}) {
  const { hero: h, own } = w, S = TRAPS.stones, A = TRAPS.slab, P = T.slab, B = T.stones;
  const state = w.tomb = { stones: stones(own.sprung.includes('stones')), slab: slab(false), shield: null, bar: false };
  const threshold = { ...T.passage, ...T.threshold }, click = { x: (threshold.x0 + threshold.x1) / 2, y: T.F, z: T.centre.z };
  const door = { x: T.passage.x0, y: T.F + T.passage.high, z: T.centre.z }, pivot = { x: (P.x0 + P.x1) / 2, y: T.F, z: P.pivot };
  function set({ stones: s, slab: a }) {
    if (s === 'waiting' || s === 'sprung') {
      state.stones = stones(s === 'sprung');
      own.sprung = own.sprung.filter(id => id !== 'stones');
      if (s === 'sprung') own.sprung.push('stones');
    }
    if (a === 'flat' || a === 'tipped') state.slab = slab(a === 'tipped');
  }
  // Does somebody stand where the stones come down?
  function under(o) { const [lo, hi] = o.x < T.passage.x0 ? B.chamber : B.passage; return o.x >= B.x0 && o.x <= B.x1 && o.z >= lo && o.z <= hi && o.y <= T.F + S.high; }
  function ground(x, z, y) {
    if (inside(P, x, z) && y < land.lid(x, z)) return state.slab.state === 'tipped' ? T.pit.floor : T.F - state.slab.sink;
    return land.ground(x, z, y);
  }
  function step() {
    const s = state.stones, a = state.slab, feet = !h.air && h.hp > 0 && Math.abs(h.y - T.F) < .05;
    if (s.state === 'waiting') {
      if (feet && inside(threshold, h.x, h.z)) { s.state = 'clicked'; say('tomb-click', click); }
    } else if (s.state !== 'lying') {
      s.t++;
      if (s.t === S.dust) say('tomb-dust', door);
      if (s.t === S.crack) { s.state = 'falling'; say('tomb-crack', door); }
      if (s.t === S.contact) {
        const hit = h.hp > 0 && under(h);
        own.sprung.push('stones'); say('tomb-crash', { ...door, y: T.F, hit });
        if (hit) { h.safe = 0; wound(S.harm, door, S.push, { by: 'stones' }); }
        for (const f of [...w.foes]) if (!OUT.includes(f.mode) && under(f)) crush(f, S.crush);   // the king, if he was led under his own stones
        wake();
      }
      if (s.t >= S.rest) s.state = 'lying';
    }
    if (a.state === 'tipped') {
      if (a.t < A.swing) a.angle = A.angle * ++a.t / A.swing;
      if (h.y < T.F - .1 && inside(P, h.x, h.z)) {
        // The slab leans north. Its south face reaches .08 m past the pivot
        // at the bottom, its north edge .36 m past it at the top.
        const side = h.z < P.pivot ? -1 : 1;
        const stop = P.pivot + (side < 0 ? -.08 : .36) + side * .38;
        if (side * (h.z - stop) < 0) {
          // A jump peaks just shy of the lip. Step up the last .35 m as
          // at the pit walls, keeping the run across the top.
          if (h.vy > 0 && h.y > T.F - .35 && side * h.vz < 0) h.y = Math.min(T.F, h.y + .15);
          if (h.y < T.F - .1) {
            h.z = stop;
            if (!h.air && side * h.vz < 0) { h.vz = 0; h.speed = Math.abs(h.vx); }
          }
        }
      }
      return;
    }
    if (feet && inside(P, h.x, h.z)) {
      if (a.state === 'flat') { a.state = 'sinking'; say('hollow', pivot); say('slab-grind', pivot); }
      a.t++; a.sink += (A.sink - a.sink) / A.delay;
      if (h.z < P.pivot && a.armed === null) a.armed = A.delay;
    } else if (a.armed === null) {
      if (a.state !== 'flat') state.slab = slab(false);
      return;
    }
    if (a.armed !== null && a.armed-- === 0) {
      state.slab = { ...slab(false), state: 'tipped' }; say('slab-tip', pivot);
      // His footing goes with the slab. Without this he runs onto the bench before the frame can catch him.
      if (feet && inside(P, h.x, h.z)) { h.vx = h.vz = h.vy = 0; h.top = h.y; h.air = true; }
    }
  }
  function landed() {
    if (state.slab.state !== 'tipped' || state.slab.fell || !inside(P, h.x, h.z) || h.y !== T.pit.floor) return;
    state.slab.fell = true;
    say('slab-fall', { x: h.x, y: h.y, z: h.z }); h.safe = 0; wound(A.harm, h, 0, { by: 'pit' });
  }
  return { set, ground, step, landed };
}
