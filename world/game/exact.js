// Math whose every bit is the same in every browser and in node. The language leaves the last bits of sin, cos, atan2, powers and their like to each engine (node 24 and Chrome 159 already differ), and one bit is enough to
// part two plays after a while: then a visit saved by a friend (visit.js) does not play again as he played it. Only + - * / and sqrt are used here, which are exact everywhere.
// The rules and everything their land is built from take it with one line: import { Math } from './exact.js'; it stands in for the usual Math in that file. The series are those of fdlibm; its notice stays here:
// fdlibm: Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved. Developed at SunPro, a Sun Microsystems, Inc. business. Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice is preserved.
const own = globalThis.Math, { abs, sqrt, round, floor } = own;
const A = 1.57079632673412561417, B = 6.07710050630396597660e-11, C = 2.02226624871116645580e-21, D = 8.47842766036889956997e-32, PER = .636619772367581382433;   // a quarter turn in four parts, and quarters in a radian
const ks = (x, y) => { const z = x * x, v = z * x, r = 8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))); return x - ((z * (.5 * y - v * r) - y) + v * 1.66666666666666324348e-1); };
const kc = (x, y) => { const z = x * x, r = z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11))))), h = .5 * z, w = 1 - h; return w + (((1 - w) - h) + (z * r - x * y)); };
// k quarter turns taken off x: a is what is left, b the little that did not fit into it. Good far beyond any angle of the game.
let a = 0, b = 0; function turn(x) { const k = round(x * PER), r = x - k * A, w = k * B, s = r - w, t = (r - s) - w, v = k * C; a = s + (t - v); b = ((s - a) + (t - v)) - k * D; return k & 3; }
function sin(x) { if (abs(x) < .785398) return ks(x, 0); if (!(abs(x) < 1e9)) return own.sin(x); const k = turn(x); return k === 0 ? ks(a, b) : k === 1 ? kc(a, b) : k === 2 ? -ks(a, b) : -kc(a, b); }
function cos(x) { if (abs(x) < .785398) return kc(x, 0); if (!(abs(x) < 1e9)) return own.cos(x); const k = turn(x); return k === 0 ? kc(a, b) : k === 1 ? -ks(a, b) : k === 2 ? -kc(a, b) : ks(a, b); }
const HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800], LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
function atan(v) {
  let x = abs(v), i = -1; if (x > 1e18) return v > 0 ? HI[3] : v < 0 ? -HI[3] : v; if (x >= 2.4375) { x = -1 / x; i = 3; } else if (x >= 1.1875) { x = (x - 1.5) / (1 + 1.5 * x); i = 2; } else if (x >= .6875) { x = (x - 1) / (x + 1); i = 1; } else if (x >= .4375) { x = (2 * x - 1) / (2 + x); i = 0; }
  const z = x * x, w = z * z, s = z * (3.33333333333329318027e-1 + w * (1.42857142725034663711e-1 + w * (9.09088713343650656196e-2 + w * (6.66107313738753120669e-2 + w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2))))) + w * (-1.99999999998764832476e-1 + w * (-1.11111104054623557880e-1 + w * (-7.69187620504482999495e-2 + w * (-5.83357013379057348645e-2 + w * -3.65315727442169155270e-2))));
  const r = i < 0 ? x - x * s : HI[i] - ((x * s - LO[i]) - x); return v < 0 ? -r : i < 0 && x === 0 ? v : r;
}
function atan2(y, x) {
  if (x !== x || y !== y) return NaN; if (y === 0) return x > 0 || x === 0 && 1 / x > 0 ? y : 1 / y > 0 ? own.PI : -own.PI; if (x === 0) return y > 0 ? HI[3] : -HI[3]; if (abs(x) === Infinity || abs(y) === Infinity) return own.atan2(y, x);
  const z = atan(abs(y / x)); return x > 0 ? y > 0 ? z : -z : y > 0 ? own.PI - (z - 1.2246467991473531772e-16) : (z - 1.2246467991473531772e-16) - own.PI;
}
function exp(x) { if (!(abs(x) < 700)) return own.exp(x); const k = round(x * 1.44269504088896338700), hi = x - k * 6.93147180369123816490e-1, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r, c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.65339022054652515390e-6 + t * 4.13813679705723846039e-8)))); let y = 1 - ((lo - (r * c) / (2 - c)) - hi); for (let i = 0; i < k; i++) y *= 2; for (let i = 0; i > k; i--) y /= 2; return y; }
function log(x) {
  if (!(x > 0) || x === Infinity) return own.log(x); let k = 0; while (x >= 1.4142135623730951) { x /= 2; k++; } while (x < .7071067811865476) { x *= 2; k--; }
  const f = x - 1, s = f / (2 + f), z = s * s, w = z * z, q = .5 * f * f, r = z * (6.666666666666735130e-1 + w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1))) + w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1));
  return k * 6.93147180369123816490e-1 - ((q - (s * (q + r) + k * 1.90821492927058770002e-10)) - f);
}
// A whole-numbered power is a row of multiplications. The sign ** cannot be stood in for: the rules write Math.pow, and ** only for squares, which are exact everywhere.
function pow(x, y) { if (y === floor(y) && abs(y) <= 64) { let r = 1; for (let i = abs(y); i > 0; i--) r *= x; return y < 0 ? 1 / r : r; } return x > 0 ? exp(y * log(x)) : x === 0 && y > 0 ? 0 : own.pow(x, y); }
function hypot(x = 0, y = 0, z = 0, ...more) { let s = x * x + y * y + z * z; for (const v of more) s += v * v; return sqrt(s); }
const acos = x => 2 * atan2(sqrt(1 - x), sqrt(1 + x)), asin = x => atan2(x, sqrt(1 - x * x)), tan = x => sin(x) / cos(x);
export const Math = Object.freeze({ ...Object.fromEntries(Object.getOwnPropertyNames(own).map(k => [k, own[k]])), sin, cos, tan, atan, atan2, asin, acos, exp, log, pow, hypot });
