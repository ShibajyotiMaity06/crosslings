import * as T from 'three'
import { W } from '../../shared/config'
import type { Explorer } from '../../shared/step'
import { outcrop } from '../wild/stone'
import { smooth } from '../wild/land'
import type { Surfaces } from '../wild/terrain'
import type { Land } from './landscape'
import type { View } from './world'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const tau = 2 * Math.PI
function add(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
const mat = (color: number) => new T.MeshStandardMaterial({ color })
function pitch(t: Surfaces) {
  const group = new T.Group()
  const canvas = new T.MeshStandardMaterial({
    map: t.sand,
    color: 0xffb05a,
    side: T.DoubleSide,
    roughness: 0.91,
    emissive: 0x6b240a,
  })
  const pole = new T.MeshStandardMaterial({ map: t.bark })
  const stripe = mat(0x27575b)
  for (const side of [-1, 1]) {
    const skin = new T.PlaneGeometry(1, 1, 28, 20)
    const pos = skin.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 0.5,
        z = pos.getY(i) * 3.24
      const fold = 0.038 * Math.sin(z * 14 + 0.5 * x) * Math.sin(x * 3.14)
      pos.setXYZ(
        i,
        side * (1.57 * x + fold),
        2.24 * (1 - x) - Math.sin(x * 3.14) * 0.147 + fold + 0.035 * z * z,
        z,
      )
    }
    skin.computeVertexNormals()
    add(group, skin, canvas)
    for (const z of [-1.57, 1.57]) {
      add(group, new T.CylinderGeometry(0.033, 0.045, 3.22, 9), pole, 0.71 * side, 1.22, z).rotation.z =
        side * 0.601
      add(group, new T.CylinderGeometry(0.009, 0.009, 3.1, 5), stripe, side * 1.61, 0.93, z).rotation.z =
        side * 0.917
    }
    add(group, new T.CylinderGeometry(0.059, 0.061, 3.35, 9), stripe, 1.51 * side, 0.09, 0).rotation.x =
      Math.PI / 2
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 2.22, 1.55, 1.45 * side, 0.04, 1.55, 0.74 * side, 0.1, 1.62], 3),
    )
    g.computeVertexNormals()
    const inner = mat(0xc18743)
    inner.side = T.DoubleSide
    add(group, g, inner)
  }
  const wall = new T.BufferGeometry()
  wall.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 2.22, -1.49, -1.54, 0.02, -1.49, 1.54, 0.02, -1.49], 3),
  )
  wall.computeVertexNormals()
  const inner = mat(0x4d2019)
  inner.side = T.DoubleSide
  add(group, wall, inner)
  add(group, new T.CylinderGeometry(0.051, 0.051, 3.72, 12), pole, 0, 2.28, 0).rotation.x = Math.PI / 2
  add(group, new RoundedBoxGeometry(2.91, 0.19, 3.3, 2, 0.08), mat(0x73352a), 0, 0, 0)
  add(group, new RoundedBoxGeometry(1.15, 0.18, 2.24, 4, 0.08), stripe, 0, 0.13, 0.35)
  const glow = new T.MeshBasicMaterial({ color: new T.Color(3.7, 1.16, 0.17) })
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.233
    add(group, new T.SphereGeometry(0.058, 8, 5), glow, x, 1.59 - 0.78 * Math.abs(x), 1.68)
  }
  return group
}
function pawTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#423829'
  for (const [x, y, r] of [
    [48, 62, 22],
    [19, 38, 10],
    [38, 23, 10],
    [59, 23, 10],
    [77, 38, 10],
  ]) {
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * 0.91, 0, 0, tau)
    ctx.fill()
  }
  return new T.CanvasTexture(c)
}
export function camp(scene: T.Scene, land: Land, t: Surfaces) {
  t.lantern.value.forEach((l) => (l.w = 0))
  const tent = pitch(t)
  const tents = Array.from({ length: W.partyLimit }, (_, i) => {
    const o = i ? tent.clone() : tent
    scene.add(o)
    return o
  })
  const fire = new T.Group()
  scene.add(fire)
  const flames = new T.Group()
  fire.add(flames)
  const rock = new T.MeshStandardMaterial({ map: t.rock }),
    log = new T.MeshStandardMaterial({ map: t.bark })
  const ember = new T.MeshBasicMaterial({ color: new T.Color(5, 0.85, 0.09) }),
    yellow = new T.MeshBasicMaterial({ color: new T.Color(6, 3, 0.36) })
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14
    const stone = add(fire, outcrop(i % 3, 1), rock, Math.sin(a) * 0.57, 0.06, Math.cos(a) * 0.57)
    stone.scale.set(0.18, 0.13, 0.18)
    stone.rotation.y = a
    if (i < 6) {
      const wood = add(fire, new T.CylinderGeometry(0.075, 0.11, 1.05, 10), log, 0, 0.14 + 0.03 * i, 0)
      wood.rotation.set(1.31, a, 0, 'YXZ')
    }
    const g = new T.SphereGeometry(1, 10, 9)
    const p = g.attributes.position
    for (let j = 0; j < p.count; j++) {
      const k = p.getY(j) * 0.5 + 0.5
      p.setXYZ(j, p.getX(j) * (1 - k) + k * k * 0.44, k * 2, p.getZ(j) * (1 - k))
    }
    add(flames, g, i % 2 ? ember : yellow, Math.sin(a) * 0.18, 0.14, Math.cos(a) * 0.18)
  }
  const bag = new T.Group()
  add(bag, new RoundedBoxGeometry(0.4, 0.39, 0.21, 4, 0.07), mat(0x774327))
  add(bag, new RoundedBoxGeometry(0.43, 0.2, 0.24, 3, 0.04), mat(0x995832), 0, 0.11, 0.02)
  add(bag, new RoundedBoxGeometry(0.075, 0.13, 0.027, 2, 0.01), mat(0xffc358), 0, 0.015, 0.16)
  scene.add(bag)
  const prints = new T.InstancedMesh(
    new T.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: pawTex(),
      transparent: true,
      opacity: 0.51,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    400,
  )
  prints.frustumCulled = false
  scene.add(prints)
  const o = new T.Object3D()
  const floaters = new T.Group()
  scene.add(floaters)
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(-0.6, 0.39, -0.21, 0.6, 0, 0.38)
  shape.bezierCurveTo(0.21, 0.6, 0.6, 0.39, 0, 0)
  for (let j = 0; j < 13; j++)
    add(
      floaters,
      new T.ExtrudeGeometry(shape, { depth: 0.05, bevelSize: 0.028, bevelThickness: 0.025 }),
      new T.MeshBasicMaterial({ color: new T.Color(3, 0.25, 0.41) }),
    )
  const glow = new T.PointLight(0xffab48, 0, 6)
  scene.add(glow)
  const wings = new T.Group(),
    flora = new T.Group()
  scene.add(wings, flora)
  const milk = mat(0xf4e5ca),
    leaves = mat(0x60923c),
    petal = mat(0xffabca)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const feather = add(
        wings,
        new T.SphereGeometry(1, 12, 8),
        milk,
        side * (0.28 + i * 0.039),
        0.05 + 0.08 * Math.sin(0.4 * i),
        i * 0.042,
      )
      feather.scale.set(0.06, 0.32 + 0.023 * i, 0.048)
      feather.rotation.set(0.45, 0, -side * (0.26 + i * 0.065))
    }
    for (let i = 0; i < 6; i++) {
      add(flora, new T.SphereGeometry(0.048, 8, 5), leaves, 0.19 * side, 0.01 * Math.sin(i), 0.08 * i)
      for (let k = 0; k < 5; k++)
        add(
          flora,
          new T.SphereGeometry(0.024, 7, 4),
          petal,
          side * (0.2 + 0.035 * Math.sin(k * 1.257)),
          0.047,
          0.08 * i + 0.035 * Math.cos(k * 1.257),
        )
    }
  }
  let floating = 0,
    oldCount = -1,
    oldTail: unknown
  return (p: Explorer, view: View, sec: number, y: number, yaw: number) => {
    const sleeping = p.phase === 'sleeping',
      packing = p.phase === 'packing',
      on = sleeping || packing
    const progress = packing ? 1 - Math.max(0, p.ready - Date.now()) / W.packing : 0
    const rising = sleeping ? smooth(0, 1.8, (Date.now() - p.stopped) / 1000) : 1
    const n = view.mode === 'group' ? Math.max(3, view.peers.length + 1) : 1
    tents.forEach((a, i) => {
      const other = view.peers[i - 1]
      a.visible = (on && i < n) || (!on && !!other && other.phase === 'sleeping')
      if (!a.visible) return
      const dx = on ? p.x + (i ? 4 * Math.sin((i * tau) / n) : 0.8) : other.x
      const dz = on ? p.z + (i ? 4 * Math.cos((i * tau) / n) - 2 : -2.42) : other.z - 2
      a.position.set(dx, Math.max(0, land.height(dx, dz)) - 0.055, dz)
      a.rotation.y = i ? Math.PI + (i * tau) / n : -0.32
      a.scale.set(
        1 - 0.84 * smooth(0.52, 0.8, progress),
        Math.max(0.02, rising * (1 - 0.94 * smooth(0.26, 0.66, progress))),
        1 - 0.88 * smooth(0.6, 0.86, progress),
      )
      if (progress > 0.87) a.visible = false
    })
    fire.visible =
      on ||
      view.emote === 'Story time' ||
      (view.mode !== 'solo' && view.peers.some((q) => q.phase === 'sleeping'))
    const x = p.x - 1.32,
      z = p.z - 0.13
    fire.position.set(x, Math.max(0.02, land.height(x, z)), z)
    fire.scale.setScalar(n > 1 ? 1.37 : 0.86)
    const intensity = rising * (1 - smooth(0.03, 0.28, progress))
    flames.scale.setScalar(intensity)
    flames.children.forEach((f, i) => {
      f.rotation.z = 0.18 * Math.sin(6 * sec + i)
      f.scale.set(
        0.26,
        0.27 + 0.15 * Math.sin(sec * 7 + i * 43) + 0.071 * Math.sin(11 * sec + i * 6),
        0.27,
      )
    })
    t.lantern.value[0].set(
      x,
      fire.position.y + 0.81,
      z,
      fire.visible ? (5 + 0.64 * Math.sin(sec * 17)) * intensity : 0,
    )
    t.lantern.value[1].set(
      p.x + 0.8,
      y + 1,
      p.z - 1.42,
      on ? 2.3 * (1 - smooth(0.45, 0.73, progress)) : 0,
    )
    const grab = smooth(0.79, 0.98, progress)
    bag.visible = on
    bag.position.set(p.x + 0.86 - 0.62 * grab, y + 0.21 + 0.46 * grab, p.z - 0.22 + 0.34 * grab)
    const heart = view.emote === 'Heart lantern' || view.emote === 'Cuddle'
    if (!heart) floating = sec
    floaters.visible = heart
    floaters.children.forEach((f, i) => {
      const d = sec - floating - i * 0.21
      f.visible = d > 0
      f.position.set(
        p.x + Math.sin(i * 2.2) * (1 + d * 0.32),
        y + 0.43 + d * 0.84,
        p.z - 0.78 + Math.cos(i) * 1.35,
      )
      f.rotation.y = view.yaw + 0.26 * Math.sin(sec + i)
    })
    glow.intensity = p.night >= W.light ? 3.4 : 0
    glow.position.set(p.x, y + 0.91, p.z)
    wings.visible = p.distance >= W.wings
    flora.visible = p.nature >= W.blooms
    for (const m of [wings, flora]) {
      m.position.set(p.x, y + (sleeping ? 0.64 : 0.97) * (p.animal === 1 ? 0.76 : 1), p.z)
      m.rotation.y = yaw
    }
    wings.rotation.x = 0.12 * Math.sin(5 * sec)
    if (oldCount === view.prints.length && oldTail === view.prints.at(-1)) return
    oldCount = view.prints.length
    oldTail = view.prints.at(-1)
    prints.count = 0
    for (let i = oldCount - 1; i >= 0 && prints.count < 400; i--) {
      const q = view.prints[i]
      if (Math.hypot(p.x - q.x, p.z - q.z) > 35) continue
      const offset = i % 2 ? 0.16 : -0.16,
        x = q.x + offset * Math.cos(q.yaw),
        z = q.z - offset * Math.sin(q.yaw)
      const h = land.height(x, z)
      if (h < 0) continue
      o.position.set(x, h + 0.039, z)
      o.rotation.set(
        (land.height(x, z - 0.3) - land.height(x, z + 0.3)) / 0.6,
        q.yaw,
        (land.height(x + 0.3, z) - land.height(x - 0.3, z)) / 0.6,
        'ZXY',
      )
      o.updateMatrix()
      prints.setMatrixAt(prints.count++, o.matrix)
    }
    prints.instanceMatrix.needsUpdate = true
  }
}
