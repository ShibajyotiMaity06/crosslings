import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Cast, bronze, vec, spin, tau } from './artisan'
import { Surface } from './branch'
import { ground, noise, fbm } from './land'
import type { Surfaces } from './terrain'
import type { Tree } from './canopy'
import type { Region } from './palette'

type Shape = 'garden' | 'mesa' | 'karst' | 'needle' | 'glacier' | 'sea'
type Ridge = [number, number, number, number, number]
type Profile = [number, number][]
const strata: Record<Shape, Profile> = {
  garden: [
    [0, 0.012],
    [0.16, 0.25],
    [0.31, 0.47],
    [0.53, 0.61],
    [0.6, 0.79],
    [0.76, 0.85],
    [0.88, 1.02],
    [0.986, 0.94],
    [1, 0.73],
    [1.019, 0.51],
    [1.026, 0.22],
    [1.027, 0.001],
  ],
  mesa: [
    [0, 1.4],
    [0.16, 1.26],
    [0.22, 1.01],
    [0.36, 0.86],
    [0.45, 0.89],
    [0.62, 0.82],
    [0.68, 0.84],
    [0.71, 0.69],
    [0.89, 0.64],
    [0.924, 0.73],
    [0.967, 0.69],
    [1, 0.62],
    [1.013, 0.37],
    [1.02, 0.001],
  ],
  karst: [
    [0, 1.24],
    [0.17, 1.01],
    [0.33, 0.84],
    [0.56, 0.91],
    [0.71, 0.89],
    [0.825, 0.96],
    [0.93, 0.79],
    [0.99, 0.68],
    [1, 0.47],
    [1.023, 0.31],
    [1.047, 0.004],
  ],
  needle: [
    [0, 1.51],
    [0.29, 0.96],
    [0.61, 0.78],
    [0.74, 0.73],
    [0.98, 0.58],
    [1, 0.41],
    [1.04, 0.15],
    [1.05, 0.01],
  ],
  glacier: [
    [0, 1.35],
    [0.31, 0.95],
    [0.53, 0.69],
    [0.89, 0.54],
    [0.99, 0.24],
    [1, 0.004],
  ],
  sea: [
    [0, 1.13],
    [0.31, 1],
    [0.6, 1.06],
    [0.73, 0.81],
    [0.84, 0.96],
    [0.95, 0.79],
    [1, 0.41],
    [1.046, 0.003],
  ],
}

export function crags(
  shape: Shape,
  s: Surface,
  at: T.Vector3,
  w: number,
  h: number,
  depth: number,
  seed: number,
  count = 32,
) {
  const template = strata[shape]
  const profile: Profile = []
  const fractured = shape !== 'garden'
  // Break up the long stepped faces between major geological contacts.
  // Extra rings follow the length of each exposed wall instead of
  // spending geometry through the narrow lips of a sandstone bedding plane.
  for (let i = 1; i < template.length; i++) {
    const [f0, r0] = template[i - 1],
      [f1, r1] = template[i]
    const steps = fractured ? Math.max(1, Math.round((f1 - f0) * (count > 16 ? 38 : 19))) : 1
    for (let k = 0; k < steps; k++) {
      profile.push([f0 + ((f1 - f0) * k) / steps, r0 + ((r1 - r0) * k) / steps])
    }
  }
  profile.push(template[template.length - 1])
  const v = seed * 0.631,
    u = seed * 3.74
  const lean = noise(u, v) * 0.28
  const drift = noise(v, u) * 0.31
  const long = shape === 'needle' || shape === 'glacier'
  const cliff = shape === 'karst' || shape === 'mesa'
  const base = new T.Color(0xffffff)
  for (let i = 0; i < profile.length; i++) {
    const [f, r] = profile[i]
    const tint = base.clone().multiplyScalar((0.66 + 0.34 * f) * (0.91 + 0.09 * Math.cos(i * 3.28)))
    for (let j = 0; j <= count; j++) {
      const a = (j / count) * tau
      const x = Math.cos(a),
        z = Math.sin(a)
      const crest = noise(x * 1.6 + u, z * 1.6 + v)
      const ripple = fbm(x * 4.12 + u + 0.74 * f, z * 4.12 + v + 0.83 * f, 3)
      const rib = fractured ? fbm(7.63 * x + u + f * 0.82, z * 6.11 + v - 2 * f, 3) : 0
      const grain = fractured ? noise(13.24 * x + u + 6 * f, z * 10.68 + v + f * 13.1) : 0
      const shear = fractured ? noise(u + z * 2 + f * 8, v + x * 1.5 + f * 4.7) : 0
      const fragment = fractured ? 0.258 * rib + 0.153 * shear + 0.093 * grain + 0.142 * crest : 0
      const section = r * (1 + 0.21 * crest + ripple * (cliff ? 0.27 : 0.23) + fragment)
      const erode = noise(v + f * 4 + x * 1.72, u + z)
      const edge = (long ? 0.115 : cliff ? 0.044 : 0.053) * (crest + 0.78 * ripple + 0.48 * erode) * r
      const yy = at.y + h * (f + edge + (fractured ? 0.009 * grain + 0.015 * shear : 0))
      const dx =
        section * x + (shape === 'garden' ? (1 - f) * lean * 1.86 + 0.26 * (1 - f) ** 2 : f * lean)
      const dz = section * z + (shape === 'garden' ? 1 - f : f) * drift
      const c = tint
        .clone()
        .multiplyScalar(
          Math.max(0.18, 1 + 0.27 * ripple + 0.21 * erode + 0.69 * fragment + 0.18 * grain),
        )
      const k = s.vertex(vec(at.x + w * dx, yy, at.z + depth * dz), spin(a, 1), c, j / count, f)
      if (i && j) s.quad(k - count - 2, k - 1, k, k - count - 1)
    }
  }
}

function geology(maps: Surfaces) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.87 })
  m.customProgramCacheKey = () => 'hanging-stone-' + maps.region
  m.onBeforeCompile = (s) => {
    const p = maps.palette
    Object.assign(s.uniforms, {
      rock: { value: maps.rock },
      grain: { value: maps.weather },
      stoneNR: { value: maps.rockNR },
      cap: { value: maps.region === 'Snow' ? maps.snow : maps.grass },
      rockTint: { value: new T.Color(p.rockTint) },
      grassTint: { value: new T.Color(p.grass) },
      arid: { value: maps.region === 'Desert' ? 1 : 0 },
      ice: { value: maps.region === 'Snow' ? 1 : 0 },
    })
    const shared = 'varying vec3 cragPos,cragNorm;varying float tier;\n'
    s.vertexShader =
      shared +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       cragPos=position;
       cragNorm=normal;
       tier=uv.y;
    `,
      )
    s.fragmentShader =
      shared +
      `
      uniform sampler2D rock,grain,stoneNR,cap;
      uniform vec3 rockTint,grassTint;
      uniform float arid,ice;
    ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 p=cragPos;
      vec3 n=normalize(cragNorm);
      vec3 erode=texture2D(grain,p.xz*.0016+p.y*.00053).rgb;
      vec3 ribs=texture2D(grain,(p.xy+p.zy*vec2(.63,.14))*vec2(.008,.0011)).rgb;
      vec3 weights=pow(abs(n),vec3(4.));
      weights/=max(dot(weights,vec3(1.)),.0001);
      vec2 a=p.zy*.064,b=p.xz*.064,c=p.xy*.064;
      vec3 cliff=texture2D(rock,a).rgb*weights.x+
           texture2D(rock,b).rgb*weights.y+texture2D(rock,c).rgb*weights.z;
      vec3 moss=texture2D(cap,b).rgb;
      vec2 one=texture2D(stoneNR,a).rg-.5,two=texture2D(stoneNR,c).rg-.5;
      vec3 detail=vec3(.0,one.yx)*weights.x+vec3(two,.0)*weights.z;
      vec3 ledge=texture2D(grain,(p.xy+p.zy*vec2(.72,-.13))*vec2(.0019,.0034)+erode.rg*.026).rgb;
      float layer=p.y*.149+2.9*erode.r+.7*sin(.037*p.x)+.86*ribs.b+.13*ledge.g;
      float beds=.68+.10*sin(layer)+.06*sin(layer*3.36)+.31*smoothstep(.58,.86,sin(layer*.35));
      vec3 sediment=rockTint*cliff*(.67+1.41*ribs.g)*mix(1.,beds,arid);
      sediment=mix(sediment,vec3(.51,.86,1.13)*(.7+.84*ribs.b),.79*ice);
      if(ice>.5) {
        vec3 section=texture2D(grain,(p.xy-p.zy*vec2(.68,-.28))*vec2(.00451,.00094)+erode.gb*.029).rgb;
        float crack=smoothstep(.63,.79,section.r+.24*ledge.g);
        float striation=smoothstep(.23,.72,section.b+.09*sin(.32*layer));
        vec3 band=mix(vec3(.19,.6,.91),vec3(1.04,1.19,1.18),striation);
        sediment*=band*(1.-.47*crack);
      }
      float exposure=clamp(n.y+.63*erode.r+.19*ribs.g,.0,1.);
      float cover=smoothstep(.67,1.,exposure)*smoothstep(.25,.81,tier+.26*erode.g+.31*ledge.g);
      sediment=mix(sediment,mix(vec3(.43,.084,.032),vec3(.96,.54,.22),beds*.71+ribs.b*.25)*(.46+.77*erode.g),arid);
      cover*=1.-arid;
      vec3 top=moss*grassTint*(1.63+.87*erode.b);
      diffuseColor.rgb*=mix(sediment,top,cover);
      float baseShade=.54+.81*smoothstep(.0,.94,tier);
      diffuseColor.rgb*=baseShade;
      float shard=smoothstep(.15,.85,ribs.b+erode.b*.21);
      diffuseColor.rgb+=rockTint*vec3(.106,.113,.145)*shard*(1.-arid);
      float cut=smoothstep(.28,.76,ledge.g*.79+ribs.g*.21+ledge.r*.22);
      diffuseColor.rgb*=(.68+.61*shard)*(.38+.85*cut);
      diffuseColor.rgb*=.75+.61*smoothstep(.01,.156,abs(ledge.r+.26*ribs.g-.674));
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      normal=normalize(normal+mat3(viewMatrix)*detail*1.5);
    `,
        )
  }
  return m
}

const ledges: Ridge[] = [
  [-29, 119, 46, 31, 51],
  [-169, 109, -88, 18, 36],
  [97, 152, -104, 24, 48],
  [261, 129, 137, 43, 68],
  [-271, 141, 364, 25, 51],
  [-527, 202, 312, 42, 71],
  [119, 224, 618, 64, 88],
  [-295, 206, 676, 27, 59],
  [538, 191, 549, 63, 103],
  [752, 265, -192, 41, 84],
  [-462, 341, -364, 57, 107],
  [171, 528, -723, 37, 69],
]

function grove(trees: Tree[], p: T.Vector3, r: number, amount: number, rand: () => number) {
  for (let i = 0; i < amount; i++) {
    const a = tau * i * 0.381966
    const d = (0.23 + 0.41 * rand()) * r
    const h = (0.23 + rand() * 0.48) * r
    const w = h * (0.28 + 0.16 * rand())
    trees.push({
      x: p.x + d * Math.cos(a),
      z: p.z + d * Math.sin(a) * 0.74,
      y: p.y - h * 0.086,
      w,
      h,
      yaw: rand() * tau,
      baseWidth: w,
      shade: 0.83 + rand() * 0.62,
      variant: rand() < 0.5 ? 0 : 1,
    })
  }
}
function shrine(c: Cast, glass: Cast, at: T.Vector3, s: number) {
  const point = (a: number, r: number, h: number) => at.clone().add(spin(a, r * s, h * s))
  const n = 8
  const cream = 0xffedcf,
    brass = 0xffbd5c,
    turquoise = 0x669b96
  function crown(profile: [number, number, number][]) {
    for (let j = 0; j < profile.length; j++) {
      const [r, y, tint] = profile[j]
      const [r0, h0] = profile[Math.max(0, j - 1)],
        [r1, h1] = profile[Math.min(profile.length - 1, j + 1)]
      for (let i = 0; i <= 24; i++) {
        const a = (i * tau) / 24
        const normal = spin(a, h1 - h0, r0 - r1).normalize()
        const v = c.vertex(point(a, r, y), normal, new T.Color(tint), i / 24, y)
        if (i && j) c.quad(v - 26, v - 1, v, v - 25)
      }
    }
  }
  crown([
    [9, -3, cream],
    [9, 0.4, cream],
    [9.5, 0.85, brass],
    [8.62, 1.31, cream],
    [0.03, 1.42, cream],
  ])
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    const height = i === 2 ? 7.6 : i === 6 ? 11 : 17
    c.rod(point(a, 6.4, 0.81), point(a, 6.4, height), 0.75 * s, cream, 0.72, 8)
    for (const h of [1.6, height - 0.65])
      c.rod(point(a, 6.4, h), point(a, 6.4, h + 0.57), 0.96 * s, brass, 1, 8)
    if (i === 1 || i === 2 || i === 5 || i === 6) continue
    for (let k = 0; k < 4; k++) {
      c.rod(
        point(a + (k * tau) / n / 4, 6.4, 16.63),
        point(a + ((k + 1) * tau) / n / 4, 6.4, 16.63),
        0.93 * s,
        cream,
        1,
        6,
      )
    }
    c.rod(point(a, 6.4, 16.87), point(a, 6.4, 22), 0.69 * s, turquoise, 0.03, 8)
  }
  const origin = point(0, 0, 10.24)
  c.ring(origin, vec(1, 0, 0), vec(0, 1, 0), 5.19 * s, 0.34 * s, brass, 32, 6)
  c.ring(origin, vec(0, 0, 1), vec(0.68, 0.73, 0), 4.88 * s, 0.18 * s, turquoise, 32, 6)
  glass.ellipsoid(origin, 1.44 * s, 4.08 * s, 1.44 * s, 0x83eaff, 8)
}
function cloudIsles(
  maps: Surfaces,
  scene: T.Scene,
  sector: (id: number) => Surface,
  trees: Tree[],
  rand: () => number,
) {
  const c = new Cast(),
    glass = new Cast()
  const falling: number[][] = []
  for (const [i, [x, y, z, r, h]] of ledges.entries()) {
    const s = sector(i)
    const top = vec(x, Math.max(y, ground(x, z) + h + 61), z)
    crags('garden', s, top.clone().add(vec(0, -h, 0)), r, h, r * 0.78, 31.56 + i * 14, 48)
    grove(trees, top, r, 15, rand)
    // Fractured, downward-pointing basalt fingers. Each has a separate
    // break line and a drift offset from the underside of the plateau.
    for (let k = 0; k < 15; k++) {
      const a = (tau * k) / 15
      const radius = r * (0.52 + 0.3 * rand()),
        width = r * (0.09 + 0.19 * rand())
      const drop = h * (0.34 + 0.85 * rand())
      const q = top.clone().add(vec(Math.cos(a) * radius, -drop, Math.sin(a) * radius * 0.76))
      crags('garden', s, q, width, drop - h * 0.106, width * 0.81, 21.11 + i * 217 + k, 8)
      if (drop < h * 0.6 || k % 3) continue
      const rock = q.clone().add(vec(0, -(0.07 + rand() * 0.14) * h, 0))
      crags('garden', s, rock, 0.23 * width, 0.36 * width, 0.2 * width, 94 + k, 7)
      glass.ellipsoid(rock.clone().add(vec(0, -0.11 * h, 0)), 0.26, 0.59, 0.26, 0xbafdf9, 7)
    }
    if (i % 3 !== 1) shrine(c, glass, top, r * 0.058)
    for (let k = 0; k < 14; k++) {
      const a = k * 2.39996
      const w = r * (0.026 + rand() ** 2 * 0.325)
      const d = k % 4 === 0 ? 1.24 + rand() * 0.58 : 0.57 + rand() * 0.31
      const up = d > 1 ? rand() * 0.69 - 0.85 : rand() * 0.21 - 0.21
      const v = top.clone().add(vec(Math.cos(a) * r * d, up * h, Math.sin(a) * r * d * 0.78))
      const hh = w * (1.61 + 1.15 * rand())
      crags('garden', s, v.clone().add(vec(0, -hh, 0)), w, hh, w * 0.81, i * 48 + k, 10)
      if (d > 1 && w > 3) grove(trees, v, w, 3, rand)
    }
    if (i % 3 !== 1) falling.push([top.x - r * 0.36, top.y, top.z + 0.69 * r, r, h])
  }
  scene.add(new T.Mesh(c.geometry(), bronze(maps)))
  scene.add(new T.Mesh(glass.geometry(), new T.MeshBasicMaterial({ color: 0xa3f9ff })))
  spray(scene, maps, falling)
}

function spray(scene: T.Scene, maps: Surfaces, falling: number[][]) {
  const pos: number[] = [],
    coord: number[] = [],
    index: number[] = []
  for (const [x, y, z, r, h] of falling) {
    for (let i = 0; i <= 32; i++) {
      const f = i / 32
      for (let j = 0; j <= 8; j++) {
        const u = j / 8 - 0.5
        pos.push(
          x + u * r * (0.32 + 0.48 * f * f) - f * 4,
          y + 1.5 - h * 1.28 * f * f,
          z + (f - 0.086) * r * 0.46 + 0.26 * Math.sin(17 * u),
        )
        coord.push(u + 0.5, f)
        const k = pos.length / 3 - 1
        if (i && j) index.push(k - 10, k - 9, k, k - 10, k, k - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(coord, 2))
  g.setIndex(index)
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    uniforms: { grains: { value: maps.weather }, sky: maps.horizon, tick: maps.time },
    vertexShader: `
      uniform float tick;varying vec2 q;
      void main(){
        q=uv;
        vec3 p=position;
        p.x+=q.y*q.y*3.*sin(tick*1.66+position.z*.31);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grains;
      uniform vec3 sky;
      uniform float tick;varying vec2 q;
      void main(){
        vec3 sampleA=texture2D(grains,vec2(q.x*.57,q.y*.051-tick*.013)).rgb;
        vec3 sampleB=texture2D(grains,vec2(q.x*1.41,q.y*.123-tick*.039)+.061*sampleA.gb).rgb;
        float line=.81*sampleA.r+.61*sampleB.b;
        float density=(1.-smoothstep(.21,.49,abs(q.x-.5)+.11*(sampleA.b-.5)))*(1.-smoothstep(.36+.27*sampleB.r,1.,q.y));
        vec3 col=sky*mix(vec3(.64,1.21,1.71),vec3(1.81,1.65,1.53),line);
        gl_FragColor=vec4(col,density*.85*smoothstep(.24,.83,line));
      }`,
  })
  const sheet = new T.Mesh(g, m)
  sheet.renderOrder = 309
  scene.add(sheet)
}

// A freestanding sandstone window in the northern divide. Sweep the
// exposed bedding continuously from one foot, across the soffit and down
// the far pier, so the opening also works in silhouette from Frostspire.
export function sandstoneWindow(
  s: Surface,
  x: number,
  z: number,
  height: number,
  span: number,
  seed: number,
) {
  const stations = [
    [-1.11, -0.095, -0.81, 0, 1.42],
    [-1.05, 0.14, -0.72, 0.006, 1.12],
    [-1.15, 0.36, -0.63, 0.021, 1.15],
    [-1.08, 0.47, -0.54, 0.023, 1.03],
    [-1.04, 0.64, -0.55, 0.011, 1.04],
    [-0.94, 0.716, -0.49, 0.04, 0.91],
    [-0.85, 0.785, -0.39, 0.057, 0.97],
    [-0.701, 0.866, -0.32, 0.095, 0.98],
    [-0.51, 0.907, -0.13, 0.11, 0.79],
    [-0.278, 0.943, -0.04, 0.084, 0.66],
    [-0.12, 0.934, 0, 0.064, 0.61],
    [0.088, 0.949, 0, 0.062, 0.57],
    [0.31, 0.931, 0.12, 0.084, 0.68],
    [0.534, 0.91, 0.19, 0.103, 0.78],
    [0.703, 0.843, 0.29, 0.112, 0.89],
    [0.84, 0.787, 0.393, 0.086, 0.91],
    [0.904, 0.677, 0.49, 0.036, 0.97],
    [1, 0.53, 0.54, 0.023, 1],
    [1.016, 0.343, 0.55, 0.009, 1.02],
    [1.085, 0.22, 0.58, 0, 1.13],
    [1.13, -0.087, 0.84, 0, 1.37],
  ]
  const rings = 6,
    sides = 37
  const length = (stations.length - 1) * rings
  for (let i = 0; i <= length; i++) {
    const segment = Math.min(stations.length - 2, Math.floor(i / rings))
    const f = i / rings - segment
    const [u, l, sx, sy, d] = stations[segment].map((v, n) => v * (1 - f) + stations[segment + 1][n] * f)
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * tau
      const c = Math.cos(a),
        v = Math.sin(a)
      const fault = fbm(7 * u + 2.73 * c + seed, 5 * l + v + seed * 1.347, 4)
      const fold = fbm(3 * u - c * 2.1 + seed, 23 * l + v * 0.59 + sy * c * 15, 3)
      const split = noise(2.53 * u + seed + v * 5, i * 0.49)
      const rib = 1 + 0.239 * fault + 0.18 * fold + 0.083 * split
      const across = u + sx * c * rib + 0.04 * fault
      const up = l + c * sy * rib + 0.022 * fault + 0.009 * split
      const edge = Math.sin(l * 65 + fold) + 0.55 * Math.sin(u * 21.1 + 7 * v)
      const xx = x + span * across * 0.5
      const yy = height * (up + 0.031 * Math.sin(u * 3.7) + 0.014 * edge)
      const zz =
        z + span * (d * 0.234 * v * rib + 0.05 * Math.sin(u * 2.39) + 0.031 * fold + 0.014 * edge)
      const tone = 0.87 + 0.221 * c + 0.184 * fault + 0.22 * fold + 0.147 * split + 0.083 * edge
      const color = new T.Color(0xffd3a5).multiplyScalar(Math.max(0.23, tone))
      const k = s.vertex(vec(xx, yy, zz), vec(-c, 0.4, v).normalize(), color, i / length, up)
      if (i && j) s.quad(k - sides - 2, k - 1, k, k - sides - 1)
    }
  }
}

// Narrow ice horns flank the broad calving fronts. The curved ridgeline
// leans down the fjord and is split by long vertical crevasses.
export function iceDivide(s: Surface, x: number, z: number, w: number, height: number, seed: number) {
  const rings = 45,
    edges = 41
  const rand = seedRandom(990 + seed * 7)
  const leeward = rand() - 0.48
  for (let i = 0; i <= rings; i++) {
    const f = i / rings
    const r = 1.12 - 0.71 * f - Math.pow(f, 5.4) * 0.406
    const curl = f * f * leeward
    for (let j = 0; j <= edges; j++) {
      const a = (j / edges) * tau
      const c = Math.cos(a),
        v = Math.sin(a)
      const strake = fbm(6.3 * c + seed + f * 0.86, 3.96 * v + f * 2.7 + seed * 0.523, 3)
      const fracture = 1 - Math.abs(noise(3.7 * c + seed + f * 0.36, 3.65 * v + 1.3 * f))
      const cliff = fbm(c * 6.43 + seed - f * 1.3, v * 11 + f * 17.46, 3)
      const crack = Math.pow(fracture, 4)
      const flank = r * (0.99 + 0.32 * strake + 0.067 * cliff - 0.34 * crack)
      const layer = fbm(seed + v * 4 + f * 1.1, c * 3.1 + f, 3)
      const p = vec(
        x + w * (flank * c + curl),
        -45 + height * (f + 0.14 * r * layer + 0.044 * strake * r),
        z + w * (0.793 * v * flank + 0.37 * f),
      )
      const col = new T.Color(0xb8e2ff).lerp(new T.Color(0x3876a8), crack * 0.78)
      col.multiplyScalar((0.84 + 0.51 * strake + 0.29 * cliff) * (0.64 + 0.63 * f))
      const k = s.vertex(p, spin(a, 1), col, j / edges, f)
      if (i && j) s.quad(k - edges - 2, k - 1, k, k - edges - 1)
    }
  }
}

const skerries: Partial<Record<Region, Shape>> = {
  Jungle: 'karst',
  Desert: 'mesa',
  Snow: 'glacier',
  Ocean: 'sea',
}
// Outcrops in the strait beyond the main island. The escarpments are grown
// in families along fault lines, with their own crowns and talus fans.
function cliffs(shape: Shape, sector: (id: number) => Surface, trees: Tree[], rand: () => number) {
  const red = shape === 'mesa',
    maritime = shape === 'sea',
    blue = shape === 'glacier'
  const forest = shape === 'karst'
  const primary = red
    ? [
        [-515, -1330, 138, 637],
        [-435, -1125, 45, 453],
        [-280, -1294, 68, 346],
        [108, -1220, 94, 551],
        [488, -1301, 173, 623],
        [818, -899, 103, 569],
      ]
    : forest
      ? [
          [-743, -1000, 111, 432],
          [-546, -1251, 107, 584],
          [-402, -1361, 64, 446],
          [-208, -1274, 85, 567],
          [-98, -1093, 71, 504],
          [53, -1167, 57, 596],
          [432, -1123, 111, 451],
          [711, -962, 103, 592],
        ]
      : blue
        ? [
            [-549, -1129, 86, 498],
            [-433, -1219, 188, 685],
            [-365, -1154, 89, 531],
            [-177, -1256, 117, 660],
            [-132, -1181, 86, 558],
            [-14, -1178, 176, 484],
            [555, -1107, 196, 645],
          ]
        : [
            [-418, -1286, 72, 324],
            [-266, -1189, 86, 319],
            [836, -998, 119, 347],
          ]
  for (let i = 0; i < 14; i++) {
    const a = 0.9 + i * 0.345 + rand() * 0.21
    if (maritime && i % 3 === 1) continue
    const r = maritime ? 49 + rand() * 72 : 76 + rand() * 109
    const orbit = 1054 + r * 1.39 + 134 * rand()
    const elevation = (0.54 + 0.63 * rand()) * (maritime ? 172 : blue ? 378 : 315)
    primary.push([Math.sin(a) * orbit, -Math.cos(a) * orbit, r, elevation])
  }
  for (const [i, [x, z, w, h]] of primary.entries()) {
    const s = sector(Math.floor(((Math.atan2(x, -z) + Math.PI) / tau) * 12))
    const center = vec(x, -34, z)
    crags(shape, s, center, w, h + 34, w * (0.84 + 0.53 * rand()), 91 + 17 * i, 34)
    if (forest) grove(trees, vec(x, h, z), w * 0.91, 31, rand)
    if (maritime) grove(trees, vec(x, h, z), w * 0.68, 13, rand)
    const offspring = red ? 6 : blue ? 9 : 7
    for (let j = 0; j < offspring; j++) {
      const a = j * 2.39999 + rand() * 0.43
      const r = w * (0.097 + 0.44 * rand())
      const d = w * (0.5 + 0.89 * rand())
      const point = center.clone().add(spin(a, d))
      // Keep even the widest foot of a stack outside the playable coast.
      if (Math.hypot(point.x, point.z) < 965 + 1.36 * r) continue
      const height = h * (0.16 + 0.76 * rand())
      const family = (red || forest) && j % 2 ? 'needle' : shape
      crags(family, s, point, r, height + 34, r * (0.74 + 0.71 * rand()), 730 + i * 37 + j, 12)
      if (forest && r > 19) grove(trees, point.clone().setY(height), r, 11, rand)
    }
  }
}

export function landforms(scene: T.Scene, maps: Surfaces) {
  const trees: Tree[] = []
  const rand = seedRandom(343329)
  // Keep each island (and each coastal sector) independently cullable.
  const sectors = new Map<number, Surface>()
  const sector = (id: number) => {
    if (!sectors.has(id)) sectors.set(id, new Surface())
    return sectors.get(id)!
  }
  if (maps.region === 'Sky') cloudIsles(maps, scene, sector, trees, rand)
  const type = skerries[maps.region]
  if (type) cliffs(type, sector, trees, rand)
  if (type === 'mesa') {
    sandstoneWindow(sector(91), -159, -1140, 626, 397, 11)
    sandstoneWindow(sector(92), 251, 1160, 384, 370, 27)
  }
  if (type === 'glacier') {
    for (const [i, [x, z, w, h]] of [
      [-590, -1274, 175, 760],
      [-234, -1150, 180, 811],
      [-86, -1370, 146, 634],
      [232, -1280, 226, 898],
      [369, -1251, 139, 753],
      [571, -1249, 125, 646],
      [-169, 1210, 181, 575],
      [1172, 237, 156, 501],
      [-1135, -217, 134, 488],
    ].entries())
      iceDivide(sector(95 + i), x, z, w, h, i + 1)
  }
  if (!sectors.size) return trees
  const rock = geology(maps)
  for (const s of sectors.values()) {
    const g = s.geometry()
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, rock)
    mesh.name = 'Outlying geology'
    mesh.renderOrder = 328
    scene.add(mesh)
  }
  return trees
}
