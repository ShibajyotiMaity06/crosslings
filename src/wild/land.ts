import { range as R } from '../../shared/config'
import { seedRandom } from '../../shared/genes'
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(a: number, b: number, x: number) {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const rnd = seedRandom(7281)
const heights = Float32Array.from({ length: 65536 }, () => rnd() * 2 - 1)
function val(x: number, y: number) {
  return heights[(x & 255) | ((y & 255) << 8)]
}
export function noise(x: number, y: number) {
  const u = Math.floor(x),
    v = Math.floor(y),
    a = x - u,
    b = y - v,
    f = a * a * (3 - 2 * a)
  return mix(
    mix(val(u, v), val(u + 1, v), f),
    mix(val(u, v + 1), val(u + 1, v + 1), f),
    b * b * (3 - 2 * b),
  )
}
export const distance = (x: number, z: number, u: number, v: number) => Math.hypot(x - u, z - v)
function ellipse(x: number, z: number, cx: number, cz: number, w: number, d: number) {
  return ((x - cx) / w) ** 2 + ((z - cz) / d) ** 2
}
function peak(x: number, z: number, cx: number, cz: number, w: number, d: number) {
  return Math.max(0, 1 - Math.sqrt(ellipse(x, z, cx, cz, w, d)))
}
export function ground(x: number, z: number) {
  const a = noise(x * 0.006 + 3, z * 0.006 + 4),
    b = noise(x * 0.018 + 1, z * 0.018 - 9),
    c = noise(x * 0.053, z * 0.053),
    f = noise(z * 0.111, x * 0.111)
  const u = x + 27 * a + 10 * b,
    v = z + 20 * b + 5 * c
  const lake = smooth(0.49, 1.38, ellipse(u, v, -18, 57, 315, 220))
  const bank = smooth(1.27, 2.4, ellipse(u, v, 0, 45, 355, 300))
  const island = peak(u, v, 71, 53, 117, 103)
  const coast = smooth(843, R.shore, Math.hypot(u, v))
  const ridge = Math.max(
    peak(u, v, -370, -475, 430, 540) * 310,
    peak(u, v, 148, -592, 431, 610) * 402,
    peak(u, v, 522, -391, 355, 402) * 215,
    peak(u, v, -674, 118, 294, 410) * 178,
    peak(u, v, 558, 580, 400, 410) * 150,
    peak(u, v, -228, 560, 295, 334) * 106,
  )
  const relief = 1 - Math.abs(noise(x * 0.008 + a * 0.42, z * 0.009 + b * 0.12))
  const mountain = ridge * (0.62 + relief * 0.41 + b * 0.128 + c * 0.061 + f * 0.021)
  const inlet = 1 - smooth(10, 50, Math.abs(x - 341 + Math.sin(z / 101) * 69 + 25 * b))
  const valley = bank * (22 + 26 * a + 9 * b + 2.2 * c - 43 * inlet * smooth(500, 140, z))
  const rock = (1.8 * c + 0.52 * f + 3.1 * b) * lake
  const base = -13 + lake * 33 + Math.max(0, island * 55) + rock + valley + mountain
  const spit = 1 - smooth(0.26, 1.12, ellipse(x + 0.9 * c * 4, z + 2 * b, -85, 214, 91, 51))
  const y = mix(Math.max(base, mix(-14, 7 + b * 2 + c * 0.7, spit)), -12, coast)
  // The trailhead occupies a gentle ridge with a clear sightline to the north.
  const flat = 1 - smooth(16, 82, Math.hypot(x, (z - 300) * 0.89))
  return mix(y, 30 + 0.2 * (z - 300) + c * 1.3 + f * 0.3, flat)
}
export type Point = { x: number; z: number }
export const places = R.places.map(([name, x, z, story], id) => ({ name, x, z, story, id }))
export const paths = R.roads.map(([i, j]) => {
  const { x, z } = places[i],
    dx = places[j].x - x,
    dz = places[j].z - z
  return { x, z, dx, dz, sq: dx * dx + dz * dz }
})
export function path(x: number, z: number) {
  let s = 1e8
  for (const p of paths) {
    const t = clamp(((x - p.x) * p.dx + (z - p.z) * p.dz) / p.sq)
    s = Math.min(s, (x - p.x - p.dx * t) ** 2 + (z - p.z - p.dz * t) ** 2)
  }
  return Math.sqrt(s)
}
export function slope(x: number, z: number) {
  return Math.hypot(ground(x + 1, z) - ground(x - 1, z), ground(x, z + 1) - ground(x, z - 1)) / 2
}
