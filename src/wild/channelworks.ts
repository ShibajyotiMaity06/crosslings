import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Cast, bronze, vec, spin, tau } from './artisan'
import { climber, lampGlass, cloth } from './glass'
import type { World } from './world'

type Footing = (index: number) => T.Vector3
type Local = (x: number, y: number, z: number) => T.Vector3

// The two lantern houses mark the breach from the far bank. Use one
// collection of meshes for all copperwork, glass, banners and creepers.
export function channelWorks(w: World, footing: Footing) {
  const alloy = new Cast(),
    glass = new Cast(),
    textile = new Cast(),
    foliage = new Cast()
  const rand = seedRandom(54407)
  const copper = 0xc59359,
    brass = 0xf7c468,
    blue = 0x487775
  const local = (i: number): Local => {
    const dir = footing(i + 1)
        .sub(footing(i - 1))
        .normalize(),
      front = vec(-dir.z, 0, dir.x)
    const p = footing(i)
    return (x, y, z) => p.clone().addScaledVector(dir, x).addScaledVector(front, z).setY(y)
  }
  function profile(at: T.Vector3, loft: [number, number, number][], n = 16) {
    for (let j = 0; j < loft.length; j++) {
      const [r, h, tint] = loft[j],
        c = new T.Color(tint)
      const [r0, h0] = loft[Math.max(0, j - 1)]
      const [r1, h1] = loft[Math.min(loft.length - 1, j + 1)]
      for (let k = 0; k <= n; k++) {
        const a = (tau * k) / n
        const normal = spin(a, h1 - h0, r0 - r1).normalize()
        const id = alloy.vertex(at.clone().add(spin(a, r, h)), normal, c, k / n, h)
        if (k && j) alloy.quad(id - n - 2, id - 1, id, id - n - 1)
      }
    }
  }
  function lantern(at: T.Vector3, s: number) {
    const center = at.clone().add(vec(0, s * 0.79, 0))
    glass.ellipsoid(center, s * 0.49, s * 0.83, s * 0.49, 0xffe8a9, 12)
    w.maps.lamps.push({ position: center, size: 1.22 * s })
    profile(
      at,
      [
        [0.12 * s, -0.26 * s, blue],
        [0.67 * s, 0, copper],
        [0.64 * s, 0.19 * s, brass],
        [0.31 * s, 0.27 * s, copper],
        [0.28 * s, 1.34 * s, copper],
        [0.73 * s, 1.51 * s, brass],
        [0.4 * s, 1.6 * s, blue],
        [0.1 * s, 1.96 * s, copper],
        [0.012 * s, 2.29 * s, brass],
      ],
      10,
    )
    for (let j = 0; j < 5; j++) {
      const foot = at.clone().add(spin((tau * j) / 5, 0.48 * s, 0.07 * s))
      alloy.rod(foot, foot.clone().add(vec(0, s * 1.49, 0)), 0.048 * s, copper, 1, 4)
    }
  }
  function crown(i: number, s: number) {
    const point = local(i)
    const center = point(0, 61.15, 0)
    const at = (a: number, r: number, h: number) => center.clone().add(spin(a, r * s, h * s))
    const roof: [number, number, number][] = [
      [0.01, -1.2, blue],
      [4.74, 0.01, blue],
      [5.01, 0.42, brass],
      [4.16, 0.84, copper],
      [3.96, 1.23, blue],
      [3.91, 1.58, brass],
      [0.1, 1.59, blue],
      [0.1, 7.77, blue],
      [4.56, 7.95, copper],
      [5.06, 8.63, blue],
      [5.93, 8.96, brass],
      [5.12, 9.05, copper],
      [4.68, 9.52, blue],
      [4.07, 10.37, blue],
      [3.85, 11.59, blue],
      [3.28, 12.66, blue],
      [2.1, 13.64, blue],
      [1.09, 14.55, blue],
      [0.87, 15.22, brass],
      [0.46, 15.34, blue],
      [0.24, 16.51, copper],
      [0.018, 20.3, brass],
    ]
    profile(
      center,
      roof.map(([r, h, c]) => [r * s, h * s, c]),
      24,
    )
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10
      alloy.rod(at(a, 3.56, 1.4), at(a, 3.56, 8.4), 0.253 * s, copper, 0.81, 7)
      alloy.rod(at(a, 3.56, 6.37), at(a, 4.86, 8.56), 0.19 * s, brass, 0.44, 5)
      for (let l = 11; l < 18; l++) {
        const [r, h] = roof[l],
          [r1, h1] = roof[l + 1]
        alloy.rod(at(a, r + 0.027, h), at(a, r1 + 0.027, h1), 0.094 * s, brass, 0.92, 4)
      }
      if (j % 2 === 1) lantern(at(a, 4.11, 1.29), 0.6 * s)
    }
    alloy.ellipsoid(at(0, 0, 16.23), 0.57 * s, 0.72 * s, 0.57 * s, brass)
    lantern(at(0, 0, 1.7), 3.5 * s)
  }
  function curtain(p: Local, y: number, width: number, h: number, drop: number, ink: number) {
    const a = p(-width * 0.71, y, drop),
      b = p(width * 0.71, y, drop)
    alloy.rod(a, b, 0.146, copper, 1)
    for (const sign of [-1, 1]) {
      const end = sign === 1 ? b : a
      alloy.ellipsoid(end, 0.24, 0.24, 0.24, brass, 8)
      alloy.rod(end, p(sign * 1.1, y - 1.62, drop - 1.97), 0.12, copper, 1.13, 5)
    }
    const normal = p(0, 0, 1).sub(p(0, 0, 0))
    for (let j = 0; j <= 18; j++) {
      for (let k = 0; k <= 10; k++) {
        const u = k / 10,
          v = j / 18
        const pleat = Math.sin(18.2 * u + 2.12 * v) + 0.66 * Math.cos(29 * u - 4.59 * v)
        const cut = 0.46 * Math.abs(u - 0.5) * Math.pow(v, 8)
        const pt = p((u - 0.5) * width, y - (v - cut) * h, drop + 0.28 * pleat + 0.31 * v)
        const tone = new T.Color(ink).multiplyScalar(1 + 0.17 * pleat)
        const id = textile.vertex(pt, normal, tone, u, v)
        if (k && j) textile.quad(id - 12, id - 1, id, id - 11)
      }
    }
  }
  function hang(x: number, y: number, z: number, length: number) {
    const bend = rand() * 3.2
    const n = Math.floor(length * 1.94)
    const twig = (t: number) =>
      vec(
        x + Math.sin(t * 10 + bend) * 0.46 + t * bend * 0.54,
        y - t * length,
        z + 0.39 * Math.sin(14 * t + bend),
      )
    let prev = twig(0)
    const tone = w.maps.palette.leaves
    for (let k = 0; k < n; k++) {
      const t = (k + 1) / n
      const bud = twig(t)
      foliage.rod(prev, bud, 0.081, tone, 0.82, 3)
      prev = bud
      for (let j = 0; j < 4; j++) {
        const a = j * 1.57 + 2.399 * k
        const l = (0.34 + 0.79 * rand()) * (1.1 - 0.58 * t)
        const end = bud.clone().add(spin(a, l, -0.34 * l - rand() * 0.81))
        const mid = bud.clone().lerp(end, 0.46)
        mid.y += 0.25
        const normal = spin(a, 0.7, 0.7).normalize()
        const c = new T.Color(tone).lerp(new T.Color(w.maps.palette.leafLight), 0.15 + 0.77 * rand())
        const b = foliage.vertex(bud, normal, c, 0.5, 0)
        foliage.vertex(mid.clone().add(spin(a + 1.57, 0.56 * l)), normal, c, 1, 0.43)
        foliage.vertex(end, normal, c, 0.5, 1)
        foliage.vertex(mid.clone().add(spin(a - 1.57, 0.56 * l)), normal, c, 0, 0.43)
        foliage.quad(b, b + 1, b + 2, b + 3)
      }
    }
  }
  crown(3, 0.83)
  crown(6, 1.21)
  for (let i = 2; i <= 7; i++) {
    const p = local(i)
    if (i !== 3 && i !== 6) lantern(p(0, 62.76, 4.2), 1.5)
    lantern(p(0, 46.38, 6.15), 1.06)
    if (i === 4 || i === 5 || i === 7)
      curtain(p, 43.4, 3.85, i === 7 ? 15.5 : 11.86, 6.7, i === 5 ? 0x9b3641 : 0x186573)
    const next = footing(i + 1)
    if (i === 4) continue
    const dir = next.clone().sub(footing(i)).normalize()
    for (const u of [0.15, 0.47, 0.79]) {
      const q = footing(i).lerp(next, u)
      lantern(q.add(vec(-dir.z * 3.5, 61.81, dir.x * 3.5)), 0.88)
    }
    if (w.biome === 'Desert') continue
    for (let j = 0; j < 9; j++) {
      const t = 0.02 + rand() * 0.94
      const high = rand() > 0.5
      const q = footing(i).lerp(next, t),
        d = high ? 4.29 : 4.71
      hang(q.x - dir.z * d, high ? 61.61 : 47.86, q.z + dir.x * d, 2.22 + rand() ** 2 * 15)
    }
  }
  for (const [geometry, material, name] of [
    [alloy, bronze(w.maps), 'Copper lantern houses'],
    [glass, lampGlass(w.maps), 'Pilot lights'],
    [foliage, climber(w.maps), 'Hanging gardens'],
    [textile, cloth(w.maps), 'Channel flags'],
  ] as const) {
    if (!geometry.index.length) continue
    const mesh = new T.Mesh(geometry.geometry(), material)
    mesh.name = name
    w.scene.add(mesh)
  }
}
