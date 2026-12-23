import type { Barriers } from './barriers'
import * as T from 'three'
import { lampGlass, cloth as woven, climber } from './glass'
import { clearSight } from './sight'
import { seedRandom } from '../../shared/genes'
import { pbr, type Surfaces } from './terrain'
import { Cast, bronze as burnished } from './artisan'
import { Surface } from './branch'
import { outcrop, stoneMaterial } from './stone'
import { ground } from './land'
import { batch } from './forest'
import { stoneCourses } from './courses'

const tau = Math.PI * 2
const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const point = (a: number, r: number, h = 0) => at(Math.sin(a) * r, h, Math.cos(a) * r)
const gradient = (a: number, b: number, k: number) => new T.Color(a).lerp(new T.Color(b), k)
type Pose = Parameters<typeof batch>[3][number]

// Three tangent points at each corner give the whole block a continuous
// bevel in 44 indexed triangles. The material samples in world units, so
// there are no UV seams and no duplicate vertices along its twelve edges.
export class Ashlar extends T.BufferGeometry {
  constructor(radius: number) {
    super()
    const pts: T.Vector3[] = [],
      normals: number[] = [],
      indices: number[] = []
    for (let corner = 0; corner < 8; corner++) {
      const sign = vecSigns(corner)
      for (let axis = 0; axis < 3; axis++) {
        const p = sign.clone().multiplyScalar(0.5 - radius)
        const side = sign.getComponent(axis)
        p.setComponent(axis, 0.5 * side)
        pts.push(p)
        normals.push(...at(0, 0, 0).setComponent(axis, side).toArray())
      }
    }
    function vecSigns(k: number) {
      return at(k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1)
    }
    function tri(i: number, j: number, k: number) {
      const n = pts[j].clone().sub(pts[i]).cross(pts[k].clone().sub(pts[i]))
      if (n.dot(pts[i]) > 0) indices.push(i, j, k)
      else indices.push(k, j, i)
    }
    function quad(i: number, j: number, k: number, l: number) {
      tri(i, j, k)
      tri(i, k, l)
    }
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3,
        k = (i + 2) % 3
      for (const a of [0, 1 << i]) {
        const f = a * 3 + i,
          u = 3 << j,
          v = 3 << k
        quad(f, f + u, f + u + v, f + v)
        for (const b of [0, 1 << j]) {
          const c = (a + b) * 3
          quad(c + i, c + j, c + v + j, c + v + i)
        }
      }
    }
    for (let i = 0; i < 24; i += 3) tri(i, i + 1, i + 2)
    this.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        pts.flatMap((p) => p.toArray()),
        3,
      ),
    )
    this.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    this.setIndex(indices)
  }
}

// Stonework, patinated metal, woven pendants, overgrowth and timber share
// batches across a site. All geometry is derived from its footing.
export class Mason {
  private dressed: Pose[] = []
  private broken: Pose[] = []
  private cut: Pose[] = []
  private ivy = new Surface()
  private wood = new Surface()
  private bright = new Surface()
  private slate = new Surface()
  private trims = new Cast()
  private fabric = new Surface()
  private random: () => number
  private origin: T.Vector3
  constructor(
    private scene: T.Scene,
    private maps: Surfaces,
    x: number,
    z: number,
    id: number,
    private barriers: Barriers,
  ) {
    this.origin = at(x, ground(x, z), z)
    this.random = seedRandom(6134 + id * 319)
  }
  private block(
    c: T.Vector3,
    w: number,
    h: number,
    l: number,
    a = 0,
    roll = 0,
    tint?: number,
    plain = false,
  ) {
    const r = this.random
    const shade = tint ?? gradient(0x92918c, 0xfff6df, r()).getHex()
    const q = {
      x: c.x,
      y: c.y,
      z: c.z,
      sx: w,
      sy: h,
      sz: l,
      yaw: a,
      roll: roll + (r() - 0.5) * 0.021,
      tint: shade,
    }
    if (plain) this.cut.push(q)
    else this.dressed.push(q)
  }
  private band(
    group: Surface,
    c: T.Vector3,
    profile: [number, number][],
    tone: number,
    segments = 32,
    flute = 0,
  ) {
    for (let j = 0; j < profile.length; j++) {
      const [radius, y] = profile[j],
        prev = profile[Math.max(0, j - 1)],
        next = profile[Math.min(profile.length - 1, j + 1)]
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * tau
        const f = 1 + flute * Math.cos(a * 8)
        const col = new T.Color(tone).multiplyScalar(
          1 + flute * 4 * Math.cos(a * 8) + 0.13 * Math.sin(3 * a),
        )
        const d = c.clone().add(point(a, radius * f, y))
        const n = point(a, next[1] - prev[1], prev[0] - next[0]).normalize()
        const k = group.vertex(d, n, col, (i / segments) * 10, y)
        if (i && j) group.quad(k - segments - 2, k - segments - 1, k, k - 1)
      }
    }
  }
  private beam(c: T.Vector3, d: T.Vector3, w: number, taper = 1) {
    this.wood.stem([c, d], [w, w * taper], 8, new T.Color(0xbb8f68))
  }
  private beacon(c: T.Vector3, size: number, inset = false) {
    const s = size
    this.maps.lamps.push({ position: c.clone().add(at(0, s * 0.48, 0)), size })
    const n = inset ? 6 : 18
    const hot = new T.Color(0xfff6e7)
    const profile = inset
      ? [
          [0.28, 0.12],
          [0.318, 0.49],
          [0.28, 0.82],
        ]
      : [
          [0.27, 0.16],
          [0.305, 0.22],
          [0.333, 0.46],
          [0.316, 0.74],
          [0.287, 0.82],
        ]
    for (let j = 0; j < profile.length; j++) {
      const [r, h] = profile[j]
      for (let i = 0; i <= n; i++) {
        const angle = (i / n) * tau
        const normal = point(angle, 1, 0.54 * (h - 0.47)).normalize()
        const k = this.bright.vertex(
          c.clone().add(point(angle, r * s, h * s)),
          normal,
          hot,
          i / n,
          j / (profile.length - 1),
        )
        if (i && j) this.bright.quad(k - n - 2, k - n - 1, k, k - 1)
      }
    }
    if (inset) return
    const collar = (p: [number, number][], tint: number) =>
      this.band(
        this.trims,
        c,
        p.map(([r, y]) => [r * s, y * s]),
        tint,
        n,
      )
    collar(
      [
        [0.001, 0.01],
        [0.28, 0.008],
        [0.34, 0],
        [0.435, 0.045],
        [0.421, 0.115],
        [0.316, 0.139],
        [0.306, 0.215],
        [0.285, 0.218],
      ],
      0xa87e4a,
    )
    collar(
      [
        [0.291, 0.753],
        [0.33, 0.786],
        [0.334, 0.846],
        [0.444, 0.873],
        [0.453, 0.921],
        [0.398, 0.965],
        [0.317, 0.995],
        [0.201, 1.106],
        [0.122, 1.145],
        [0.095, 1.213],
        [0.004, 1.231],
      ],
      0x936039,
    )
    collar(
      [
        [0.443, 0.881],
        [0.455, 0.904],
        [0.458, 0.922],
      ],
      0xebbd71,
    )
    collar(
      [
        [0.331, 0.803],
        [0.35, 0.819],
        [0.339, 0.837],
      ],
      0xddad70,
    )
    const brass = new T.Color(0x815133)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      const path = [
        [0.28, 0.133],
        [0.358, 0.307],
        [0.367, 0.51],
        [0.35, 0.699],
        [0.301, 0.831],
      ]
      this.trims.stem(
        path.map(([r, h]) => c.clone().add(point(a, r * s, h * s))),
        [0.04, 0.021, 0.013, 0.021, 0.04].map((v) => v * s),
        5,
        brass,
      )
    }
    const handle = Array.from({ length: 15 }, (_, j) => {
      const a = (j / 14) * tau
      return c.clone().add(at(0.125 * s * Math.cos(a), s * (1.311 + 0.136 * Math.sin(a)), 0))
    })
    this.trims.stem(
      handle,
      handle.map(() => s * 0.021),
      6,
      brass,
    )
  }
  private vine(c: T.Vector3, drop: number, a: number) {
    const r = this.random,
      t = this.maps.palette
    const n = point(a, 1),
      side = point(a + Math.PI * 0.5, 1)
    let old = c
    const count = Math.ceil(drop * 6.7)
    for (let i = 0; i < count; i++) {
      const u = i / count
      const q = c.clone().addScaledVector(side, 0.14 * Math.sin(10 * u + c.y))
      q.y -= drop * u
      this.beam(old, q, 0.019)
      const sign = i % 2 ? -1 : 1
      const w = (1 - 0.56 * u) * (0.144 + 0.21 * r())
      const dir = side
        .clone()
        .multiplyScalar(sign * w)
        .add(at(0, -w * 0.91, 0))
      const cross = at(0, 1, 0)
        .multiplyScalar(w * 0.49)
        .addScaledVector(side, sign * w * 0.462)
      const wts = [0.146, 0.492, 0.594, 0.386, 0.573, 0.221, 0.002]
      for (let j = 0; j < wts.length; j++) {
        const k = j / (wts.length - 1)
        const p = q
          .clone()
          .addScaledVector(dir, k)
          .addScaledVector(n, 0.08 * Math.sin(k * 2.4))
        const shade = gradient(t.leaves, t.leafLight, 0.11 + 0.61 * k + 0.16 * u)
        for (let l = -1; l <= 1; l++) {
          const pos = p.clone().addScaledVector(cross, l * wts[j])
          pos.y -= 0.024 * Math.abs(l) * Math.sin(k * Math.PI)
          const col = shade.clone().multiplyScalar(l === 0 ? 1.2 : 0.76)
          const norm = n.clone().addScaledVector(cross, l).normalize()
          const idx = this.ivy.vertex(pos, norm, col, (l + 1) * 0.5, k)
          if (l > -1 && j) this.ivy.quad(idx - 4, idx - 3, idx, idx - 1)
        }
      }
      old = q
    }
  }
  private pennant(top: T.Vector3, angle: number, width: number, length: number) {
    const tangent = point(angle + Math.PI / 2, 1)
    const normal = point(angle, 1)
    const c =
      this.maps.region === 'Volcano' ? 0xc67126 : this.maps.region === 'Snow' ? 0x224864 : 0x8d2931
    this.beam(
      top.clone().addScaledVector(tangent, -0.68 * width),
      top.clone().addScaledVector(tangent, 0.68 * width),
      width * 0.055,
    )
    for (let j = 0; j <= 24; j++)
      for (let i = 0; i <= 16; i++) {
        const u = i / 16,
          v = j / 24
        const p = top.clone().addScaledVector(tangent, (u - 0.5) * width)
        p.y -= v * length * (1 - 0.21 * Math.abs(u - 0.5) * 2.1)
        p.addScaledVector(normal, Math.sin(14 * u + 5 * v) * width * 0.033 + 0.072 * width)
        const tint = j === 23 ? 0xe9b569 : c
        const k = this.fabric.vertex(p, normal, new T.Color(tint), u, v)
        if (i && j) this.fabric.quad(k - 18, k - 17, k, k - 1)
      }
  }
  private crown(o: T.Vector3, y: number, radius: number, tall: number, accent: number) {
    const s = radius
    // Broken pitches and rolled eaves pick up light even at lake distance.
    for (let k = 0; k < 9; k++) {
      const t0 = k / 9,
        t1 = (k + 1) / 9
      const low = s * (1 - t0) ** 1.47 + 0.096
      const high = s * (1 - t1) ** 1.47 + 0.091
      this.band(
        this.slate,
        o,
        [
          [low + 0.18, y + t0 * tall - 0.12],
          [low + 0.17, y + t0 * tall],
          [high + 0.064, y + t1 * tall],
        ],
        accent,
        24,
        0.027,
      )
    }
    this.band(
      this.trims,
      o,
      [
        [0.38, y + tall - 0.62],
        [0.32, y + tall - 0.34],
        [0.18, y + tall],
        [0.11, y + tall + 1.57],
        [0.002, y + tall + 2.45],
      ],
      0xc0904c,
      18,
    )
  }
  private masonry(
    c: T.Vector3,
    r: number,
    from: number,
    to: number,
    width: number,
    cut: number,
    tint: number,
  ) {
    const count = Math.max(12, Math.floor(r * 4.7))
    const h = (to - from) / 3
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < count; i++) {
        const a = (tau * (i + (cut === 0 && row % 2 ? 0.5 : 0))) / count
        const y = from + h * (row + 0.5)
        const loc = c.clone().add(point(a, r, y))
        const window = cut !== 0 && i % cut === 1
        if (!window) {
          this.block(
            loc,
            r * 2 * Math.tan(Math.PI / count) * 1.049,
            h * 1.018,
            width,
            a,
            0,
            gradient(tint, 0x908476, this.random() * 0.21).getHex(),
          )
          continue
        }
        const offset = point(a, -width * 0.46)
        const half = point(a + Math.PI / 2, 1)
        const foot = loc.clone().add(offset)
        if (row === 0) {
          this.block(foot, width, h, width * 0.53, a, 0, 0x4c4444)
          this.block(
            loc.clone().add(at(0, -h * 0.51, 0)),
            width * 1.33,
            0.21,
            width * 1.5,
            a,
            0,
            0xead8bd,
            true,
          )
        }
        for (const side of [-1, 1])
          this.block(
            loc.clone().addScaledVector(half, side * 0.48),
            0.19,
            h,
            width * 0.91,
            a,
            0,
            0xe8dac6,
            true,
          )
        if (row === 2)
          for (const side of [-1, 1]) {
            this.block(
              loc.clone().addScaledVector(half, 0.23 * side),
              0.41,
              h * 1.21,
              width * 1.14,
              a,
              side * 0.57,
              0xe3dac6,
              true,
            )
          }
        if (row !== 2)
          this.beacon(foot.clone().addScaledVector(point(a, 1), width * 0.15), 0.77 * h, true)
      }
    }
  }
  // Tangent to a drum, between two buttresses. Each board has an
  // individually cut upper edge and a recessed joint between staves.
  private entry(o: T.Vector3, r: number, yaw: number) {
    const n = point(yaw, 1),
      u = point(yaw + Math.PI / 2, 1),
      v = at(0, 1, 0)
    const sill = o.clone().addScaledVector(n, r + 1.157)
    sill.y = ground(sill.x, sill.z) + 0.1
    const local = (x: number, y: number, z = 0) =>
      sill.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, z)
    const wood = this.wood,
      metal = this.trims
    const iron = 0x433933,
      brass = 0xd4a658
    const width = 0.957,
      spring = 1.93
    this.block(local(0, 0.91, -0.325), width * 2.1, 2.39, 0.54, yaw, 0, 0x362521, true)
    this.block(local(0, -0.23, 0.17), 2.97, 0.52, 1.24, yaw, 0, 0xc7bcab, true)
    for (let j = 0; j < 12; j++) {
      const face = gradient(0xd8945d, 0xffddb2, this.random())
      const lo = (j * width) / 6 - width
      for (let k = 0; k <= 3; k++) {
        const x = lo + [0.003, 0.018, width / 6 - 0.016, width / 6 - 0.003][k]
        const h = spring + Math.sqrt(Math.max(0, width * width - x * x)) + 0.051
        const side = k === 0 || k === 3
        const normal = side
          ? n
              .clone()
              .addScaledVector(u, k === 0 ? -1 : 1)
              .normalize()
          : n
        for (let top = 0; top <= 1; top++) {
          const y = top ? h : 0,
            z = side ? -0.034 : 0
          const i = wood.vertex(
            local(x, y, z),
            normal,
            side ? face.clone().multiplyScalar(0.39) : face,
            x * 0.68,
            y * 0.46 + j * 0.11,
          )
          if (k && top) wood.quad(i - 3, i - 1, i, i - 2)
        }
      }
    }
    for (const sign of [-1, 1]) {
      const side = sign * 1.177
      for (let row = 0; row < 5; row++) {
        this.block(
          local(side, ((row + 0.5) * spring) / 5, -0.178),
          0.447,
          spring / 5,
          0.878,
          yaw,
          0,
          row % 2 ? 0xb39174 : 0xbeb19e,
          true,
        )
      }
      this.block(local(side, spring, 0.007), 0.637, 0.14, 0.768, yaw, 0, 0xefd6a1, true)
      this.block(local(side, 0.15, -0.04), 0.61, 0.29, 0.94, yaw, 0, 0xb79b7e, true)
      for (const y of [0.47, 1.665]) {
        metal.rod(local(0.951 * sign, y, 0.016), local(0.136 * sign, y, 0.022), 0.062, iron, 0.54, 8)
        for (const k of [0.23, 0.58, 0.86])
          metal.ellipsoid(local(k * sign, y, 0.061), 0.032, 0.032, 0.032, brass, 6)
        for (const offset of [-1, 1]) {
          const curl = [0.47, 0.37, 0.32, 0.251, 0.218, 0.245]
          metal.stem(
            curl.map((k, i) =>
              local(k * sign, y + offset * [0, 0.053, 0.145, 0.152, 0.116, 0.099][i], 0.038),
            ),
            [0.036, 0.029, 0.024, 0.022, 0.017, 0.011],
            5,
            new T.Color(iron),
          )
        }
      }
      metal.ellipsoid(local(0.214 * sign, 1.22, 0.054), 0.084, 0.108, 0.083, brass, 15)
      metal.ring(local(0.214 * sign, 1.114, 0.117), u, v, 0.108, 0.021, brass, 24, 7)
      const bracket = local(sign * 1.54, 1.42, 0.11)
      this.block(bracket, 0.59, 0.214, 1.06, yaw, 0, 0xb1a48b, true)
      this.beacon(local(sign * 1.54, 1.535, 0.266), 0.605)
      this.vine(local(sign * 1.331, 2.172, 0.334), 0.862, yaw)
    }
    for (let k = 0; k <= 14; k++) {
      const a = (Math.PI * k) / 14
      const p = local(1.171 * Math.cos(a), spring + 1.171 * Math.sin(a), -0.238)
      this.block(
        p,
        k === 7 ? 0.71 : 0.427,
        0.283,
        k === 7 ? 1.23 : 0.98,
        yaw,
        a,
        k === 7 ? 0xeed9a5 : 0xcab89a,
        true,
      )
      const rim = local(1.009 * Math.cos(a), spring + 1.009 * Math.sin(a), 0.231)
      this.block(rim, 0.104, 0.252, 0.142, yaw, a, 0xd2b582, true)
    }
    metal.ring(local(0, 2.2, 0.018), u, v, 0.319, 0.028, brass, 32, 6)
    for (let k = 0; k < 8; k++) {
      const a = (tau * k) / 8
      metal.rod(
        local(Math.sin(a) * 0.368, 2.2 + Math.cos(a) * 0.368, 0.041),
        local(0, 2.2, 0.061),
        k % 2 ? 0.013 : 0.025,
        brass,
        0.7,
        5,
      )
    }
  }
  tower(
    dx: number,
    dz: number,
    h: number,
    r: number,
    roof = true,
    wide = false,
    gate = (-3 * Math.PI) / 8,
  ) {
    const o = this.origin.clone().add(at(dx, 0, dz))
    o.y = ground(o.x, o.z)
    this.barriers.post(o.x, o.z, r + 0.34)
    let bottom = 0
    for (let n = 0; n < 14; n++) {
      const q = o.clone().add(point((n * tau) / 14, r + 1))
      bottom = Math.min(bottom, ground(q.x, q.z) - o.y - 0.7)
    }
    const main = wide ? 0xeadbc9 : 0xc7bcab
    this.masonry(o, r + 0.34, bottom, 2.1, 1.42, 0, 0xad9c8c)
    const segments = Math.max(2, Math.ceil((h - 2.1) / 4.35))
    const level = (h - 2.1) / segments
    for (let j = 0; j < segments; j++) {
      const y = 2.1 + j * level
      this.masonry(o, r, y, y + level, 1.16, j % 2 === 1 ? 5 : 0, main)
      this.band(
        this.trims,
        o,
        [
          [r + 0.63, y - 0.12],
          [r + 0.74, y - 0.06],
          [r + 0.74, y + 0.081],
          [r + 0.62, y + 0.17],
        ],
        0xa48960,
      )
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      const b = o.clone().add(point(a, r + 0.61, h * 0.36 + bottom * 0.5))
      this.block(b, 0.58, h * 0.72 - bottom, 1.13, a, 0, 0x928375)
      this.block(
        b.clone().add(at(0, h * 0.36 - bottom * 0.5, 0)),
        0.86,
        0.36,
        1.54,
        a,
        0,
        0xbfae91,
        true,
      )
      if (i % 2 === 0) this.pennant(o.clone().add(point(a, r + 1.32, h * 0.7)), a, 1.17, 4.51)
      for (let n = 0; n < 3; n++)
        this.vine(
          o.clone().add(point(a + 0.16 + this.random() * 0.31, r + 0.76, h)),
          this.random() * 4.9 + 1.33,
          a,
        )
    }
    this.entry(o, r, gate)
    const capR = r + 0.64
    this.band(
      this.trims,
      o,
      [
        [r + 0.64, h - 0.5],
        [r + 1.06, h - 0.12],
        [r + 1.04, h + 0.11],
        [r + 0.57, h + 0.29],
      ],
      0xb4a28c,
    )
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14
      this.block(o.clone().add(point(a, capR - 0.12, h + 0.67)), 0.94, 1.46, 0.91, a, 0, main)
      if (i % 4 === 0) this.beacon(o.clone().add(point(a, capR - 0.12, h + 1.41)), 0.81)
    }
    if (roof) {
      this.masonry(o, r * 0.72, h - 0.21, h + 3.41, 0.79, 4, main)
      this.crown(o, h + 3.36, r * 1.04, r * 2.1, wide ? 0x344e58 : 0x413f48)
    } else {
      this.beacon(o.clone().add(at(0, h + 0.08, 0)), 2.51)
    }
  }
  // A high walk joins the two gate towers. Build the vault out of
  // radiating wedges and staggered spandrels, leaving the path clear.
  gallery() {
    const yaw = -Math.atan2(4, 17)
    const along = point(yaw + Math.PI / 2, 1),
      normal = point(yaw, 1),
      up = at(0, 1, 0)
    const c = this.origin.clone().add(at(-1.17, 0, -2.155))
    const local = (x: number, y: number, z = 0) =>
      c.clone().addScaledVector(along, x).addScaledVector(normal, z).addScaledVector(up, y)
    const r = 2.78,
      h = 3.18
    const trim = this.trims
    const brass = 0xd7a35b,
      iron = 0x53493e
    for (let k = 0; k <= 22; k++) {
      const a = (Math.PI * k) / 22,
        dx = r * Math.cos(a),
        dy = r * Math.sin(a)
      this.block(local(dx, dy + h), k === 11 ? 1.19 : 0.872, 0.462, 2.47, yaw, a, 0xd0b99a, true)
      for (const sign of [-1, 1]) {
        this.block(
          local(dx * 0.912, dy * 0.912 + h, 1.19 * sign),
          0.138,
          0.395,
          0.356,
          yaw,
          a,
          0xe0cca4,
          true,
        )
        if (k % 3 === 1 || k % 5 === 0)
          this.vine(local(dx * 1.16, dy * 1.16 + h, 1.47 * sign), 0.62 + this.random() * 1.76, yaw)
      }
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const y = h - 0.51 + j * 0.745
        const left = Math.sqrt(Math.max(0, (r + 0.311) ** 2 - (y - h) ** 2))
        this.block(local(sign * (left + 4.9) * 0.5, y), 4.97 - left, 0.751, 2.31, yaw, 0, 0xb1a595)
      }
      const base = local(sign * r, 0)
      this.barriers.pier(base.x, base.z, 0.84, 2.38, yaw)
      const height = ground(local(sign * r, 0).x, local(sign * r, 0).z) - c.y
      for (let k = Math.floor(height) - 1; k < h; k++) {
        this.block(local(sign * r, k + 0.477), 0.84, 1.022, 2.38, yaw, 0, 0xcfc3ab, true)
      }
      this.block(local(sign * r, h), 1.21, 0.31, 2.84, yaw, 0, 0xd2b891, true)
      this.beacon(local(sign * r, h + 0.191, 1.72), 0.82)
      this.block(local(sign * r, h - 0.04, 1.73), 0.87, 0.411, 1.42, yaw, 0, 0xc8b698, true)
    }
    for (let i = -5; i <= 5; i++) {
      this.block(local(i * 0.935, 6.503), 0.944, 0.811, 2.51, yaw, 0, 0xb4a38c)
      for (const sign of [-1, 1]) {
        this.block(local(i * 0.935, 6.938, sign * 1.22), 0.952, 0.232, 0.591, yaw, 0, 0xd3c09a, true)
        if (i % 2 === 0)
          this.block(local(i * 0.935, 7.414, sign * 1.21), 0.844, 0.853, 0.6, yaw, 0, 0xc0aa97)
      }
    }
    for (const side of [-1, 1]) {
      this.pennant(local(side * 1.884, 7.101, 1.679), yaw, 1.17, 2.39)
      this.beacon(local(side * 1.884, 7.839, 1.2), 0.94)
    }
    const center = local(0, 6.48, 1.62)
    this.block(local(0, 6.49, 1.316), 1.113, 1.137, 0.413, yaw, Math.PI / 4, 0x756754, true)
    trim.ring(center, along, up, 0.494, 0.061, brass, 30, 6)
    for (let j = 0; j < 12; j++) {
      const rad = along
        .clone()
        .multiplyScalar(Math.cos((j * tau) / 12))
        .addScaledVector(up, Math.sin((j * tau) / 12))
      trim.rod(center, center.clone().addScaledVector(rad, j % 3 ? 0.45 : 0.684), 0.064, brass, 0.21)
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.364,
        y = h + Math.sqrt((r - 0.25) ** 2 - x * x)
      trim.rod(local(x, y + 0.077, 0.071), local(x, 4.011, 0.071), 0.051, iron)
      trim.rod(local(x, 4.1, 0.071), local(x, 3.708, 0.071), 0.11, iron, 0.017)
    }
    trim.rod(local(-2.412, 4.158, 0.071), local(2.412, 4.158, 0.071), 0.075, iron)
    for (const x of [-1.52, 1.52]) {
      trim.rod(local(x, 5.118, 1.15), local(x, 4.22, 1.15), 0.021, brass)
      this.beacon(local(x, 3.46, 1.15), 0.617)
    }
  }
  // Swags of wind-torn silk meet the same two stone piers as the arch.
  // Their edges share a drooping catenary, so they stay sewn to the cord.
  votives(yaw: number) {
    const normal = point(yaw, 1),
      tangent = point(yaw + Math.PI / 2, 1)
    const up = at(0, 1, 0),
      c = this.origin
    const dyes = [0x294758, 0xbb602c, 0x88313c, 0x167275, 0xc5a17f]
    const cords = [
      [-1.397, 5.05, 1.046],
      [1.414, 5.12, 0.797],
    ]
    for (const [z, y, drop] of cords) {
      const node = (d: number) =>
        c
          .clone()
          .addScaledVector(tangent, d)
          .addScaledVector(normal, z)
          .addScaledVector(up, y + drop * (Math.cosh(d / 2.49) - Math.cosh(3.19 / 2.49)))
      const path = Array.from({ length: 33 }, (_, i) => node((i - 16) * 0.199))
      this.wood.stem(
        path,
        path.map(() => 0.03),
        6,
        new T.Color(0xffdcb4),
      )
      for (let k = 0; k < 13; k++) {
        const x = (k - 6) * 0.459
        const len = 0.472 + 0.239 * this.random()
        const tint = new T.Color(dyes[(k + (z > 0 ? 3 : 0)) % dyes.length])
        if (k % 4 === 2) {
          const q = node(x)
          this.trims.rod(q, q.clone().addScaledVector(up, -0.496), 0.015, 0x714522)
          this.trims.ring(
            q.clone().addScaledVector(up, -0.266),
            tangent,
            up,
            0.116,
            0.023,
            0xe3b675,
            18,
            5,
          )
          this.trims.ellipsoid(q.clone().addScaledVector(up, -0.263), 0.065, 0.083, 0.063, 0xb97944, 8)
          const foot = q.clone().addScaledVector(up, -0.63)
          this.band(
            this.trims,
            foot,
            [
              [0.036, 0.253],
              [0.094, 0.21],
              [0.126, 0.152],
              [0.147, 0.067],
              [0.197, 0.009],
              [0.198, -0.01],
              [0.167, -0.011],
              [0.087, 0.154],
            ],
            0xc5a359,
            15,
          )
          this.trims.ellipsoid(foot, 0.056, 0.068, 0.056, 0x8e6024, 8)
          continue
        }
        const fold = this.random() * tau
        for (let j = 0; j <= 9; j++)
          for (let i = 0; i <= 6; i++) {
            const u = i / 6,
              v = j / 9
            const hem = 1 - (0.17 * Math.abs(u - 0.5) + 0.066 * Math.sin(5.44 * i)) * v
            const p = node(x + (u - 0.5) * 0.417).addScaledVector(up, -len * v * hem)
            p.addScaledVector(normal, v * (0.192 + 0.055 * Math.sin(fold + u * 5 + v * 7)))
            const idx = this.fabric.vertex(p, normal, tint, u, v)
            if (i && j) this.fabric.quad(idx - 8, idx - 7, idx, idx - 1)
          }
      }
    }
  }
  arch(yaw: number) {
    const c = this.origin
    const right = point(yaw + Math.PI * 0.5, 1)
    const normal = point(yaw, 1)
    for (const side of [-1, 1]) {
      const base = c.clone().addScaledVector(right, 3.2 * side)
      this.barriers.pier(base.x, base.z, 1.59, 2.15, yaw)
      const first = Math.min(-1, Math.floor(ground(base.x, base.z) - c.y) - 2)
      for (let j = first; j < 5; j++) {
        this.block(base.clone().add(at(0, j + 0.5, 0)), 1.52, 1.013, 1.66, yaw)
        for (const s of [-1, 1]) {
          const front = base.clone().addScaledVector(normal, s * 0.85)
          this.block(front.add(at(0, j + 0.5, 0)), 0.87, 1.018, 0.51, yaw, 0, 0xcfc5ae, true)
        }
      }
      for (const h of [4.77, 5.13]) {
        this.block(base.clone().add(at(0, h, 0)), 2.04, 0.35, 2.56, yaw, 0, 0xb4a480, true)
      }
      for (const sign of [-1, 1]) {
        const front = base.clone().addScaledVector(normal, sign * 1.29)
        this.beacon(front.clone().add(at(0, 1.21, 0)), 1.01)
        this.block(front.clone().add(at(0, 1.09, 0)), 0.95, 0.24, 0.81, yaw, 0, 0xb2a385, true)
        if (sign === 1) this.pennant(front.clone().add(at(0, 4.76, 0)), yaw, 1.36, 2.13)
      }
    }
    for (let j = 0; j <= 20; j++) {
      const angle = (j * Math.PI) / 20
      const pos = c.clone().addScaledVector(right, 3.2 * Math.cos(angle))
      pos.y += 5.2 + 3.2 * Math.sin(angle)
      const key = j === 10
      this.block(
        pos,
        key ? 2.02 : 1.55,
        0.592,
        key ? 2.38 : 1.75,
        yaw,
        angle,
        key ? 0xe6ce91 : undefined,
        true,
      )
      for (const s of [-1, 1]) {
        const edging = pos.clone().addScaledVector(normal, 0.88 * s)
        const rad = right.clone().multiplyScalar(Math.cos(angle))
        rad.y = Math.sin(angle)
        this.block(
          edging.clone().addScaledVector(rad, 0.66),
          0.32,
          0.63,
          0.38,
          yaw,
          angle,
          0xc3b999,
          true,
        )
        if (this.random() > 0.4)
          this.vine(edging.clone().addScaledVector(normal, 0.23 * s), 0.35 + this.random() * 1.71, yaw)
      }
    }
    this.beacon(c.clone().add(at(0, 9.46, 0)), 1.31)
  }
  standing(salt: number) {
    const c = this.origin
    for (let i = 0; i < 7; i++) {
      const angle = (i * tau) / 7 + 0.29 * salt,
        r = 5.81 + this.random() * 2.71
      const q = c.clone().add(point(angle, r))
      q.y = ground(q.x, q.z)
      const h = 1.2 + this.random() * 3.44,
        w = 0.68 + this.random() * 0.71
      this.broken.push({
        x: q.x,
        y: q.y - 0.27,
        z: q.z,
        sx: w,
        sy: h,
        sz: w * 0.72,
        yaw: angle,
        roll: (this.random() - 0.5) * 0.36,
      })
      for (let j = 0; j < 6; j++) {
        const u = q.clone().add(point(this.random() * tau, this.random() * 2.6))
        this.broken.push({
          x: u.x,
          y: ground(u.x, u.z) - 0.14,
          z: u.z,
          sx: this.random() * 0.49 + 0.18,
          sy: 0.29,
          sz: 0.73,
          yaw: this.random() * tau,
        })
      }
      if (i % 2 === 0) {
        const cc = q.clone().add(point(angle, -1.5))
        cc.y = ground(cc.x, cc.z)
        this.block(cc, 0.86, 0.62, 0.9, angle, 0, 0x917759, true)
        this.beacon(cc.add(at(0, 0.34, 0)), 0.8)
      }
    }
  }
  finish(detail: Array<(eye: T.Vector3) => void>, camera: T.PerspectiveCamera) {
    const { maps: t, scene } = this
    const rock = stoneMaterial(t, 0.43)
    // Distribute masonry across the walls in metres instead of stamping the
    // same photograph into each individual wedge.
    const wall = stoneMaterial({ ...t, rock: t.wall, rockNR: t.wallNR }, 0.224)
    wall.color.setHex(0xfff7ef).multiplyScalar(1.37)
    const event: T.Object3D[] = []
    if (this.dressed.length) event.push(batch(scene, new Ashlar(0.074), wall, this.dressed))
    if (this.cut.length) event.push(batch(scene, new Ashlar(0.117), rock, this.cut))
    if (this.broken.length) {
      const near = outcrop(21, 6),
        middle = outcrop(21, 2),
        far = outcrop(21, 0)
      const boulders = batch(scene, near, rock, this.broken)
      boulders.name = 'Standing stones'
      detail.push((eye) => {
        const d2 = eye.distanceToSquared(this.origin)
        boulders.geometry = d2 < 36 ** 2 ? near : d2 < 104 ** 2 ? middle : far
      })
      event.push(boulders)
    }
    const cloth = woven(t)
    const wood = pbr(t.bark, t.barkNR)
    wood.vertexColors = true
    wood.side = T.DoubleSide
    const foliage = climber(t)
    const roof = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.63,
      metalness: 0.32,
    })
    const bronze = burnished(t)
    const lamp = lampGlass(t)
    for (const [b, m] of [
      [this.fabric, cloth],
      [this.ivy, foliage],
      [this.slate, roof],
      [this.trims, bronze],
      [this.wood, wood],
      [this.bright, lamp],
    ] as const) {
      if (!b.index.length) continue
      clearSight(m, t)
      const mesh = new T.Mesh(b.geometry(), m)
      // Ivy takes up less than a pixel per leaf beyond the courtyard.
      if (m === foliage)
        detail.push((eye) => {
          mesh.visible = eye.distanceToSquared(this.origin) < 142 ** 2
        })
      mesh.castShadow = m !== lamp
      mesh.receiveShadow = true
      event.push(mesh)
      scene.add(mesh)
    }
    // Reduce each chamfered stone to its silhouette beyond reading distance.
    // Keep the battlements, windows, roofs and lights in both representations.
    const distanceOrigin = this.origin
    for (const mesh of event) {
      if (mesh instanceof T.InstancedMesh && mesh.geometry instanceof Ashlar) {
        const near = mesh.geometry,
          far = new T.BoxGeometry()
        far.computeBoundingSphere()
        detail.push((eye) => {
          mesh.geometry = eye.distanceToSquared(distanceOrigin) > 64 * 64 ? far : near
        })
        if (mesh.count > 168) detail.push(stoneCourses(scene, mesh, camera).draw)
      }
    }
    return event
  }
}
