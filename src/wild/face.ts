import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Surface } from './branch'
import { clamp, mix, smooth } from './land'
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const tau = Math.PI * 2
const delta = (x: number, y: number, a: number, b: number) => Math.exp(-((x / a) ** 2 + (y / b) ** 2))
const dark = new T.Color(0x0d0807)
const black = new T.Color(0x090709)
const copper = new T.Color(0x73412a)
const flax = new T.Color(0xf7d8aa)
function attach(group: T.Object3D, surface: Surface, material: T.Material) {
  const mesh = new T.Mesh(surface.geometry(), material)
  mesh.receiveShadow = true
  mesh.castShadow = false
  group.add(mesh)
}
// Fit the exposed part of the eye to the eyelids. A small convex rise in
// the cornea gives each catchlight a different travel as the head turns.
export function eye(head: T.Group, side: number, pigment: number) {
  const socket = new T.Group()
  head.add(socket)
  socket.position.set(0.1102 * side, 0.0375, -0.2081)
  socket.rotation.order = 'YXZ'
  socket.rotation.y = -side * 0.894
  socket.rotation.x = 0.402
  socket.rotation.z = 0.091 * side
  socket.scale.set(1.09, 1, 1.09)
  const iris = new T.Color([0xe2973b, 0x94b383, 0x86b7cc, 0xe7b251, 0xb49cca][pigment])
  const b = new Surface(),
    lid = new Surface()
  const darkRim = new T.Color(0x26170f)
  for (let j = 0; j <= 18; j++)
    for (let i = 0; i <= 52; i++) {
      const a = (i * tau) / 52,
        r = j / 18,
        x = r * Math.cos(a),
        y = r * Math.sin(a)
      const h = y * (1 - 0.37 * x * x)
      const u = x + 0.036 * side,
        v = h - 0.041
      const k = Math.hypot(u * 1.22, v * 0.83)
      const pupil = Math.hypot(u * 1.91, v * 1.18)
      const phase = Math.atan2(v, u)
      const glow = 0.592 - 0.49 * y + 0.13 * Math.sin(phase * 36) + 0.14 * Math.cos(phase * 23 + k)
      const tint = iris.clone().multiplyScalar(glow)
      tint.lerp(dark, smooth(0.81, 1.06, k) * 0.99)
      tint.lerp(black, 1 - smooth(0.82, 1.03, pupil))
      tint.lerp(dark, smooth(0.77, 1, r) * 0.93)
      tint.lerp(new T.Color(0x81a8b5), 0.14 * delta(x, y - 0.45, 0.96, 0.23))
      const q = V(x * 0.031, h * 0.0213, -0.0028 - 0.006 * (1 - r * r))
      const n = V(x * 0.79, h * 1.32, -1).normalize()
      const index = b.vertex(q, n, tint, u, v)
      if (i && j) b.quad(index - 54, index - 53, index, index - 1)
    }
  const gloss = new T.MeshStandardMaterial({
    roughness: 0.36,
    metalness: 0.01,
    vertexColors: true,
    side: T.DoubleSide,
  })
  gloss.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 reflected=reflect(-normalize(vViewPosition),normal);
    vec3 key=normalize(vec3(-.52,.63,.43));
    float highlight=pow(max(.0,dot(key,reflected)),41.);
    float fill=pow(max(.0,dot(normalize(vec3(.59,.13,.79)),reflected)),116.);
    outgoingLight=min(vec3(.62),outgoingLight);
    outgoingLight+=vec3(3.89,3.78,3.41)*highlight+vec3(.24,.49,.58)*fill;
    outgoingLight+=vec3(.019,.033,.041)*smoothstep(.27,.61,reflected.y);
    outgoingLight+=diffuseColor.rgb*.23;
    #include <opaque_fragment>
   `,
    )
  }
  attach(socket, b, gloss)
  for (let j = 0; j < 5; j++)
    for (let i = 0; i <= 52; i++) {
      const a = (i * tau) / 52,
        x = Math.cos(a),
        y = Math.sin(a)
      const t = j / 4,
        h = y * (1 - 0.37 * x * x)
      const q = V(
        x * (0.029 + t * 0.019),
        h * (0.0198 + t * (h > 0 ? 0.015 : 0.014)),
        -0.0032 - 0.0037 * Math.sin(t * Math.PI) + 0.021 * t * t,
      )
      const n = V(x * 0.46, h * 0.69, -1).normalize()
      const c =
        j <= 1 ? black : j === 2 ? darkRim : copper.clone().lerp(flax, smooth(0.62, 0.98, y) * t * 0.046)
      const index = lid.vertex(q, n, c, x, y)
      if (i && j) lid.quad(index - 54, index - 53, index, index - 1)
    }
  attach(
    socket,
    lid,
    new T.MeshStandardMaterial({ roughness: 0.88, vertexColors: true, side: T.DoubleSide }),
  )
  return socket
}
// A pinched nasal pad and two recessed nares. Procedural pigment breaks up
// the wet surface without another texture allocation on the device.
export function snout(head: T.Group) {
  const b = new Surface(),
    rand = seedRandom(619)
  const soot = new T.Color(0x2e2623)
  for (let j = 0; j <= 30; j++)
    for (let i = 0; i <= 52; i++) {
      const a = (i * tau) / 52,
        k = (j / 30 - 0.5) * Math.PI
      const y = Math.sin(k),
        x = Math.cos(k) * Math.sin(a),
        z = -Math.cos(k) * Math.cos(a)
      const nostril = delta(Math.abs(x) - 0.54, y - 0.17, 0.23, 0.28) * smooth(0.12, 0.62, -z)
      const groove = delta(x, y + 0.57, 0.072, 0.53) * smooth(0.15, 0.46, -z)
      const q = V(
        x * 0.046 * (1 + 0.29 * y),
        -0.055 + 0.031 * y,
        -0.39 + 0.038 * z + 0.012 * nostril + 0.003 * groove,
      )
      const c = soot
        .clone()
        .multiplyScalar((0.59 + 0.55 * rand()) * (1 - nostril * 0.99) * (1 - 0.77 * groove))
      c.lerp(black, smooth(0.23, 0.58, nostril))
      const index = b.vertex(q, V(x, y, z).normalize(), c, x, y)
      if (i && j) b.quad(index - 54, index - 1, index, index - 53)
    }
  const g = b.geometry()
  g.computeVertexNormals()
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, side: T.DoubleSide }),
  )
  m.receiveShadow = true
  head.add(m)
}
// Downy hairs sprout around the folded inner edge and arc towards the
// hollow of the ear. Each strand has a shaded root and a light distal end.
export function earLining(ear: T.Group, h: number, side: number) {
  const b = new Surface(),
    rand = seedRandom(390 + side)
  const cocoa = new T.Color(0x7d493c)
  const drift = new T.Color(0xd6ac81)
  for (let i = 0; i < 910; i++) {
    const t = rand() * 0.61 + 0.054
    const sign = rand() > 0.5 ? -1 : 1
    const edge = 0.062 * (1 - t * 0.91)
    const u = sign * edge * (0.59 + rand() * 0.61)
    const p = V(u, h * t, -0.034 * (1 - t * 0.71) - rand() * 0.012)
    const len = (0.052 - 0.051 * t) * (0.43 + rand() * 0.65)
    const q = p.clone().add(V(-u * 0.52 * rand(), len, -len * (0.22 + 0.48 * rand())))
    const n = V(-u * 5, 0.38, -1).normalize()
    const c = cocoa.clone().lerp(drift, clamp(1 - t * 1.74 + 0.28 * rand()))
    const k = b.vertex(p, n, c, 0, 0)
    b.vertex(p.clone().add(V(0.0012 + rand() * 0.002, 0.004, 0)), n, c, 0, 1)
    b.vertex(
      q,
      n,
      c
        .clone()
        .lerp(flax, 0.32 + 0.48 * rand())
        .multiplyScalar(mix(0.54, 1.4, rand())),
      1,
      1,
    )
    b.index.push(k, k + 1, k + 2)
  }
  attach(ear, b, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
}
