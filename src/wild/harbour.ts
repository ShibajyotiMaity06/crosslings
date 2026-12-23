import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { vec, tau } from './artisan'
import { build, harbourMaterial, Timber } from './joinery'
import { unwrap, type Chart } from './lightcharts'
import { plume } from './plume'
import type { World } from './world'
import type { Region } from './palette'

type Lot = [number, number, number, number, number, number]
const inlet: Lot[] = [
  [-39, 17, 9.6, 10, -0.36, 2],
  [-49, 29, 9, 8, -0.26, 1],
  [-57, 42, 8, 11, -1.03, 2],
  [-51, 57, 9, 8, -1.62, 1],
  [-49, 72, 8, 11, -1.28, 3],
  [-41, 85, 11, 9, -0.52, 1],
]
const quay: Lot[] = [
  [19, 150, 8, 8, 0.33, 1],
  [32, 149, 9, 10, -0.04, 2],
  [51, 149, 10, 10, 0.22, 1],
]
const east: Lot[] = [
  [98, 144, 9, 8, 0.24, 2],
  [111, 137, 9, 10, 0.57, 1],
  [124, 131, 10, 8, 0.69, 2],
  [137, 122, 8, 8, 0.92, 1],
]
// The house footprints all sit below the lake surface. Leave the centre
// of the strait free between Stag Point and the old keep.
export const docks = [inlet, quay, east] as const
const palette: Record<Region, [number[], number[], number, number]> = {
  Range: [[5, 5, 4, 5], [0, 2, 0, 8], 0xfbf2e1, 0.57],
  Snow: [[5, 5, 5, 5], [0, 3, 0, 2], 0xd3edff, 0.81],
  Sky: [[10, 5, 10], [8, 14, 9], 0xfff2d8, 0.69],
  Volcano: [[5, 4, 13], [3, 0, 14], 0xd3b6af, 0.51],
  Ocean: [[4, 4, 10], [8, 9, 9, 14], 0xfffff7, 0.33],
  Swamp: [[13, 5], [2, 2, 0, 15], 0xc6c7ac, 0.48],
  Mushroom: [[4, 5, 4], [15, 2, 9], 0xf6d2ee, 0.83],
  Desert: [[13, 10], [8, 14, 8], 0xffcd92, 0.12],
  Jungle: [[10, 13, 4], [2, 9, 2], 0xd5edc2, 0.51],
}
const timber = 0xdab38e
const paint = 0xece7e1
const trim = 0xf6b961
function workshop(w: World, work: Timber, fine: Timber, lot: Lot, index: number) {
  const [x, z, width, length, angle, storeys] = lot
  const c = Math.cos(angle),
    s = Math.sin(angle),
    R = w.biome
  const rng = seedRandom(index * 363 + 3902)
  const [roof, windows, limestone, pitch] = palette[R]
  const point = (u: number, y: number, v: number) => vec(x + u * c + v * s, y, z - u * s + v * c)
  const wet = R === 'Jungle' || R === 'Swamp'
  const base = wet ? 4.5 : 3.46
  const half = width / 2,
    depth = length / 2
  const cap = roof[index % roof.length]
  const fH = R === 'Desert' ? 4.22 : 3.72
  const eaves = base + storeys * fH
  const rise = (pitch + rng() * 0.087) * width
  const over = wet ? 1.51 : 0.86
  const shade = [0xfff4e7, 0xe1f4ff, 0xf6d9c1, 0xdcdfff, 0xd1eadf][index % 5]
  // Cross bracing inside the tide line, with open water beneath the floors.
  for (const side of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const u = side * (half - 0.37),
        v = k * (depth - 0.44)
      const support = point(u, 0, v)
      w.barriers.post(support.x, support.z, 0.38)
      work.beam(point(u, -1.29, v), point(u, base, v), 0.366, timber, 6, 0.86, 5)
      fine.beam(point(u, 0.16, v), point(u, 0.37, v), 0.404, 0x809694, 13, 1, 6)
      if (k !== 0) {
        work.beam(point(u, 0.62, v), point(u, base - 0.14, v * 0.51), 0.165, timber)
        fine.beam(point(u, 1.18, v), point(u * 0.61, base, v), 0.166, paint)
      }
    }
  }
  work.box(point(0, base - 0.224, 0.57), width + 1.15, 0.46, length + 2.27, 12, paint, angle)
  for (let level = 0; level < storeys; level++) {
    const y = base + level * fH,
      next = y + fH
    const offset = level === 0 ? 0 : 0.162
    const a = half + offset,
      b = depth + offset
    const walls = [
      [vec(-a, 0, b), vec(a, 0, b)],
      [vec(a, 0, b), vec(a, 0, -b)],
      [vec(a, 0, -b), vec(-a, 0, -b)],
      [vec(-a, 0, -b), vec(-a, 0, b)],
    ]
    for (const [face, [l, r]] of walls.entries()) {
      const num = face % 2 ? Math.max(2, Math.round(length / 3.28)) : 3
      const wall = (t: number, yy: number) => {
        const v = l.clone().lerp(r, t / num)
        return point(v.x, yy, v.z)
      }
      for (let k = 0; k < num; k++) {
        const door = level === 0 && face === 0 && k === 1
        const frame = door ? 1 : windows[Math.floor(rng() * windows.length)]
        const dye = !door && face % 2 && index % 3 !== 0 ? shade : limestone
        work.face(wall(k, y), wall(k + 1, y), wall(k + 1, next), wall(k, next), frame, dye, 0.64)
        if (frame !== 3) {
          const right = wall(k + 1, y)
            .sub(wall(k, y))
            .normalize()
          const out = right.clone().cross(vec(0, 1, 0))
          const at = (u: number, h: number, d: number) => wall(k + u, y + fH * h).addScaledVector(out, d)
          const trimY =
            frame === 1 ? 0.048 : frame === 14 ? 0.141 : frame === 8 ? 0.191 : frame === 0 ? 0.261 : 0.25
          const w0 =
            frame === 1 ? 0.286 : frame === 14 ? 0.3 : frame === 8 ? 0.382 : frame === 9 ? 0.214 : 0.204
          const upper =
            frame === 1
              ? 0.871
              : frame === 14
                ? 0.906
                : frame === 8
                  ? 0.888
                  : frame === 0
                    ? 0.812
                    : 0.776
          for (const s of [-1, 1]) {
            const u = 0.5 + s * w0
            fine.beam(at(u, trimY, 0.038), at(u, upper, 0.038), 0.062, timber)
            if (frame === 2 || frame === 9) {
              const a = s * 0.113 + u
              fine.beam(at(a, 0.293, 0.19), at(a, 0.791, 0.19), 0.109, 0x549282)
              for (const f of [0.39, 0.678]) fine.beam(at(u, f, 0.053), at(a, f, 0.251), 0.039, trim, 13)
            }
          }
          if (frame !== 14) {
            fine.beam(at(0.41 - w0, trimY, 0.125), at(0.59 + w0, trimY, 0.125), 0.146, paint)
            fine.beam(at(0.447 - w0, upper, 0.074), at(0.553 + w0, upper, 0.074), 0.116, timber)
          }
        }
        if (!k) continue
        fine.beam(wall(k, y), wall(k, next), 0.124, timber)
      }
      work.beam(wall(0, y), wall(0, next), 0.201, timber)
      work.beam(wall(0, next - 0.094), wall(num, next - 0.094), 0.19, paint)
    }
    if (level === 0 || index % 2 === 0) {
      const d = depth + 1.51
      if (level) work.box(point(0, y - 0.105, d - 0.74), width + 0.39, 0.21, 1.54, 12, timber, angle)
      for (const side of [-1, 1]) {
        const stop = level ? 0 : 1.52 * side
        work.beam(point(side * half, y + 1.03, d), point(stop, y + 1.03, d), 0.09, timber)
        for (let j = 0; j < 7; j++) {
          const u = side * half * (1 - j / 6) + (stop * j) / 6
          fine.beam(point(u, y, d), point(u, y + 1.09, d), j === 0 || j === 6 ? 0.105 : 0.061, paint)
        }
        if (level)
          work.beam(point(half * side, y - 1.22, depth), point(half * side, y, d), 0.152, timber)
      }
    }
  }
  const high = eaves + rise
  const radial = R === 'Mushroom' || R === 'Jungle' || R === 'Sky'
  if (R === 'Desert' || radial) {
    work.box(point(0, eaves, 0), width + 0.91, 0.55, length + 0.93, 7, limestone, angle)
    if (R === 'Desert') {
      for (const side of [-1, 1]) {
        work.box(point(side * half, eaves + 0.49, 0), 0.28, 0.9, length + 0.32, 7, limestone, angle)
        work.box(point(0, eaves + 0.49, side * depth), width, 0.9, 0.28, 7, limestone, angle)
        for (const s of [-1, 1])
          work.box(point(side * half, eaves + 0.91, s * depth), 0.71, 1.63, 0.71, 7, limestone, angle)
      }
      const r = Math.min(depth, half) * 0.86
      if (index % 3 !== 1)
        work.profile(
          point(0, eaves, 0),
          [
            [r, 0, 0, 0],
            [r, 0.7, 13, paint],
            [r * 1.09, 1.6, 10, paint],
            [r * 0.91, 2.71, 10, paint],
            [r * 0.41, 3.81, 10, paint],
            [0.27, 4.5, 13, trim],
            [0.012, 5.98, 13, trim],
          ],
          14,
          angle,
        )
    } else {
      const peak = R === 'Mushroom' ? 1.27 : 1
      const r = Math.max(depth, half) * 1.27
      work.profile(
        point(0, eaves, 0),
        [
          [0.17, -0.18, 0, 0],
          [r, 0.13, 12, timber],
          [r * 1.04, 0.51, 13, trim],
          [r * 0.89, 0.69, cap, shade],
          [r * 0.52, rise * 0.39 * peak, cap, shade],
          [0.64, rise * 0.94, cap, shade],
          [0.36, rise * 1.07, 13, trim],
          [0.02, rise * 1.34, 13, trim],
        ],
        R === 'Mushroom' ? 14 : 8,
        angle + 0.18,
      )
      if (R === 'Sky')
        work.profile(
          point(0, eaves + rise * 0.46, 0),
          [
            [r * 0.24, 0, 0, 0],
            [r * 0.73, 0.19, 13, trim],
            [r * 0.21, rise * 0.47, cap, paint],
          ],
          8,
          angle + 0.18,
        )
    }
  } else {
    for (const side of [-1, 1]) {
      const d = side * depth
      work.triangle(
        point(-side * half, eaves, d),
        point(side * half, eaves, d),
        point(0, high, d),
        index % 3 === 0 ? 15 : 3,
        limestone,
      )
      const o = depth + over,
        t = side * (half + over)
      const roofPoint = (f: number, z: number) =>
        point(t * (1 - f), eaves - 0.31 + f * (rise + 0.31) - 0.082 * rise * Math.sin(Math.PI * f), z)
      const snow = R === 'Snow'
      for (let j = 0; j < 2; j++) {
        const za = side * (j === 0 ? o : 0),
          zb = side * (j === 0 ? 0 : -o)
        work.face(roofPoint(0, za), roofPoint(0, zb), roofPoint(1, zb), roofPoint(1, za), cap, shade)
        if (snow) {
          // A soft cornice rolls off the steep slate, leaving the dark
          // lower courses and rain gutters exposed at the eaves.
          const top = (f: number, d: number) => roofPoint(f, d).add(vec(0, 0.14, 0))
          work.face(top(0.12, za), top(0.09, zb), top(1, zb), top(1, za), 11, 0xcceaff)
        }
      }
      for (const dir of [-1, 1]) {
        work.beam(roofPoint(0, dir * o), roofPoint(1, dir * o), 0.169, timber)
        fine.beam(
          point(t * 0.88, eaves - 0.56, dir * (depth - 0.48)),
          roofPoint(0.14, dir * o),
          0.119,
          paint,
        )
      }
      work.beam(roofPoint(0, o), roofPoint(0, -o), 0.163, timber)
    }
    work.beam(
      point(0, high, -depth - over - 0.31),
      point(0, high, depth + over + 0.31),
      0.17,
      paint,
      13,
      1,
      6,
    )
    const where = point(half * 0.48, high + 0.73, -depth * 0.56)
    work.box(where.clone().add(vec(0, -2.36, 0)), 1.07, 4.84, 1.12, 7, paint, angle)
    work.box(where, 1.37, 0.42, 1.41, 7, timber, angle)
    if (index % 4 === 1) plume(w, where, 'flue', 12, 3.31)
  }
  // The facing wall carries the timber brackets for a drying rack. Nets,
  // crates and coopered casks sit on the planked landing below.
  const cask = (u: number, z: number, s: number) => {
    const r = 0.383 * s
    fine.profile(
      point(u, base, z),
      [
        [r, 0, 0, 0],
        [r * 1.16, 0.048 * s, 6, timber],
        [r * 1.24, 0.15 * s, 13, timber],
        [r * 1.28, 0.483 * s, 12, paint],
        [r * 1.25, 0.79 * s, 12, paint],
        [r * 1.17, 0.87 * s, 13, timber],
        [r, 0.93 * s, 6, timber],
        [0.001, 0.941 * s, 12, timber],
      ],
      9,
    )
  }
  if (index % 3 !== 0) {
    cask(half - 0.724, depth + 0.779, 1.27)
    cask(half - 1.72, depth + 0.856, 0.884)
  }
  fine.box(point(-half + 1.02, base + 0.408, depth + 0.813), 1.24, 0.816, 0.837, 12, paint, angle)
  fine.beam(
    point(-half + 0.398, base + 0.04, depth + 1.245),
    point(-half + 1.64, base + 0.768, depth + 1.245),
    0.108,
    timber,
  )
  if (!radial && R !== 'Desert') {
    for (const side of [-1, 1]) {
      for (let j = 0; j <= 8; j++) {
        const k = j / 4 - 1
        fine.beam(
          point(half * side, eaves - 0.279, k * depth),
          point((half + over) * side, eaves - 0.291, k * depth),
          0.109,
          timber,
        )
      }
      fine.beam(point(half * side, eaves - 0.076, depth), point(0, high, depth + 0.041), 0.154, timber)
    }
  }
  // Bronze oil lamp above each doorway.
  const lamp = point(0, base + 3.26, depth + 0.28)
  fine.beam(lamp.clone().add(vec(0, 0.55, 0)), lamp.clone().add(vec(0, 0.55, -0.57)), 0.06, paint, 13)
  fine.profile(
    lamp,
    [
      [0.027, -0.21, 0, 0],
      [0.229, -0.12, 13, trim],
      [0.21, 0.28, 0, paint],
      [0.038, 0.54, 13, trim],
    ],
    6,
  )
  w.maps.lamps.push({ position: lamp, size: 1.26 })
}

function walkway(work: Timber, fine: Timber, points: number[][], base: number) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [endX, endZ] = points[i]
    const dx = endX - x,
      dz = endZ - z,
      d = Math.hypot(dx, dz)
    const nx = dz / d,
      nz = -dx / d
    const at = (f: number, a: number, y: number) => vec(x + f * dx + nx * a, y, z + f * dz + nz * a)
    const n = Math.ceil(d / 4)
    for (let j = 0; j < n; j++) {
      const a = j / n,
        b = (j + 1) / n
      work.face(
        at(a, -1.59, base - 0.045),
        at(b, -1.59, base - 0.045),
        at(b, 1.59, base - 0.045),
        at(a, 1.59, base - 0.045),
        12,
        paint,
      )
      for (const side of [-1.5, 1.5]) {
        const post = at(a, side, base + 0.78)
        work.beam(at(a, side, -1), post, 0.183, timber, 6, 0.84)
        fine.beam(post.clone().add(vec(0, -0.2, 0)), post, 0.19, trim, 13, 1, 6)
        if (j === 0 || j === n - 1) continue
        const m = at((a + b) / 2, side, base + 0.38),
          q = at(b, side, base + 0.78)
        fine.beam(post, m, 0.032, timber)
        fine.beam(m, q, 0.032, timber)
      }
    }
    for (const side of [-1.47, 1.47]) {
      work.beam(at(0, side, base - 0.18), at(1, side, base - 0.18), 0.28, timber)
    }
  }
}

function saltMill(w: World, work: Timber, fine: Timber, m: T.Material) {
  const at = vec(-24, 0, 5),
    heading = -0.231
  const stone = w.biome === 'Desert' ? 0xffdbaa : 0xffedde
  const roof = palette[w.biome][0][0]
  const pay = 0xdbcfc1
  w.barriers.post(at.x, at.z, 6.83)
  // Tapered masonry mill and the projecting wooden gallery.
  work.profile(
    at,
    [
      [6.83, -1.6, 7, pay],
      [6.3, 3.48, 7, pay],
      [6.54, 3.9, 13, timber],
      [6.26, 4.23, 7, pay],
      [5.8, 8.43, 7, stone],
      [5.31, 12.55, 7, stone],
      [7.25, 13.2, 6, timber],
      [7.24, 13.51, 12, paint],
      [4.98, 13.54, 6, timber],
      [4.35, 18.43, 14, stone],
      [3.99, 22.92, 3, stone],
      [4.86, 23.48, 6, timber],
      [4.63, 24.21, roof, paint],
      [3.39, 26.65, roof, paint],
      [1.15, 28.31, roof, paint],
      [0.61, 28.68, 13, trim],
      [0.081, 31.23, 13, trim],
    ],
    14,
  )
  const pos = (a: number, r: number, y: number) => vec(at.x + r * Math.sin(a), y, at.z + r * Math.cos(a))
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28
    work.beam(pos(a, 7.09, 13.29), pos(a, 7.09, 14.81), 0.096, timber)
    work.beam(pos(a, 7.09, 14.76), pos(a + tau / 28, 7.09, 14.76), 0.115, paint)
    if (i % 2 === 0) {
      fine.beam(pos(a, 5.38, 10.33), pos(a, 6.982, 13.25), 0.164, paint)
      fine.beam(pos(a, 5.96, 2.26), pos(a, 5.62, 9.56), 0.22, timber)
    }
    if (i % 4 === 0) w.maps.lamps.push({ position: pos(a, 7.09, 14.76), size: 0.71 })
  }
  const hub = pos(heading, 8.04, 20.82)
  work.beam(pos(heading, 2.4, 20.82), hub, 0.634, timber, 6, 1, 12)
  const sails = new Timber()
  sails.profile(
    vec(),
    [
      [0.93, -0.26, 0, 0],
      [0.97, 0.26, 13, trim],
    ],
    16,
  )
  const end = w.biome === 'Swamp' ? 12.86 : 15.67
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4
    const rotor = (r: number, y: number, z = 0) =>
      vec(r * Math.cos(a) - y * Math.sin(a), r * Math.sin(a) + y * Math.cos(a), z)
    sails.beam(rotor(-0.84, 0), rotor(end, 0), 0.307, timber, 6, 0.57, 6)
    sails.beam(rotor(3.11, -1.56, -0.27), rotor(end, -3.32, -0.52), 0.105, timber)
    for (let j = 0; j < 11; j++) {
      const pt = (k: number, f: number) => {
        const t = k / 11
        const billow = 0.35 * Math.sin(t * Math.PI) * Math.sin(f * Math.PI)
        return rotor(
          3.11 + t * (end - 3.11),
          -(1.56 + 1.76 * t) * f,
          -(0.27 + 0.25 * t) * f + billow + 0.104 * Math.sin(k * 2.783 + f) * f,
        )
      }
      sails.beam(pt(j, -0.11), pt(j, 1.1), 0.082, timber)
      if (j === 0 || (j === 1 && i % 2 === 0)) continue
      for (let l = 0; l < 3; l++) {
        const f = l / 3,
          g = (l + 1) / 3
        sails.face(pt(j + 1, f), pt(j, f), pt(j, g), pt(j + 1, g), 11, j === 9 ? 0xe58350 : 0xfff6ed)
      }
    }
  }
  sails.beam(vec(0, 0, -0.81), vec(0, 0, 0.83), 0.862, trim, 13, 0.53, 12)
  sails.box(vec(0, 0, 0.846), 0.71, 0.71, 0.21, 13, trim, 0.05)
  const fan = build(w, sails, m, 'Linen windmill sails')
  fan.position.copy(hub)
  fan.rotation.order = 'YXZ'
  fan.rotation.y = heading
  fan.rotation.x = -0.173
  fan.rotation.z = 0.54
  let last = 0
  w.detail.push(() => {
    const clock = w.maps.time.value
    fan.rotation.z +=
      (clock - last) * (0.096 + 0.073 * w.maps.wind.value + 0.017 * Math.sin(0.69 * clock))
    last = clock
  })
}

export function harbour(w: World, capture?: (chart: Chart) => void) {
  const baking: T.BufferGeometry[] = []
  const m = harbourMaterial(w)
  let index = 0
  for (const [sector, lots] of docks.entries()) {
    const sea = new Timber(),
      extra = new Timber()
    const h = w.biome === 'Swamp' || w.biome === 'Jungle' ? 4.5 : 3.46
    // Some outlying neighbourhoods are partially inundated. Keep the
    // skyline open over the remains of the old aqueduct.
    if (sector === 0) {
      if (w.biome === 'Swamp' || w.biome === 'Mushroom') continue
      saltMill(w, sea, extra, m)
      walkway(
        sea,
        extra,
        [
          [-8, 9],
          [-24, 7],
          [-39, 17],
          [-49, 29],
          [-54, 42],
          [-48, 57],
          [-47, 72],
          [-41, 85],
          [-31, 85],
        ],
        h,
      )
    } else if (sector === 1) {
      if (w.biome === 'Volcano' || w.biome === 'Sky') continue
      walkway(
        sea,
        extra,
        [
          [19, 126],
          [19, 150],
          [32, 149],
          [51, 149],
          [51, 133],
        ],
        h,
      )
    } else {
      if (w.biome === 'Volcano' || w.biome === 'Snow' || w.biome === 'Desert') continue
      walkway(
        sea,
        extra,
        [
          [98, 126],
          [98, 144],
          [111, 137],
          [124, 131],
          [137, 122],
          [127, 106],
        ],
        h,
      )
    }
    for (const lot of lots) workshop(w, sea, extra, lot, index++)
    const name = sector === 0 ? 'Mill street' : sector === 1 ? 'Stilt houses' : 'Eastern wharf'
    const mesh = build(w, sea, m, name)
    w.structures.push(mesh)
    baking.push(mesh.geometry)
    build(w, extra, m, name + ' railings', 125)
  }
  unwrap(baking, capture)
  return m
}
