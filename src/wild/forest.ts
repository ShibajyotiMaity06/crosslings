import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { clamp, ground, noise, path, places, slope } from './land'
import { type Surfaces } from './terrain'

function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return map
}
// Needle fans are drawn once and mipmapped, so individual boughs taper to a
// continuous silhouette on the other side of the lake.
function spruce(seed: number, limb = false) {
  const rand = seedRandom(seed)
  return paint(512, 1024, (c) => {
    function stroke(x: number, y: number, u: number, v: number, w: number, col: string) {
      c.beginPath()
      c.lineWidth = w
      c.strokeStyle = col
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
    }
    const twig = (
      x: number,
      y: number,
      angle: number,
      len: number,
      width: number,
      level: number,
      shade: number,
    ) => {
      const dx = Math.cos(angle) * len,
        dy = Math.sin(angle) * len
      const k = Math.round(shade)
      const ink = 'rgb(' + Math.floor(k * 0.82) + ',' + k + ',' + Math.floor(k * 0.65) + ')'
      stroke(x, y, x + dx, y + dy, width, level > 1 ? '#413c32' : ink)
      if (level === 0) return
      const n = level === 2 ? 19 : 9
      for (let j = 0; j < n; j++) {
        const t = (j + rand()) / n,
          side = j % 2 === 0 ? -1 : 1
        const a = angle + side * (0.28 + rand() * 0.8)
        const length = len * (0.14 + rand() * 0.28) * (1.23 - 0.84 * t)
        twig(
          x + dx * t,
          y + dy * t,
          a,
          length,
          Math.max(1, width * 0.51),
          level - 1,
          shade * (0.88 + rand() * 0.33),
        )
      }
    }
    if (limb) {
      stroke(255, 1024, 255, 80, 9, '#534631')
      for (let i = 0; i < 76; i++) {
        const y = 940 - i * 11.3
        twig(
          256,
          y,
          -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.45 + rand() * 0.73),
          (85 + rand() * 145) * (0.44 + (0.66 * y) / 900),
          6,
          2,
          70 + rand() * 55,
        )
      }
      return
    }
    stroke(256, 1024, 256, 230, 12, '#413a32')
    stroke(256, 880, 256, 26, 6, '#38382a')
    for (let i = 0; i < 187; i++) {
      const k = i / 187,
        y = 843 - k * 825 + rand() * 28,
        side = i % 2 === 0 ? -1 : 1
      const len = (1 - Math.pow(k, 1.9)) * (63 + rand() * 127) + 13
      const a = 0.04 + rand() * 0.69 - k * 0.34
      const l = side === 1 ? a : Math.PI - a
      twig(256, y, l, len, Math.min(7, len * 0.084), 2, (35 + rand() * 51) * (1 + k * 0.42))
    }
  })
}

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
function batch(scene: T.Scene, g: T.BufferGeometry, mat: T.Material, items: Pose[], shadows = true) {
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
    crowns: Pose[][] = [[], [], []],
    trunks: Pose[] = [],
    stones: Pose[] = []
  const trees: { x: number; y: number; z: number; h: number; w: number }[] = []
  const rocks: { x: number; z: number; r: number; h: number }[] = []
  function tree(x: number, z: number, h: number) {
    const y = ground(x, z) - 0.55
    if (y < 1 || y > 171 + noise(x / 80, z / 80) * 30 || path(x, z) < 3.4 || slope(x, z) > 0.91) return
    if (places.some((p) => Math.hypot(x - p.x, z - p.z) < 6.5)) return
    const w = h * (0.28 + rand() * 0.18),
      yaw = rand() * Math.PI
    trees.push({ x, y, z, h, w })
    const tone = [0xdedcc6, 0xfff4c9, 0xcddcb6, 0xacc7b5, 0xe8f3c0][Math.floor(rand() * 5)]
    const group = crowns[Math.floor(rand() * 3)]
    for (let i = 0; i < 2; i++)
      group.push({ x, y: y + h * 0.5, z, sx: w, sy: h, sz: 1, yaw: yaw + (i * Math.PI) / 2, tint: tone })
    trunks.push({ x, y: y + h * 0.39, z, sx: w * 0.046, sy: h * 0.82, sz: w * 0.046, yaw })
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
  const plane = new T.PlaneGeometry()
  const sprites = crowns.map((list, i) => {
    const m = new T.MeshBasicMaterial({
      map: spruce(124 + i * 52),
      side: T.DoubleSide,
      alphaTest: 0.34,
      forceSinglePass: true,
    })
    const mesh = batch(scene, plane, m, list, false)
    mesh.castShadow = true
    return mesh
  })
  const trunkGeo = new T.CylinderGeometry(0.27, 1, 1, 6)
  const uv = trunkGeo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 6)
  batch(scene, trunkGeo, new T.MeshLambertMaterial({ map: t.bark }), trunks)
  const boughTexture = spruce(371, true)
  const boughMat = new T.MeshLambertMaterial({
    map: boughTexture,
    side: T.DoubleSide,
    alphaTest: 0.42,
    color: 0xc1c69b,
  })
  const boughs = new T.InstancedMesh(plane, boughMat, 6000)
  boughs.castShadow = true
  scene.add(boughs)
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
  const geo = new T.DodecahedronGeometry(1, 1)
  const verts = geo.getAttribute('position')
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i),
      y = verts.getY(i),
      z = verts.getZ(i)
    const f = 1 + noise(2 * x + z, y * 3 + x) * 0.15
    verts.setXYZ(i, x * f, y * f, z * f)
  }
  geo.computeVertexNormals()
  batch(scene, geo, new T.MeshLambertMaterial({ map: t.rock }), stones)
  let obstacles: { x: number; z: number; r: number }[] = []
  function update(x: number, z: number) {
    const lrand = seedRandom(381),
      dummy = new T.Object3D()
    let n = 0
    obstacles = []
    for (const tr of trees) {
      if (Math.abs(x - tr.x) > 48 || Math.abs(z - tr.z) > 48) continue
      obstacles.push({ x: tr.x, z: tr.z, r: 0.2 + tr.w * 0.038 })
      for (let i = 0; i < 62 && n < boughs.instanceMatrix.count; i++) {
        const k = i / 62,
          l = (1 - k * 0.84) * tr.w * (0.37 + lrand() * 0.29),
          a = i * 2.39996
        const pitch = 1.64 + 0.42 * lrand() - 0.58 * k
        dummy.rotation.set(pitch, a, 0, 'YXZ')
        dummy.position.set(tr.x, tr.y + tr.h * (0.225 + 0.716 * k), tr.z)
        dummy.scale.set(l * 0.64, l, 1)
        dummy.translateY(0.5 * l)
        dummy.updateMatrix()
        boughs.setMatrixAt(n++, dummy.matrix)
      }
    }
    boughs.count = n
    boughs.instanceMatrix.needsUpdate = true
    boughs.computeBoundingSphere()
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
  function light(f: number) {
    for (const m of sprites)
      m.material instanceof T.MeshBasicMaterial && m.material.color.setScalar(1 - 0.73 * f)
  }
  return { update, collide, light }
}

// Each clump has curved tapered blades and seed heads. The tips sway in the
// same wind field in world space across neighbouring patches.
export function meadow(scene: T.Scene) {
  const wind = { value: 0 },
    tint = { value: new T.Color(0xffffff) }
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind
    s.uniforms.grassTint = tint
    s.vertexShader =
      'uniform float wind; uniform vec3 grassTint;\n' +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\nobjectNormal=vec3(0.,1.,0.);',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
   vec3 center=instanceMatrix[3].xyz;
   float gust=sin(wind*1.15+center.x*.78+center.z*.52)+.5*sin(center.z*1.7+center.x-wind*2.3);
   transformed.x+=gust*position.y*position.y*.19;
   vColor.rgb*=grassTint;
  `,
        )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;',
    )
  }
  const rand = seedRandom(1234)
  const coords: number[] = [],
    colors: number[] = []
  function v(x: number, y: number, z: number, c: T.Color) {
    coords.push(x, y, z)
    colors.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < 26; i++) {
    const a = rand() * 6.28,
      k = Math.cos(a),
      s = Math.sin(a),
      h = rand() * 0.68 + 0.32
    const x = k * rand() * 0.64,
      z = s * rand() * 0.64,
      w = 0.017 + rand() * 0.038
    const d = 0.17 + rand() * 0.57
    const dark = new T.Color(0x252613),
      tip = new T.Color(rand() < 0.31 ? 0xdcc570 : 0xa6b454).multiplyScalar(0.66 + rand() * 0.59)
    const mid = tip.clone().multiplyScalar(0.59)
    const mx = x + k * d * 0.37,
      mz = z + s * d * 0.37
    v(x - s * w, -0.17, z + k * w, dark)
    v(x + s * w, -0.17, z - k * w, dark)
    v(mx - s * w * 0.68, h * 0.61, mz + k * w * 0.68, mid)
    v(x + s * w, -0.17, z - k * w, dark)
    v(mx + s * w * 0.68, h * 0.61, mz - k * w * 0.68, mid)
    v(mx - s * w * 0.68, h * 0.61, mz + k * w * 0.68, mid)
    v(mx - s * w * 0.68, h * 0.61, mz + k * w * 0.68, mid)
    v(mx + s * w * 0.68, h * 0.61, mz - k * w * 0.68, mid)
    v(x + k * d, h, z + s * d, tip)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const blades = new T.InstancedMesh(geo, m, 8800)
  blades.receiveShadow = true
  scene.add(blades)
  const stalk = new T.CylinderGeometry(0.012, 0.016, 1, 4)
  const flower = new T.IcosahedronGeometry(1, 0)
  const seeds = new T.InstancedMesh(flower, new T.MeshLambertMaterial(), 1600)
  const stems = new T.InstancedMesh(stalk, new T.MeshLambertMaterial({ color: 0x79804c }), 1600)
  scene.add(seeds, stems)
  const o = new T.Object3D(),
    color = new T.Color()
  let gx = -1e4,
    gz = -1e4
  return {
    wind,
    tint,
    update(x: number, z: number) {
      if (Math.hypot(gx - x, gz - z) < 5) return
      gx = x
      gz = z
      let i = 0,
        f = 0
      for (let u = Math.floor(x) - 26; u <= x + 26; u++)
        for (let v = Math.floor(z) - 26; v <= z + 26; v++) {
          const d = (u - x) ** 2 + (v - z) ** 2
          if (d > 650) continue
          const roll = seedRandom(7207 * u + v + 6548)
          const patch = noise(u * 0.22, v * 0.22),
            n = d < 125 ? 10 : d < 345 ? 4 : 2
          for (let j = 0; j < n && i < blades.instanceMatrix.count; j++) {
            const px = u + roll(),
              pz = v + roll(),
              y = ground(px, pz)
            if (y < 1.3 || y > 181) continue
            const trail = clamp((path(px, pz) - 0.9 - roll() * 0.92) * 0.84)
            if (trail < 0.08) continue
            const h = (0.27 + roll() * 0.31 + patch * 0.21) * trail
            const w = (0.28 + roll() * 0.31) * (d < 125 ? 1 : 1.42) * trail
            o.position.set(px, y - 0.035, pz)
            o.rotation.set(0, roll() * 6.28, 0)
            o.scale.set(w, h, w)
            o.updateMatrix()
            blades.setMatrixAt(i, o.matrix)
            blades.setColorAt(i++, color.setScalar(0.57 + roll() * 0.5))
            if (roll() < 0.071 && patch > 0.02 && f < seeds.instanceMatrix.count) {
              const top = h * (1.13 + roll() * 0.41)
              o.position.y = y + top * 0.5
              o.scale.set(0.4, top, 0.4)
              o.updateMatrix()
              stems.setMatrixAt(f, o.matrix)
              o.position.y = y + top
              const lilac = patch > 0.48
              o.scale.set(0.035, lilac ? 0.086 : 0.023, 0.039)
              o.updateMatrix()
              seeds.setMatrixAt(f, o.matrix)
              seeds.setColorAt(f++, color.setHex(lilac ? 0xad89d1 : roll() < 0.6 ? 0xffe3a1 : 0xffb53e))
            }
          }
        }
      for (const mesh of [blades, seeds, stems]) {
        mesh.count = mesh === blades ? i : f
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        mesh.computeBoundingSphere()
      }
    },
  }
}
