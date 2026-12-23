import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Surface } from './branch'
import { noise, path, groundSampler } from './land'
import type { Surfaces } from './terrain'
import { outcrop } from './stone'

const point = (a: number, r: number, y = 0) => new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
const tau = Math.PI * 2,
  up = new T.Vector3(0, 1, 0)
const tint = (c: number) => new T.Color(c)
const earth = tint(0x664432)
const honey = tint(0xf6d890)
const bark = tint(0x986246)
const jade = tint(0x455929)
function leaf(
  b: Surface,
  root: T.Vector3,
  a: number,
  length: number,
  rise: number,
  width: number,
  c: T.Color,
) {
  const right = point(a + Math.PI * 0.5, 1)
  const curl = length * 0.21
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const n = point(a, (t - 0.5) * 0.87, 1).normalize()
    const q = root.clone().add(point(a, length * t, rise * t + Math.sin(t * Math.PI) * curl))
    const w = Math.pow(Math.sin(t * Math.PI), 0.79) * width
    const dye = c.clone().multiplyScalar(0.47 + t * 0.55)
    const p = b.vertex(q.clone().addScaledVector(right, -w), n, dye, 0, t)
    const crease = q.clone().addScaledVector(up, w * 0.29)
    b.vertex(crease, up, dye.clone().lerp(honey, 0.081), 0.5, t)
    b.vertex(q.clone().addScaledVector(right, w), n, dye.clone().multiplyScalar(0.76), 1, t)
    if (i) {
      b.quad(p - 3, p - 2, p + 1, p)
      b.quad(p - 2, p - 1, p + 2, p + 1)
    }
  }
}
function berry(b: Surface, p: T.Vector3, r: number, c: T.Color) {
  for (let i = 0; i <= 5; i++)
    for (let j = 0; j <= 8; j++) {
      const v = (Math.PI * i) / 5
      const n = point((j * tau) / 8, Math.sin(v), Math.cos(v))
      const q = p.clone().addScaledVector(n, r)
      q.y += r * (0.079 * n.y - 0.187 * Math.max(0, n.y) ** 8)
      const dye = c.clone().multiplyScalar(0.79 + 0.28 * n.y + 0.07 * Math.sin(j * 2.4 + 7 * p.y))
      const k = b.vertex(q, n, dye, 2 + j / 8, i / 5)
      if (i && j) b.quad(k - 10, k - 9, k, k - 1)
    }
}
// Fine scale plants occur in families. Hips and the underside of each leaf
// keep their own pigments when the whole patch bends with the wind.
function rosette(t: Surfaces) {
  const b = new Surface(),
    rand = seedRandom(486)
  const c = tint(t.palette.fern).multiplyScalar(0.84)
  const edge = tint(t.palette.tip)
  const dry = ['Desert', 'Ocean', 'Volcano'].includes(t.region)
  const frost = t.region === 'Snow'
  for (let j = 0; j < (dry ? 24 : 17); j++) {
    const q = j / (dry ? 24 : 17)
    const a = j * 2.3999
    const tone = c.clone().lerp(edge, q * 0.63)
    if (dry) tone.lerp(tint(0x709885), 0.44)
    const h = 0.14 + q * q * 0.78 + rand() * 0.15
    const r = (0.72 - q * 0.54) * (0.81 + rand() * 0.43)
    leaf(b, point(a, 0.026, -0.035), a, r, h, (dry ? 0.124 : 0.153) * (1 - q * 0.45), tone)
  }
  const flower = tint(frost ? 0xd4462b : t.palette.petal)
  for (let j = 0; j < 4; j++) {
    const a = j * 2.3999,
      p = point(a, rand() * 0.39, 0.72 + rand() * 0.37)
    b.stem(
      [point(a, 0, -0.047), p.clone().multiplyScalar(0.58).add(point(a, 0.105)), p],
      [0.025, 0.021, 0.008],
      4,
      dry ? bark : c,
    )
    for (let n = 0; n < 4; n++) {
      const q = p.clone().add(point((n * tau) / 4, 0.067, -0.043 * n))
      berry(b, q, 0.057, flower.clone().lerp(tint(0xc53919), 0.37))
    }
    leaf(b, p.clone().multiplyScalar(0.77), a - 1.96, 0.25, 0.073, 0.088, c)
  }
  return b.geometry()
}
function capCluster(t: Surfaces) {
  const b = new Surface(),
    rand = seedRandom(8935)
  const night = t.region === 'Mushroom' || t.region === 'Swamp'
  const cream = tint(0xf9deb0)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3999
    const h = i ? 0.41 + rand() * 0.42 : 1
    const base = point(a, i ? 0.32 : 0, -0.104)
    const crown = base.clone().add(point(a, 0.21 * h, h))
    b.stem(
      [base, base.clone().lerp(crown, 0.45).add(point(a, -0.114)), crown],
      [h * 0.081, h * 0.06, h * 0.073],
      7,
      cream,
    )
    const hue = tint(night ? 0xbb4768 : i ? 0xca4b2b : 0xb85d1e)
    const profiles = [
      [0.01, 0.246],
      [0.156, 0.216],
      [0.247, 0.14],
      [0.331, 0.035],
      [0.351, -0.015],
      [0.21, 0.001],
      [0.063, -0.061],
    ]
    for (const [j, [r, y]] of profiles.entries())
      for (let k = 0; k <= 15; k++) {
        const ang = (k * tau) / 15
        const q = crown.clone().add(point(ang, r * h, h * (y + 0.026 * Math.sin(ang * 3.0))))
        const normal = point(ang, Math.sin(j * 0.59), Math.cos(j * 0.59)).normalize()
        const color =
          j > 4
            ? cream.clone().multiplyScalar(k % 2 ? 0.66 : 0.79)
            : hue.clone().lerp(honey, j === 0 ? 0.46 : 0.12)
        const n = b.vertex(q, normal, color, 4 + k / 15, j / 6)
        if (j && k) b.quad(n - 17, n - 16, n, n - 1)
      }
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4
      const r = 0.21 * Math.sqrt(rand()),
        h1 = 0.25 - r * r * 2.3
      berry(b, crown.clone().add(point(a, r * h, h1 * h)), 0.029 * h, cream)
    }
  }
  return b.geometry()
}

function litter(t: Surfaces) {
  const b = new Surface(),
    rand = seedRandom(1905)
  const dry = t.region === 'Desert' || t.region === 'Ocean'
  const pink = t.region === 'Sky'
  for (let j = 0; j < 6; j++) {
    const a = rand() * tau,
      theta = j * 2.4
    const c = pink ? tint(0xffc3c1) : dry ? tint(0x956634) : [honey, earth, bark, jade, bark, earth][j]
    leaf(
      b,
      point(theta, 0.34 * rand(), 0),
      a,
      0.12 + rand() * 0.18,
      0.036 * rand(),
      pink ? 0.048 : 0.057,
      c,
    )
  }
  if (!pink) {
    const a = rand() * tau
    const end = point(a, 0.311, 0.062)
    b.stem([point(a, -0.263, 0.05), point(a, 0.085, 0.021), end], [0.021, 0.015, 0.011], 4, earth)
    b.stem(
      [point(a, 0.087, 0.021), end.clone().add(point(a + 1.5, 0.21, -0.037))],
      [0.014, 0.006],
      3,
      bark,
    )
  }
  return b.geometry()
}

function undergrowth(t: Surfaces) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    side: T.DoubleSide,
  })
  material.onBeforeCompile = (s) => {
    s.uniforms.tick = t.time
    s.uniforms.wind = t.wind
    s.uniforms.moisture = t.wetness
    s.uniforms.grains = { value: t.weather }
    const texture = 'varying vec2 plantUv;\n'
    s.vertexShader =
      texture +
      'uniform float tick,wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
     plantUv=uv;
     vec3 root=instanceMatrix[3].xyz;
     float distanceXZ=distance(cameraPosition.xz,root.xz);
     float fade=1.-smoothstep(10.,15.,distanceXZ);
     // A cap can fill the lens when the camera passes inches above the
     // ground. Ease out complete clusters, keeping the stalk and cap together.
     float low=1.-smoothstep(.77,1.63,cameraPosition.y-root.y);
     float approach=1.-smoothstep(.48,1.74,distanceXZ);
     transformed*=1.-.94*low*approach;
     transformed.y*=fade;
     transformed.xz+=vec2(.066,.027)*wind*sin(tick*1.83+root.x+root.z*.46)*position.y*position.y;
   `,
      )
    s.fragmentShader =
      texture +
      'uniform sampler2D grains;uniform float moisture;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal*=faceDirection;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     vec2 q=vec2(mod(plantUv.x,2.),plantUv.y);
     vec3 flecks=texture2D(grains,q*vec2(.63,.29)).rgb;
     float berry=step(1.5,plantUv.x)-step(3.5,plantUv.x);
     float fungi=step(3.5,plantUv.x);
     float leaf=1.-fungi-berry;
     float width=abs(q.x-.5);
     float aa=1.-smoothstep(.035,.3,fwidth(plantUv.x));
     float ribs=abs(fract(q.y*9.-width*(.91+.6*q.y))-.5);
     float thread=(1.-smoothstep(.0,.05,width))+.32*(1.-smoothstep(.0,.1,ribs));
     float seed=1.-smoothstep(.0,.138,q.y+.041*sin(5.*6.283*q.x));
     float powder=smoothstep(.71,.87,.85*flecks.y+.41*flecks.x);
     float gill=.5+.5*cos(q.x*226.1946+1.44*flecks.r);
     diffuseColor.rgb*=.79+flecks.r*.33+.41*leaf*thread*aa;
     diffuseColor.rgb*=1.-.64*berry*seed;
     diffuseColor.rgb+=vec3(.41,.27,.14)*powder*fungi;
     diffuseColor.rgb*=1.-.25*fungi*gill*smoothstep(.61,.8,q.y)*aa;
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(.73-.29*berry-.11*fungi-moisture*.34+.18*(flecks.b-.5),.19,.96);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+vec3(flecks-.5)*.18+vec3(.12,.0,.0)*leaf*thread*aa);',
        )
  }
  return material
}

export function groundCover(scene: T.Scene, t: Surfaces) {
  const surfaceHeight = groundSampler()
  const mat = undergrowth(t)
  function make(g: T.BufferGeometry, count: number, m: T.Material = mat) {
    const mesh = new T.InstancedMesh(g, m, count)
    mesh.receiveShadow = true
    mesh.layers.set(1)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const twigs = make(litter(t), 88),
    plants = make(rosette(t), 47),
    caps = make(capCluster(t), 24)
  const gravel = make(outcrop(110, 1), 390, new T.MeshStandardMaterial({ roughness: 0.93 }))
  const all = [twigs, plants, caps, gravel]
  const snow = t.region === 'Snow'
  const barren = t.region === 'Desert' || t.region === 'Volcano' || t.region === 'Ocean'
  const damp = t.region === 'Mushroom' || t.region === 'Swamp' || t.region === 'Jungle'
  const pebble = tint(t.palette.rockTint).multiplyScalar(0.47)
  const matrix = new T.Object3D()
  const shade = new T.Color()
  const spots: Array<[number, number]> = []
  for (let x = -13; x <= 13; x++)
    for (let z = -13; z <= 13; z++) if (x * x + z * z < 174) spots.push([x, z])
  spots.sort(([x, z], [u, v]) => x * x + z * z - u * u - v * v)
  function add(
    mesh: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    yaw: number,
    sx: number,
    sy: number,
    sz: number,
    c: T.Color,
  ) {
    if (mesh.count === mesh.instanceMatrix.count) return
    matrix.position.set(x, y, z)
    matrix.rotation.set(0, yaw, 0)
    matrix.scale.set(sx, sy, sz)
    matrix.updateMatrix()
    mesh.setMatrixAt(mesh.count, matrix.matrix)
    mesh.setColorAt(mesh.count++, c)
  }
  const patchBox = new T.Sphere()
  function update(x: number, z: number, frustum: T.Frustum) {
    for (const mesh of all) mesh.count = 0
    for (const [u, v] of spots) {
      const i = Math.floor(x) + u,
        j = Math.floor(z) + v
      const roll = seedRandom(i * 91786 + j * 163 + 3877)
      const px = i + roll(),
        pz = j + roll(),
        trail = path(px, pz)
      const rise = surfaceHeight(px, pz)
      if (rise < -0.08) continue
      patchBox.center.set(px, rise + 0.29, pz)
      patchBox.radius = 2.3 + 0.13 * Math.hypot(u, v)
      if (!frustum.intersectsSphere(patchBox)) continue
      const axis = tau * roll()
      const dry = rise > t.palette.canopy + 12
      const patch = noise(px * 0.32, pz * 0.32)
      const direction = roll()
      const slopeX = surfaceHeight(px + 0.32, pz) - rise,
        slopeZ = surfaceHeight(px, pz + 0.32) - rise
      const steep = Math.hypot(slopeX, slopeZ)
      const bright = 0.54 + 0.48 * roll()
      if (
        trail > 1.67 &&
        rise > 0.39 &&
        !dry &&
        steep < 0.235 &&
        direction < (barren ? 0.047 : 0.142) &&
        patch > -0.12
      ) {
        const fungi = (damp || (!barren && !snow)) && patch > 0.21 && roll() < (damp ? 0.71 : 0.37)
        const w = (fungi ? 0.13 : 0.28) + roll() * (fungi ? (damp ? 0.54 : 0.19) : 0.29)
        add(fungi ? caps : plants, px, rise - 0.019, pz, axis, w, w, w, shade.setScalar(bright))
      }
      if (steep < 0.058 && !dry && !snow && direction > 0.84 && trail < 3.7) {
        const w = 0.33 + roll() * 0.37
        add(twigs, px, rise + 0.009, pz, axis, w, w, w, shade.setScalar(bright))
      }
      const scree = trail < 2.31 || barren || dry || rise < 1.3
      if (direction > (scree ? 0.31 : 0.051)) continue
      const family = 1 + Math.floor(roll() * 4)
      for (let k = 0; k < family; k++) {
        const tx = px + 0.46 * (roll() - 0.5),
          tz = pz + 0.41 * (roll() - 0.5)
        const y = surfaceHeight(tx, tz)
        const w = 0.017 + roll() ** 3 * (trail < 0.92 ? 0.063 : 0.174)
        const h = w * (0.37 + roll() * 0.39)
        shade
          .copy(pebble)
          .lerp(snow ? tint(0xcce2ff) : earth, 0.19 + roll() * 0.49)
          .multiplyScalar(bright)
        add(gravel, tx, y - h * 0.31, tz, roll() * tau, w, h, w * (0.41 + roll() * 0.54), shade)
      }
    }
    for (const m of all) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
  }
  return { update }
}
