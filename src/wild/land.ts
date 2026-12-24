import { seedRandom } from '../../shared/coat'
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
// A rotated, lacunary fBm field. Rotating the domain on every octave
// keeps the original sample lattice from printing through the slopes.
export function fbm(x: number, z: number, octaves = 5) {
  let f = 0,
    amp = 0.54
  for (let i = 0; i < octaves; i++) {
    f += noise(x, z) * amp
    const u = 1.646 * x - 1.213 * z + 32.96
    z = 1.213 * x + 1.646 * z - 17.1
    x = u
    amp *= 0.49
  }
  return f
}
export const distance = (x: number, z: number, u: number, v: number) => Math.hypot(x - u, z - v)
