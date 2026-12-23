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
function ellipse(x: number, z: number, cx: number, cz: number, w: number, d: number) {
  return ((x - cx) / w) ** 2 + ((z - cz) / d) ** 2
}
function peak(x: number, z: number, cx: number, cz: number, w: number, d: number) {
  return Math.max(0, 1 - Math.sqrt(ellipse(x, z, cx, cz, w, d)))
}
function rawHeight(x: number, z: number) {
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
  const strata = ridge > 0 ? fbm((u + 7 * relief) * 0.023, (v - 3 * b) * 0.015) : 0
  const mountain = ridge * (0.58 + relief * 0.42 + b * 0.106 + c * 0.019 + strata * 0.143)
  const reliefDetail = fbm(0.027 * x - 11.12, 0.036 * z + 20.33, 4)
  const inlet = 1 - smooth(10, 50, Math.abs(x - 341 + Math.sin(z / 101) * 69 + 25 * b))
  const valley = bank * (22 + 26 * a + 9 * b + 2.2 * c - 43 * inlet * smooth(500, 140, z))
  const rock = (1.1 * c + 0.29 * f + 2.88 * b + 3.54 * reliefDetail) * lake
  const base = -13 + lake * 33 + Math.max(0, island * 55) + rock + valley + mountain
  const spit = 1 - smooth(0.26, 1.12, ellipse(x + 0.9 * c * 4, z + 2 * b, -85, 214, 91, 51))
  const y = mix(Math.max(base, mix(-14, 7 + b * 2 + c * 0.7, spit)), -12, coast)
  // The trailhead occupies a gentle ridge with a clear sightline to the north.
  const flat = 1 - smooth(16, 82, Math.hypot(x, (z - 300) * 0.89))
  return mix(y, 30 + 0.2 * (z - 300) + c * 1.3 + f * 0.3 + reliefDetail * 0.43, flat)
}
export type Point = { x: number; z: number }
export const places = R.places.map(([name, x, z, story], id) => ({ name, x, z, story, id }))
// Level the small terraces that the masons built on. A smooth falloff
// follows the original ridge outside each footprint. Site coordinates,
// shore, path network and spawn point all stay in world space.
type Terrace = Point & { elevation: number; inner: number; outer: number }
const slopes = new Map<number, Terrace[]>()
const sector = (x: number, z: number) => Math.floor(x / 64) + Math.floor(z / 64) * 128
for (const { x, z, id } of places) {
  if (id === 0) continue
  const inner = id === 1 ? 4.95 : id === 3 ? 11.5 : 8.3
  const outer = id === 1 ? 16 : id === 3 ? 27 : 31
  const terrace = { x, z, elevation: rawHeight(x, z), inner, outer }
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const tile = sector(x + a * 64, z + b * 64)
      slopes.set(tile, [...(slopes.get(tile) ?? []), terrace])
    }
}
export function ground(x: number, z: number) {
  const y = rawHeight(x, z)
  const area = slopes.get(sector(x, z))
  if (area)
    for (const p of area) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2
      if (d >= p.outer ** 2) continue
      const cut = noise(x * 0.17, z * 0.17) + 0.4 * noise(z * 0.29, x * 0.31)
      return mix(p.elevation + 0.09 * cut, y, smooth(p.inner, p.outer, Math.sqrt(d) + 0.35 * cut))
    }
  return y
}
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

// Contact points use the same two triangles as the highest-detail terrain
// tile. Sampling the continuous noise alone leaves paws hovering on ridges.
export function surfaceHeight(x: number, z: number, sample = ground) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = x - a,
    v = z - b
  const h10 = sample(a + 1, b),
    h01 = sample(a, b + 1)
  return u + v <= 1
    ? sample(a, b) * (1 - u - v) + h10 * u + h01 * v
    : sample(a + 1, b + 1) * (u + v - 1) + h10 * (1 - v) + h01 * (1 - u)
}
// Cache integer height samples around the viewer. The full coordinates
// disambiguate a wrap or teleport, even on the negative half of the map.
export function groundSampler() {
  const keys = new Float64Array(128 * 128).fill(NaN)
  const samples = new Float64Array(keys.length)
  function lookup(x: number, z: number) {
    const i = (x & 127) + ((z & 127) << 7)
    const key = x + z * 65536
    if (keys[i] !== key) {
      samples[i] = ground(x, z)
      keys[i] = key
    }
    return samples[i]
  }
  return (x: number, z: number) => surfaceHeight(x, z, lookup)
}
