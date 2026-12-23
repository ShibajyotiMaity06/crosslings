import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Surface } from './branch'
import { ground } from './land'
import type { Region } from './palette'

const up = new T.Vector3(0, 1, 0)
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const tau = 2 * Math.PI
function silhouette(seabird: boolean) {
  const b = new Surface()
  const mantle = new T.Color(seabird ? 0x849eae : 0x473e34)
  const pale = new T.Color(seabird ? 0xf8f7e7 : 0xb58d5e)
  const dark = new T.Color(0x292734)
  const bill = new T.Color(seabird ? 0xfdb952 : 0xcd8849)

  // The keel, neck and crown share cross sections. The folded feather ends
  // have individual tips and overlap in the direction of flight.
  const profile = [
    [-0.38, 0.011, 0.025, 0.017],
    [-0.28, 0.0, 0.074, 0.066],
    [-0.16, -0.018, 0.101, 0.089],
    [0.02, -0.021, 0.124, 0.118],
    [0.17, -0.018, 0.116, 0.118],
    [0.24, 0.04, 0.086, 0.081],
    [0.3, 0.082, 0.074, 0.079],
    [0.36, 0.082, 0.052, 0.057],
    [0.4, 0.066, 0.013, 0.011],
  ]
  for (const [j, [z, y, w, h]] of profile.entries()) {
    for (let i = 0; i <= 14; i++) {
      const a = (i * tau) / 14
      const n = vec(Math.sin(a), Math.cos(a), j === 0 ? -1 : j > 6 ? 1 : 0).normalize()
      const c = n.y < 0 || j > 5 ? pale : mantle
      const k = b.vertex(vec(Math.sin(a) * w, y + Math.cos(a) * h, z), n, c, 0, 0)
      if (i && j) b.quad(k - 16, k - 15, k, k - 1)
    }
  }
  b.stem(
    [vec(0, 0.073, 0.354), vec(0, 0.077, 0.419), vec(0, 0.069, 0.463)],
    [0.034, 0.019, 0.002],
    7,
    bill,
  )
  for (let j = -3; j <= 3; j++) {
    const s = j / 3
    const r = b.vertex(vec(s * 0.056, 0.043, -0.24), up, mantle, 0, 0)
    b.vertex(vec(s * 0.056 + 0.044, 0.043, -0.24), up, mantle, 0, 0)
    b.vertex(vec(s * 0.16 + 0.054, 0.062, -0.537 + s * s * 0.054), up, dark, 0, 0)
    b.vertex(vec(s * 0.16, 0.062, -0.537 + s * s * 0.054), up, dark, 0, 0)
    b.quad(r, r + 1, r + 2, r + 3)
  }
  for (const side of [-1, 1]) {
    const base = (u: number) =>
      vec(
        side * (0.061 + u * 1.03),
        0.122 * Math.sin(u * Math.PI) + u * 0.036,
        0.065 + 0.154 * Math.sin(u * Math.PI) - u * u * 0.33,
      )
    for (let j = 0; j <= 18; j++) {
      const u = j / 18
      const lead = base(u),
        width = 0.29 * (1 - u ** 2)
      for (let i = 0; i <= 3; i++) {
        const f = i / 3
        const p = lead
          .clone()
          .add(vec(side * 0.091 * f * width, 0.043 * Math.sin(f * Math.PI), -f * width))
        const c = mantle.clone().lerp(dark, Math.max(0, u - 0.63) * 2.6)
        const k = b.vertex(p, vec(0, 1, 0.29 - 0.6 * f).normalize(), c, side, u)
        if (i && j) b.quad(k - 5, k - 4, k, k - 1)
      }
    }
    for (let j = 0; j < 17; j++) {
      const u = j / 17,
        primary = u > 0.61
      const root = base(u),
        len = primary ? 0.24 + 0.36 * (u - 0.61) : 0.36 - 0.046 * Math.sin(3 * u)
      const tone = primary ? dark : mantle.clone().lerp(pale, 0.19)
      for (let i = 0; i <= 4; i++) {
        const f = i / 4
        const p = root
          .clone()
          .add(vec(side * (primary ? 0.19 : 0.065) * f, 0.019 - 0.064 * f * f, -len * f))
        const half = 0.056 * (1 - Math.pow(f, 5) * 0.93)
        const k = b.vertex(p.clone().add(vec(-half, 0, 0)), up, tone, side, u)
        b.vertex(p.clone().add(vec(half, 0.005, 0)), up, tone, side, u)
        if (i) b.quad(k - 2, k - 1, k + 1, k)
      }
    }
  }
  return b.geometry()
}
export function birds(scene: T.Scene, region: Region) {
  const r = seedRandom(738)
  const data = Array.from({ length: 19 }, (_, i) => {
    const group = i % 3
    return {
      group,
      phase: r() * tau,
      offset: r() * 0.39 - 0.19,
      radius: 28 + group * 43 + r() * 11,
      altitude: 7 + group * 12 + r() * 9,
      speed: 0.147 - group * 0.049,
      scale: 0.58 + r() * 0.49,
    }
  })
  const clock = { value: 0 }
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  material.onBeforeCompile = (s) => {
    s.uniforms.flapTime = clock
    s.vertexShader =
      'uniform float flapTime;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    float phase=float(gl_InstanceID)*2.457;
    float beat=smoothstep(.14,.96,sin(flapTime*.91+phase));
    float span=uv.y;
    float f=flapTime*8.9+phase;
    float a=-.096+beat*(sin(f)*.48+.25*sin(f-span*1.86));
    float reach=position.x-uv.x*.076;
    transformed.x-=reach*(1.-cos(a));
    transformed.y+=abs(reach)*sin(a)*abs(uv.x);
   `,
      )
  }
  const birds = new T.InstancedMesh(
    silhouette(region === 'Ocean' || region === 'Range' || region === 'Sky'),
    material,
    data.length,
  )
  birds.frustumCulled = false
  birds.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const o = new T.Object3D()
  scene.add(birds)
  return (t: number, x: number, y: number, z: number) => {
    clock.value = t
    for (const [i, a] of data.entries()) {
      const u = t * a.speed + 1.38 + a.offset + a.group * 2.14
      const px = x + Math.sin(u) * a.radius,
        pz = z + Math.cos(u) * a.radius
      const py = Math.max(y + a.altitude + Math.sin(t * 0.71 + a.phase) * 1.63, ground(px, pz) + 5.7)
      o.position.set(px, py, pz)
      o.rotation.set(
        -0.04 * Math.sin(t * 0.77 + a.phase),
        u + Math.PI / 2,
        -0.22 - 0.121 * Math.sin(t * 0.69 + a.phase),
        'YXZ',
      )
      o.scale.setScalar(a.scale)
      o.updateMatrix()
      birds.setMatrixAt(i, o.matrix)
    }
    birds.instanceMatrix.needsUpdate = true
  }
}
