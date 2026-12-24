import * as T from 'three'
import { Surface } from './branch'
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const tau = 2 * Math.PI
export const spin = (a: number, r: number, y = 0) => vec(Math.cos(a) * r, y, Math.sin(a) * r)
const dye = (hex: number) => new T.Color(hex)
type Ring = [number, number, number, number, number?]
// A sweep along a smooth centreline with independent radii. The reference
// vector fixes the plane of the profile through tight bends in the casting.
export class Cast extends Surface {
  sweep(profile: Ring[], color: number, sides = 12, subdivide = 2, reference = vec(0, 0, 1)) {
    const centers = profile.map(([x, y, z]) => vec(x, y, z))
    const curve = new T.CatmullRomCurve3(centers)
    const n = (profile.length - 1) * subdivide
    const c = dye(color)
    let length = 0
    const prev = centers[0].clone()
    const get = (i: number, k: 3 | 4) => {
      const row = profile[Math.max(0, Math.min(profile.length - 1, i))]
      return row[k] ?? row[3]
    }
    function radius(i: number, k: 3 | 4) {
      const f = i / subdivide,
        j = Math.floor(f),
        t = f - j
      const a = get(j - 1, k),
        b = get(j, k),
        c = get(j + 1, k),
        d = get(j + 2, k)
      return Math.max(
        0.0001,
        b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))),
      )
    }
    let side = reference.clone()
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n),
        axis = curve.getTangent(i / n)
      const up = side.clone().cross(axis)
      if (up.lengthSq() < 0.0001)
        up.copy(Math.abs(axis.y) > 0.91 ? vec(1, 0, 0) : vec(0, 1, 0)).cross(axis)
      up.normalize()
      side = axis.clone().cross(up).normalize()
      const h = radius(i, 3),
        w = radius(i, 4)
      const along = Math.max(
        0.00001,
        curve.getPoint(Math.min((i + 1) / n, 1)).distanceTo(curve.getPoint(Math.max((i - 1) / n, 0))),
      )
      const dh = radius(Math.min(n, i + 1), 3) - radius(Math.max(i - 1, 0), 3)
      const dw = radius(Math.min(n, i + 1), 4) - radius(Math.max(i - 1, 0), 4)
      length += p.distanceTo(prev)
      prev.copy(p)
      for (let k = 0; k <= sides; k++) {
        const a = (k * tau) / sides,
          s = Math.sin(a),
          u = Math.cos(a)
        const q = p
          .clone()
          .addScaledVector(up, h * u)
          .addScaledVector(side, w * s)
        const norm = up
          .clone()
          .multiplyScalar(u / h)
          .addScaledVector(side, s / w)
        norm.addScaledVector(axis, -((dh * u * u) / h + (dw * s * s) / w) / along).normalize()
        const tint = c.clone().multiplyScalar(0.88 + 0.16 * norm.y + 0.036 * Math.sin(5 * a + i * 0.67))
        const id = this.vertex(q, norm, tint, k / sides, length)
        if (i && k) this.quad(id - sides - 2, id - sides - 1, id, id - 1)
      }
    }
  }
  ring(
    c: T.Vector3,
    x: T.Vector3,
    y: T.Vector3,
    r: number,
    w: number,
    col: number,
    count = 48,
    steps = 7,
  ) {
    const z = x.clone().cross(y).normalize()
    const color = dye(col)
    for (let j = 0; j <= count; j++) {
      const a = (j * tau) / count
      const radial = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a))
      const pt = c.clone().addScaledVector(radial, r)
      for (let k = 0; k <= steps; k++) {
        const normal = radial
          .clone()
          .multiplyScalar(Math.cos((k * tau) / steps))
          .addScaledVector(z, Math.sin((k * tau) / steps))
        const i = this.vertex(pt.clone().addScaledVector(normal, w), normal, color, k / steps, j / count)
        if (j && k) this.quad(i - steps - 2, i - 1, i, i - steps - 1)
      }
    }
  }
  ellipsoid(p: T.Vector3, rx: number, ry: number, rz: number, col: number, segments = 12) {
    const tint = dye(col),
      rings = Math.ceil(segments * 0.6)
    for (let j = 0; j <= rings; j++) {
      const angle = (Math.PI * j) / rings
      for (let i = 0; i <= segments; i++) {
        const normal = spin((i * tau) / segments, Math.sin(angle), Math.cos(angle))
        const q = vec(normal.x * rx, normal.y * ry, normal.z * rz).add(p)
        normal.set(normal.x / rx, normal.y / ry, normal.z / rz).normalize()
        const k = this.vertex(q, normal, tint, i / segments, j / rings)
        if (i && j) this.quad(k - segments - 2, k - 1, k, k - segments - 1)
      }
    }
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, color: number, taper = 1, sides = 7) {
    this.stem([a, b], [r, r * taper], sides, dye(color))
  }
}

// Bronze develops cool verdigris in its pits and brighter highlights along
// exposed ridges. A low angle sky reflection supplies the grazing light.
