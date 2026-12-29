// What stands in the way at the three places where something happened: the Broken Wall, the hall of the Thunderer and the Giant's Watch (nothing there). Data only, for the rules, the camera and every tool alike;
// how it looks is game/real/wall.js, hall.js and watch.js. Made from their shapes by scratch/relics/solids.mjs: after a change to those run it again and put the numbers here.
// [x, z, radius, height of its top], round posts in a row along the standing walls (the fallen blocks can be stepped over).
import { Math } from './exact.js';
const WALL = [[170.228, 36.666, 1.14, 35.562], [171.099, 36.596, 1.14, 35.562], [171.969, 36.525, 1.14, 35.562], [172.84, 36.455, 1.14, 34.915], [173.711, 36.385, 1.14, 34.915], [174.581, 36.314, 1.14, 34.915], [175.452, 36.244, 1.14, 34.268],
  [181.336, 35.977, 1.14, 36.176], [182.151, 35.789, 1.14, 35.588], [182.966, 35.601, 1.14, 35.588], [183.78, 35.413, 1.14, 35.588], [184.595, 35.226, 1.14, 35.588], [185.41, 35.038, 1.14, 35.588], [186.225, 34.85, 1.14, 34.941], [187.04, 34.662, 1.14, 34.941], [187.855, 34.474, 1.14, 34.941], [188.67, 34.287, 1.14, 34.941], [189.484, 34.099, 1.14, 34.941], [190.299, 33.911, 1.14, 34.294], [191.114, 33.723, 1.14, 34.294],
  [197.157, 27.681, 1.14, 34.209], [197.718, 27.024, 1.14, 34.856], [198.278, 26.366, 1.14, 34.856], [198.839, 25.708, 1.14, 34.856], [199.4, 25.05, 1.14, 35.503], [199.961, 24.392, 1.14, 35.503], [200.522, 23.734, 1.14, 35.503], [201.082, 23.076, 1.14, 35.503], [201.643, 22.419, 1.14, 34.856], [168, 36.84, 2.18, 35.596]];
const HALL = [[71.61, -204.168, .93, 114.991], [72.315, -204.311, .93, 114.991], [73.021, -204.454, .93, 114.991]];
export const RELICS = [...WALL, ...HALL];
// Whoever leaps up there stands on it: the top of each row is a floor (a roof: the camera and the foes' ways pass it by).
const ROWS = [WALL.slice(0, 7), WALL.slice(7, 20), WALL.slice(20, 29), WALL.slice(29), HALL];
export const layRelics = land => {
  for (const [x, z, r, top] of RELICS) land.addSolid({ x, z, r, top, wall: true });
  for (const row of ROWS) { const x = row.reduce((s, p) => s + p[0], 0) / row.length, z = row.reduce((s, p) => s + p[1], 0) / row.length;
    land.addFloor({ roof: true, x, y: 0, z, turn: 0, far: Math.max(...row.map(p => Math.hypot(p[0] - x, p[1] - z) + p[2])), at: (u, v) => { let best = null; for (const [px, pz, r, top] of row) if ((x + u - px) ** 2 + (z + v - pz) ** 2 <= r * r && (best === null || top > best)) best = top; return best; } }); }
  return land;
};
