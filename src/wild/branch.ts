import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import type { Palette } from './palette'
import { mix } from './land'

const tau = Math.PI * 2,
  up = new T.Vector3(0, 1, 0),
  right = new T.Vector3(1, 0, 0)
const polar = (a: number, r: number, h = 0) => new T.Vector3(Math.cos(a) * r, h, Math.sin(a) * r)
export class Surface {
  vertices: number[] = []
  normals: number[] = []
  colors: number[] = []
  uv: number[] = []
  index: number[] = []
  vertex(p: T.Vector3, n: T.Vector3, c: T.Color, u: number, v: number) {
    this.vertices.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.colors.push(c.r, c.g, c.b)
    this.uv.push(u, v)
    return this.vertices.length / 3 - 1
  }
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, d, b, c, d)
  }
  geometry() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.index)
    return geo
  }
  // Parallel transport avoids twisting the bark when a fork bends sideways.
  stem(centers: T.Vector3[], radii: number[], sides: number, tint: T.Color) {
    let axis = new T.Vector3(),
      len = 0
    const freq = Math.max(0.6, radii[0] * 4.7)
    for (let i = 0; i < centers.length; i++) {
      const p = centers[i],
        before = centers[Math.max(0, i - 1)],
        after = centers[Math.min(i + 1, centers.length - 1)]
      const tangent = after.clone().sub(before).normalize()
      if (i === 0) axis.crossVectors(tangent, Math.abs(tangent.y) > 0.93 ? right : up).normalize()
      const normal = tangent.clone().cross(axis).normalize()
      axis = normal.clone().cross(tangent).normalize()
      len += p.distanceTo(before)
      for (let j = 0; j <= sides; j++) {
        const u = j / sides,
          a = u * tau
        const n = axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal, Math.sin(a))
        const irregular = 1 + 0.085 * Math.sin(a * 5 + len * 0.86) + 0.05 * Math.sin(a * 3 - len * 0.53)
        const q = p.clone().addScaledVector(n, radii[i] * irregular)
        const c = tint.clone().multiplyScalar(i === 0 ? 0.69 : 1)
        const k = this.vertex(q, n, c, u, len / freq)
        if (i && j) this.quad(k - sides - 2, k - sides - 1, k, k - 1)
      }
    }
  }
}
type Species = Palette['species']
// Boughs are cut out along the many small gaps between leaves. A single
// texture is shared by all the branches of a species.
export function frond(kind: Species) {
  const rand = seedRandom(9087)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 768
  const ctx = canvas.getContext('2d')!
  const isPine = kind === 'spruce' || kind === 'fir'
  ctx.lineCap = 'round'
  function line(x: number, y: number, u: number, v: number, w: number, c: string) {
    ctx.beginPath()
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  function blade(x: number, y: number, a: number, h: number, half: number, k: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    const l = Math.round(Math.min(k * 254, 255))
    const end = Math.round(l * 0.56)
    const ink = ctx.createLinearGradient(0, 0, 0, -h)
    ink.addColorStop(0, 'rgb(' + end + ',' + end + ',' + end + ')')
    ink.addColorStop(1, 'rgb(' + l + ',' + l + ',' + l + ')')
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(half * 0.83, -h * 0.19, half * 1.4, -h * 0.66, 0, -h)
    ctx.bezierCurveTo(-half, -h * 0.57, -half * 1.15, -h * 0.31, 0, 0)
    ctx.fillStyle = ink
    ctx.fill()
    if (half > 6) {
      line(0, -1, 0, -h * 0.89, 1.25, 'rgba(255,255,215,.53)')
      for (let j = 0; j < 5; j++) {
        const d = (j + 1) / 7
        for (const sign of [-1, 1])
          line(
            0,
            -d * h,
            sign * half * Math.sin(d * 3.14) * 0.7,
            -d * h - h * 0.16,
            0.75,
            'rgba(255,255,215,.32)',
          )
      }
    }
    ctx.restore()
  }
  line(256, 767, 256, 64, 5, '#817c62')
  const branches = isPine ? 48 : kind === 'palm' ? 40 : 12
  for (let i = 0; i < branches; i++) {
    const f = i / branches,
      sign = i % 2 ? 1 : -1
    const y = 730 - f * 633
    const a = sign * (0.57 + rand() * 0.86) * (1 - f * 0.48)
    const length = (1 - f * 0.55) * (0.68 + rand() * 0.37) * 210
    const x1 = 256 + Math.sin(a) * length,
      y1 = y - Math.cos(a) * length
    if (kind === 'palm') {
      blade(256, y, a, length * 1.13, 9 + rand() * 13, 0.71 + rand() * 0.27)
      continue
    }
    line(256, y, x1, y1, isPine ? 2.4 : 4, '#897b5b')
    const count = isPine ? 118 : 10
    for (let j = 0; j < count; j++) {
      const u = rand()
      const x = mix(256, x1, u),
        v = mix(y, y1, u)
      const b = a + (j % 2 ? 1 : -1) * (0.42 + rand() * 0.83)
      const size = (isPine ? 12 + rand() * 35 : 47 + rand() * 71) * (1.17 - u * 0.37)
      blade(
        x,
        v,
        b,
        size,
        isPine ? 0.98 + rand() * 1.43 : size * (kind === 'willow' ? 0.081 : 0.28),
        0.51 + rand() * 0.54,
      )
    }
  }
  const map = new T.CanvasTexture(canvas)
  // A neutral linear mask modulates both the cool and sun-facing leaf colours.
  map.anisotropy = 4
  return map
}

export function sapling(p: Palette, seed: number, mid = false, tidal = false) {
  const rand = seedRandom(seed),
    between = (a: number, b: number) => mix(a, b, rand())
  const stem = new Surface(),
    green = new Surface(),
    cap = new Surface()
  const kind = p.species,
    pine = kind === 'spruce' || kind === 'fir'
  const bark = new T.Color(kind === 'burnt' ? 0x554641 : kind === 'mushroom' ? 0xf3d2ba : 0xaca28f)
  const upper = new T.Color(p.leafLight),
    lower = new T.Color(p.leaves)
  function spray(
    origin: T.Vector3,
    dir: T.Vector3,
    width: number,
    bow: number,
    tilt: number,
    amount: number,
  ) {
    const f = dir.clone().normalize()
    const across = f
      .clone()
      .cross(Math.abs(f.y) > 0.97 ? right : up)
      .normalize()
      .applyAxisAngle(f, tilt)
    const front = across.clone().cross(f).normalize()
    if (front.y < 0) front.multiplyScalar(-1)
    const c = lower.clone().lerp(upper, amount)
    const seg = mid ? 2 : 3,
      panels = mid ? 1 : 2
    for (let j = 0; j <= seg; j++) {
      const t = j / seg,
        middle = origin.clone().addScaledVector(dir, t)
      middle.y += Math.sin(Math.PI * t) * bow
      const n = front
        .clone()
        .lerp(up, 0.6)
        .addScaledVector(f, t * 0.25)
        .normalize()
      // Narrow the last panel to the leaf tips. Both geometry and UVs
      // use this span to remove transparent overdraw without stretching.
      const span = t <= 0.49 ? 1 : 1 - 0.385 * ((t - 0.49) / 0.51) ** 2
      for (let i = 0; i <= panels; i++) {
        const u = 0.5 + (i / panels - 0.5) * span
        const pt = middle.clone().addScaledVector(across, (u - 0.5) * width)
        pt.y -= (u === 0.5 ? 0 : (mid ? 0.033 : 0.078) * width) * (0.42 + t)
        const k = green.vertex(pt, n, c.clone().multiplyScalar(0.63 + 0.64 * t), u, t)
        if (i && j) green.quad(k - panels - 2, k - panels - 1, k, k - 1)
      }
    }
  }
  // Fruit, bark collars and drifts use small closed patches alongside
  // the branch meshes. Unwrap locally to keep detail fixed as trees sway.
  function bud(
    center: T.Vector3,
    dir: T.Vector3,
    size: T.Vector3,
    color: T.Color,
    roughness: number,
    sides = 8,
  ) {
    const y = dir.clone().normalize()
    const x = y
      .clone()
      .cross(Math.abs(y.y) > 0.91 ? right : up)
      .normalize()
    const z = x.clone().cross(y)
    const rings = Math.max(3, Math.round(sides * 0.56))
    for (let j = 0; j <= rings; j++) {
      const theta = (Math.PI * j) / rings
      for (let i = 0; i <= sides; i++) {
        const a = (i * tau) / sides
        const dx = Math.cos(a) * Math.sin(theta),
          dy = Math.cos(theta),
          dz = Math.sin(a) * Math.sin(theta)
        const n = x
          .clone()
          .multiplyScalar(dx / size.x)
          .addScaledVector(y, dy / size.y)
          .addScaledVector(z, dz / size.z)
          .normalize()
        const lump = 1 + roughness * (Math.sin(a * 3 + theta) + 0.55 * Math.cos(a * 5 + theta * 4))
        const q = center
          .clone()
          .addScaledVector(x, dx * size.x * lump)
          .addScaledVector(y, dy * size.y)
          .addScaledVector(z, dz * size.z * lump)
        const k = cap.vertex(q, n, color.clone().multiplyScalar(0.82 + 0.18 * n.y), i / sides, j / rings)
        if (i && j) cap.quad(k - sides - 2, k - 1, k, k - sides - 1)
      }
    }
  }
  function conifer() {
    const drift = seedRandom(seed + 7319)
    const trunk = Array.from({ length: 17 }, (_, i) => polar(0.37 * i, 0.005 * i, i * 0.625))
    stem.stem(
      trunk,
      trunk.map((_, i) => 0.205 * (1 - i / 16) ** 0.75 + 0.012),
      11,
      bark,
    )
    for (let i = 0; i < 75; i++) {
      const k = (i + rand() * 0.81) / 75,
        angle = i * 2.399963 + rand() * 0.15
      const t = 1.45 + 8.39 * k
      const origin = polar((0.37 * t) / 0.625, t * 0.008, t)
      const reach = between(1.17, 2.34) * (1 - k ** 1.8) + 0.195
      const lift = (between(-0.37, -0.09) + k * 0.69) * reach
      const arm = polar(angle, reach, lift)
      const bend = origin.clone().addScaledVector(arm, 0.4)
      bend.y -= reach * 0.138
      const tip = origin.clone().addScaledVector(arm, 0.76)
      tip.y -= reach * 0.08
      stem.stem([origin, bend, tip], [0.066 * (1 - 0.73 * k), 0.028 * (1 - 0.69 * k), 0.002], 5, bark)
      spray(
        origin,
        arm,
        reach * 0.96,
        -reach * 0.14,
        between(-0.41, 0.41),
        kind === 'fir' ? 0.14 + k * 0.44 : 0.18 + k * 0.57,
      )
      for (let j = 0; j < 6; j++) {
        const f = 0.13 + (0.77 * j) / 6
        const branch = origin.clone().addScaledVector(arm, f)
        branch.y -= 0.127 * reach * Math.sin(f * Math.PI)
        const side = j % 2 === 0 ? -1 : 1
        const len = reach * between(0.42, 0.68) * (1 - f * 0.62)
        const d = polar(angle + side * between(0.72, 1.38), len, len * between(-0.8, 0.12))
        if (!mid && i < 44)
          stem.stem([branch, branch.clone().addScaledVector(d, 0.64)], [0.014, 0.003], 3, bark)
        spray(
          branch,
          d,
          len * between(0.58, 0.98),
          -0.14 * len,
          side * between(0.19, 1.22),
          kind === 'fir' ? between(0.27, 1) : between(0.18, 0.84),
        )
        // Separate pockets of powder collect on the upward-facing twigs.
        if (!mid && kind === 'fir' && drift() > 0.59 && d.y > -0.62 * len) {
          const center = branch.clone().addScaledVector(d, 0.29 + 0.19 * drift())
          const r = len * (0.16 + 0.09 * drift())
          center.y += r * 0.29 - 0.034 * len
          bud(center, d, new T.Vector3(r * 0.86, r * 1.42, r * 0.42), new T.Color(0xe1f2ff), 0.19, 9)
        }
        if (i >= 52 && j % 2 === 1) {
          const leader = polar(angle + 0.82 * side, len * 0.61, 0.21 + len * 0.54)
          spray(branch, leader, 0.27 + 0.39 * len, -0.017, 0.92 * side, kind === 'fir' ? 0.93 : 0.68)
        }
      }
    }
  }
  function broadleaf() {
    const flat = kind === 'acacia',
      bare = kind === 'burnt',
      rain = kind === 'kapok',
      marsh = kind === 'willow'
    const root = new T.Vector3()
    const split = polar(rand() * tau, between(0.18, 0.83), between(2.26, 3.54))
    const trunk = new T.CubicBezierCurve3(
      root,
      polar(1, 0.23, 1),
      split.clone().multiplyScalar(0.7).add(polar(4, 0.34)),
      split,
    )
    const bole = trunk.getPoints(mid ? 4 : 10)
    stem.stem(
      bole,
      bole.map((_, i) => 0.276 + 0.119 * (1 - i / (bole.length - 1)) + 0.185 * Math.exp(-i * 0.91)),
      mid ? 9 : 15,
      bark,
    )
    // Buttress roots flare into the bark. Their toes descend below grade,
    // keeping the joins hidden where a tree stands across a sloping bank.
    if (!tidal && (rain || marsh))
      for (let j = 0; j < 7; j++) {
        const a = j * 2.4,
          d = between(0.91, 1.73)
        const start = trunk.getPoint(between(0.37, 0.71))
        const spine = [
          start,
          polar(a, 0.43, 0.74),
          polar(a, d * 0.7, 0.26),
          polar(a, d, -0.11),
          polar(a, d * 1.32, -0.83),
        ]
        stem.stem(spine, [0.075, 0.21, 0.142, 0.081, 0.022], mid ? 5 : 9, bark)
      }
    // Every attachment is evaluated on its parent's curve. Keep this second
    // random stream independent so both levels of detail grow the same forks.
    const detail = seedRandom(seed + 1761)
    function tendril(start: T.Vector3, axis: number, length: number, sag: number) {
      const points: T.Vector3[] = [],
        radii: number[] = []
      const angle = detail() * tau
      const segments = mid ? 6 : 12
      for (let i = 0; i <= segments; i++) {
        const f = i / segments
        const q = start
          .clone()
          .add(polar(axis, length * f, sag * f * f - 2.85 * f + 0.13 * Math.sin(f * tau)))
        q.add(polar(angle + 6.4 * f, 0.125 * Math.sin(f * Math.PI)))
        points.push(q)
        radii.push(0.031 * (1 - 0.87 * f))
        if (i % 3 === 1) {
          const tilt = axis + 1.4 * i
          spray(
            q,
            polar(tilt, 0.34 + detail() * 0.13, -0.23),
            0.23,
            0.17,
            detail() - 0.5,
            0.36 + 0.34 * detail(),
          )
        }
      }
      stem.stem(points, radii, mid ? 3 : 5, bark.clone().multiplyScalar(0.81))
    }
    function fork(
      base: T.Vector3,
      axis: T.Vector3,
      angle: number,
      radius: number,
      len: number,
      level: number,
    ) {
      let h = len * between(0.57, 1.17)
      if (flat && level < 3) h *= 0.42
      if (base.y > 8.8) h *= 0.3
      const dir = polar(angle, len * between(0.53, 1.03), h)
      const top = base.clone().add(dir)
      const bend = polar(angle + Math.PI * 0.5, len * between(-0.21, 0.21))
      const lead = base
        .clone()
        .addScaledVector(dir, 0.29)
        .addScaledVector(axis, len * 0.23)
        .add(bend)
      const back = top.clone().addScaledVector(dir, -0.23).addScaledVector(bend, -0.69)
      back.y -= len * (flat ? 0.035 : 0.22)
      const curve = new T.CubicBezierCurve3(base, lead, back, top)
      const n = mid ? 1 + level : level === 0 ? 2 : 3 + level
      const pts = curve.getPoints(n)
      const radii = pts.map(
        (_, j) => radius * (1.08 - 0.58 * (j / n) ** 0.68 + (0.087 * Math.cos(j * 2.49)) / (1 + j)),
      )
      if (level || !mid || bare)
        stem.stem(pts, radii, level === 0 ? 3 : mid ? level + 3 : level * 2 + 4, bark)
      if (level) {
        const handed = rand() < 0.5 ? 1 : -1
        for (let j = 0; j < 3; j++) {
          const parent = j === 0 ? 1 : between(0.46, 0.87)
          const start = curve.getPoint(parent)
          const yaw = j === 0 ? between(-0.81, 0.81) : handed * (j === 1 ? -1 : 1) * between(0.96, 2.34)
          const scale = j === 0 ? between(0.65, 0.81) : between(0.4, 0.62)
          fork(
            start,
            curve.getTangent(parent),
            angle + yaw,
            radius * scale,
            len * (0.48 + 0.32 * scale) * between(0.84, 1.14),
            level - 1,
          )
        }
      }
      if (level === 0 || (!bare && level === 1)) {
        const sprays = bare ? 1 : marsh ? 5 : 4
        for (let j = 0; j < sprays; j++) {
          const origin = curve.getPoint(between(0.28, 1))
          const spread = between(0.49, 1.22)
          const rise = marsh ? between(-2.91, -0.81) : between(-0.54, 0.95) * (flat ? 0.33 : 1)
          const v = polar(angle + j * 2.39996, spread, rise)
          const width = between(0.73, 1.43),
            tilt = between(-1.26, 1.26),
            amount = between(0.13, 0.92)
          // Long willow fronds hang across several neighbours. Stagger
          // three fans per fork and keep two in the middle distance. Draw
          // the random values first so that both levels share the same wood.
          if (marsh && j >= (mid ? 2 : 3)) continue
          if (mid && !bare && j === sprays - 1) continue
          spray(origin, v, width * (mid ? 1.14 : 1), spread * 0.23, tilt, amount)
        }
      }
      if (level === 2 && (rain || marsh)) {
        const u = detail() * 0.44 + 0.42
        const start = curve.getPoint(u)
        tendril(start, angle, detail() * 0.65 - 0.29, detail() * 1.97 - 1.06)
        if (detail() < 0.49) tendril(curve.getPoint(u - 0.13), angle - 0.74, 0.17, -0.68)
      }
    }
    for (let i = 0; i < 5; i++) {
      const h = i === 0 ? 1 : between(0.71, 0.98)
      const a = (tau * i) / 5 + between(-0.52, 0.52)
      fork(
        trunk.getPoint(h),
        trunk.getTangent(h),
        a,
        i === 0 ? 0.25 : between(0.116, 0.214),
        between(1.79, 2.77),
        3,
      )
    }
  }
  function palm() {
    const center = Array.from(
      { length: 17 },
      (_, i) => new T.Vector3(0.83 * Math.sin(i * 0.21), i * 0.454, 0),
    )
    stem.stem(
      center,
      center.map((_, i) => 0.231 - 0.005 * i),
      11,
      bark,
    )
    const top = center[16]
    // Raised annular scars and the remaining bases of old fronds.
    if (!mid)
      for (let i = 0; i < 62; i++) {
        const u = (15.99 * (i + 0.3)) / 62
        const k = Math.floor(u)
        const axis = center[k + 1].clone().sub(center[k]).normalize()
        const p = center[k].clone().lerp(center[k + 1], u - k)
        const r = 0.253 - 0.0058 * u
        const b = p.clone().addScaledVector(axis, -0.038)
        const c = p.clone().addScaledVector(axis, 0.03)
        stem.stem([b, p, c], [r * 0.85, r, r * 0.91], 10, bark.clone().multiplyScalar(1.37))
      }
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4
      const axis = polar(a, 0.49, -1)
      const c = top.clone().add(polar(a, 0.31 + 0.054 * Math.cos(a * 7), -0.18 - i * 0.039))
      bud(
        c,
        axis,
        new T.Vector3(0.142, 0.203, 0.118),
        new T.Color(i % 3 ? 0x877631 : 0x939434),
        0.083,
        mid ? 5 : 9,
      )
    }
    for (let i = 0; i < 53; i++) {
      const a = i * 2.39996,
        k = i / 53,
        d = polar(a, (1 - k * 0.38) * between(2.71, 4.56), k * 4.43 - 1.85)
      const mid = top.clone().addScaledVector(d, 0.51).addScaledVector(up, 1.09)
      stem.stem(
        [top, mid, top.clone().addScaledVector(d, 0.86).addScaledVector(up, 0.31)],
        [0.077, 0.036, 0.011],
        4,
        bark,
      )
      spray(top, d, between(1.3, 2.33), 1.15, between(-0.6, 0.6), 0.19 + k * 0.8)
    }
  }
  function mushroom() {
    for (let i = 0; i < 4; i++) {
      const root = polar(i * 2.39, i === 0 ? 0 : between(1.96, 2.91))
      const h = i === 0 ? 9.3 : between(3.4, 6.91)
      const top = root.clone().add(polar(1.33 * i, 0.74, h))
      const curve = new T.CubicBezierCurve3(
        root,
        root.clone().add(polar(1.33 * i + 0.63, 0.116, h * 0.4)),
        top.clone().add(polar(1.33 * i + 2.41, 0.61, -h * 0.36)),
        top,
      )
      const base = curve.getPoints(mid ? 5 : 12)
      const foot = h * 0.064
      const radii = base.map((_, k) => {
        const f = k / (base.length - 1)
        return foot * (0.32 + 0.7 * Math.exp(-f * 7) + 0.81 * f ** 8)
      })
      stem.stem(base, radii, mid ? 10 : 20, new T.Color(0xffedd0))
      const pigment = lower.clone().lerp(upper, 0.46 + 0.13 * i)
      const lamella = new T.Color(0xefba99)
      const spots = seedRandom(seed + 794 * i)
      const sides = mid ? 32 : 64,
        rings = mid ? 10 : 18
      const width = h * 0.282
      function point(a: number, f: number) {
        const scallop =
          1 + 0.043 * Math.sin(3 * a + i) + 0.025 * Math.cos(a * 7 + i) + 0.01 * Math.sin(13 * a)
        const radius = width * f * scallop
        const rise = width * 0.487 * Math.sqrt(Math.max(0, 1 - f * f))
        const tilt = width * (0.043 * Math.sin(a * 3) + 0.012 * Math.cos(11 * a)) * f
        return top.clone().add(polar(a, radius, rise + tilt))
      }
      for (let j = 0; j <= rings; j++) {
        const f = j / rings,
          ax = f * Math.PI
        const rim = f < 0.5
        for (let k = 0; k <= sides; k++) {
          const a = (tau * k) / sides
          const pos = point(a, Math.sin(ax))
          const angle = 2.3 * Math.sin(3 * a + i)
          const n = polar(a + 0.04 * angle, Math.sin(ax), 2 * Math.cos(ax)).normalize()
          const ribs = Math.cos(a * sides * 0.5)
          if (!rim)
            pos.y +=
              width *
                (0.252 * Math.cos(ax) +
                  0.029 * ribs * Math.sin(ax) * Math.min(1, Math.abs(Math.cos(ax)) * 5)) -
              0.487 * width * Math.abs(Math.cos(ax))
          const c = rim
            ? pigment
                .clone()
                .lerp(upper, f)
                .multiplyScalar(1 + 0.13 * Math.cos(6 * a))
            : lamella.clone().multiplyScalar(0.86 + 0.28 * ribs)
          const l = cap.vertex(pos, n, c, k / sides, f)
          if (j && k) cap.quad(l - sides - 2, l - 1, l, l - sides - 1)
        }
      }
      if (!mid)
        for (let k = 0; k < 31; k++) {
          const a = k * 2.399963,
            d = Math.sqrt(spots()) * 0.95
          const pos = point(a, d)
          const normal = polar(a, d * 0.49, Math.sqrt(1 - d * d)).normalize()
          const r = (0.012 + 0.064 * spots() ** 2) * width
          bud(pos, normal, new T.Vector3(r, r * 0.38, r * 0.91), new T.Color(0xf8dab3), 0.147, 7)
        }
    }
  }
  if (pine) conifer()
  else if (kind === 'palm') palm()
  else if (kind === 'mushroom') mushroom()
  else broadleaf()
  // The raised trees in the inlet are grafted onto full prop roots.
  if (!tidal)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.39996,
        l = between(0.51, 1.31)
      stem.stem(
        [
          new T.Vector3(0, 0.56, 0),
          polar(a, l * 0.38, 0.16),
          polar(a, l, -0.07),
          polar(a, l * 1.72, -0.47),
        ],
        [0.13, 0.117, 0.056, 0.023],
        5,
        bark,
      )
    }
  return { stem: stem.geometry(), leaves: green.geometry(), cap: cap.geometry() }
}
