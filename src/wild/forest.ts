import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { clamp, ground, noise, path, places, slope } from './land'
import { type Surfaces } from './terrain'
import { landforms } from './skerries'
import { outcrop, stoneMaterial } from './stone'
import { canopy, type Tree } from './canopy'
import { range as R } from '../../shared/config'
type Pose = {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  yaw: number
  pitch?: number
  roll?: number
  tint?: number
}
export function batch(
  scene: T.Scene,
  g: T.BufferGeometry,
  mat: T.Material,
  items: Pose[],
  shadows = true,
) {
  const m = new T.InstancedMesh(g, mat, items.length),
    obj = new T.Object3D(),
    col = new T.Color()
  items.forEach((p, i) => {
    obj.position.set(p.x, p.y, p.z)
    obj.rotation.set(p.pitch || 0, p.yaw, p.roll || 0, 'YXZ')
    obj.scale.set(p.sx, p.sy, p.sz)
    obj.updateMatrix()
    m.setMatrixAt(i, obj.matrix)
    if (p.tint) m.setColorAt(i, col.setHex(p.tint))
  })
  m.receiveShadow = m.castShadow = shadows
  scene.add(m)
  return m
}
export function forest(scene: T.Scene, t: Surfaces) {
  const rand = seedRandom(8799),
    stones: Pose[] = []
  const trees: Tree[] = []
  const rocks: { x: number; z: number; r: number; h: number }[] = []
  function tree(x: number, z: number, h: number) {
    const y = ground(x, z) - 0.55
    if (y < 1 || y > 171 + noise(x / 80, z / 80) * 30 || path(x, z) < 3.4 || slope(x, z) > 0.91) return
    if (places.some((p) => Math.hypot(x - p.x, z - p.z) < 6.5)) return
    const w = h * (0.28 + rand() * 0.18),
      yaw = rand() * Math.PI * 2
    const shade = 0.71 + rand() * 0.63,
      variant = Math.floor(rand() * 2)
    // Wind-sheared crowns along the exposed spit keep the spillway legible
    // from the lookout. Leave the trunk locations and collision widths intact.
    const exposed = (z - 217) ** 2 + (x + 18) ** 2 < 60
    const height = exposed
      ? 0.52
      : y > t.palette.canopy
        ? 0.31
        : t.region === 'Desert' || t.region === 'Volcano'
          ? 0.62
          : 1
    // Keep mushroom satellite stems out of nearby structures. The trunk
    // location and original physical radius are unchanged.
    const cluster =
      t.region === 'Mushroom' && places.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 19 ** 2) ? 0.72 : 1
    trees.push({ x, y, z, h: h * height, w: w * height * cluster, baseWidth: w, yaw, shade, variant })
  }
  // Irregular stands leave open meadows and a clear line down the first trail.
  for (let i = 0; i < 34800; i++) {
    const x = rand() * 1860 - 930,
      z = rand() * 1860 - 930
    if (Math.hypot(x, z) > 911 || noise(x * 0.022, z * 0.022) + rand() * 0.66 < 0.21) continue
    if (z < 304 && z > 235 && x > -(304 - z) * 0.84 - 5 && x < (304 - z) * 0.51 + 6) continue
    tree(x, z, 7 + rand() ** 1.4 * 22)
  }
  for (const [x, z, h] of [
    [-7, 298, 19],
    [-12, 285, 21],
    [-16, 289, 13],
    [9, 296, 19],
    [12, 291, 12],
    [15, 287, 24],
    [13, 279, 14],
    [-25, 267, 18],
    [-29, 264, 13],
    [8, 307, 16],
  ])
    tree(x, z, h)

  const branches = canopy(scene, t, trees, landforms(scene, t))
  function rock(x: number, z: number, size: number) {
    const y = ground(x, z)
    if (y < -2 || path(x, z) < size + 1.3 || places.some((p) => Math.hypot(x - p.x, z - p.z) < size + 3))
      return
    const h = size * (0.42 + rand() * 0.72)
    stones.push({
      x,
      y: y - h * 0.29,
      z,
      sx: size,
      sy: h,
      sz: size * (0.53 + rand() * 0.66),
      yaw: rand() * 6,
      pitch: rand() * 0.52,
      roll: rand() * 0.42,
      tint: rand() > 0.5 ? 0xbdb8a5 : 0xd4d1c3,
    })
    rocks.push({ x, z, r: size * 0.83, h: h * 0.8 })
  }
  for (let i = 0; i < 4100; i++) {
    const x = rand() * 1800 - 900,
      z = rand() * 1800 - 900
    rock(x, z, 0.4 + rand() ** 3 * 9)
  }
  for (let i = 0; i < 340; i++) {
    const x = rand() * 142 - 71,
      z = rand() * 129 + 212
    rock(x, z, 0.1 + rand() ** 4 * 2.9)
  }
  for (const [x, z, r] of [
    [-4, 297, 1.65],
    [4, 298, 1.3],
    [5, 296, 1.9],
    [8, 295, 2.6],
    [7, 298, 1.45],
    [-5, 299, 1.1],
    [-6, 294, 2.2],
  ])
    rock(x, z, r)

  const shade = t.shadeMap.image as HTMLCanvasElement
  const ctx = shade.getContext('2d')!
  const stamp = document.createElement('canvas')
  stamp.width = stamp.height = 96
  const ink = stamp.getContext('2d')!
  const radial = ink.createRadialGradient(48, 48, 0, 48, 48, 48)
  radial.addColorStop(0, '#000c')
  radial.addColorStop(0.43, '#0008')
  radial.addColorStop(0.77, '#0003')
  radial.addColorStop(1, '#0000')
  ink.fillStyle = radial
  ink.fillRect(0, 0, 96, 96)
  const factor = shade.width / (R.edge * 2)
  ctx.scale(factor, factor)
  ctx.translate(R.edge, R.edge)
  const angle = (t.palette.azimuth * Math.PI) / 180
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  for (const tr of trees) {
    const len = (tr.h * 0.74) / Math.tan(t.sunAngle.value),
      wid = tr.w * 1.23
    ctx.globalAlpha = 0.75
    ctx.drawImage(stamp, tr.x - wid, tr.z - wid, 2 * wid, 2 * wid)
    ctx.save()
    ctx.globalAlpha = 0.54
    ctx.translate(tr.x - dx * len * 0.58, tr.z + dz * len * 0.58)
    ctx.rotate(angle)
    ctx.drawImage(stamp, -wid * 0.69, -len * 0.51, wid * 1.38, len * 1.02)
    ctx.restore()
  }
  for (const r of rocks) {
    const w = r.r * 2.5
    ctx.globalAlpha = 0.93
    ctx.drawImage(stamp, r.x - w, r.z - w, w * 2, w * 2)
  }
  t.shadeMap.needsUpdate = true
  // Finely tessellate only nearby stone. The small shadow pass should not
  // submit every rock on the far side of the island.
  const rockMaterial = stoneMaterial(t)
  const far = batch(scene, outcrop(0, 0), rockMaterial, stones, false)
  function stoneBatch(variant: number, detail: number, shadow: boolean) {
    const mesh = new T.InstancedMesh(outcrop(variant, detail), rockMaterial, 144)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    mesh.name = shadow ? 'Boulders' : 'Talus'
    scene.add(mesh)
    return mesh
  }
  const close = [0, 1, 2].map((variant) => stoneBatch(variant, 5, true))
  const mid = [0, 1, 2].map((variant) => stoneBatch(variant, 2, false))
  const matrix = new T.Object3D(),
    tone = new T.Color()

  function rockDetail(x: number, z: number) {
    for (const m of [...close, ...mid]) m.count = 0
    far.count = 0
    for (const [i, v] of stones.entries()) {
      const m = close[i % 3],
        l = mid[i % 3]
      const d2 = (v.x - x) ** 2 + (v.z - z) ** 2
      // Keep the shadow casters around the camera and spend the rest of
      // the detail budget on rocks with a large projected silhouette.
      const near = d2 < Math.min(55, 17 + 5.4 * v.sx) ** 2 && m.count < m.instanceMatrix.count
      const medium = d2 < Math.min(286, 27 + 34 * v.sx) ** 2 && l.count < l.instanceMatrix.count
      // A sub-pixel rock is already represented by the baked contact
      // occlusion. Avoid drawing its complete mesh on the far shore.
      if (!near && !medium && d2 > Math.min(735, 130 + 113 * v.sx) ** 2) continue
      const lod = near ? m : medium ? l : far
      matrix.position.set(v.x, v.y, v.z)
      matrix.rotation.set(v.pitch || 0, v.yaw, v.roll || 0, 'YXZ')
      matrix.scale.set(v.sx, v.sy, v.sz)
      matrix.updateMatrix()
      lod.setMatrixAt(lod.count, matrix.matrix)
      lod.setColorAt(lod.count++, tone.setHex(v.tint || 0xffffff))
    }
    for (const m of [...close, ...mid, far]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
  }
  let obstacles: { x: number; z: number; r: number }[] = []
  function update(x: number, z: number) {
    rockDetail(x, z)
    obstacles = []
    for (const tr of trees)
      if (Math.abs(x - tr.x) < 48 && Math.abs(z - tr.z) < 48)
        obstacles.push({ x: tr.x, z: tr.z, r: 0.2 + tr.baseWidth * 0.038 })
    for (const r of rocks)
      if (r.h > 0.48 && Math.abs(x - r.x) < 55 && Math.abs(z - r.z) < 55) obstacles.push(r)
  }
  function collide(p: T.Vector3) {
    for (const b of obstacles) {
      const dx = p.x - b.x,
        dz = p.z - b.z
      if (dx * dx + dz * dz >= b.r * b.r) continue
      const d = Math.hypot(dx, dz) || 1
      p.x = b.x + (b.r * dx) / d
      p.z = b.z + (b.r * dz) / d
    }
  }
  return { update, canopy: branches.update, visible: branches.visible, collide, light: branches.light }
}
