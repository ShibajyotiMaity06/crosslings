import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { Cast, spin, tau, vec } from './artisan'
import { ground } from './land'
import { clearSight } from './sight'
import type { World } from './world'

// A shelf colony has a fluted trunk, unequal overlapping brackets, lamp-like
// fruiting bodies and suspended strands. The gills follow the rippled rim.
export function shelves(h: number, seed: number, hue: number) {
  const rng = seedRandom(seed)
  const cap = new Cast(),
    veil = new Cast(),
    amber = new Cast()
  const ivory = new T.Color(0xfbd6bb)
  const violet = new T.Color(0x431e58)
  const wine = [0x993459, 0x513d83, 0xb96f4e, 0x523a69]
  const d = vec(h * 0.037, 0, h * 0.014)
  const root = new T.CatmullRomCurve3([
    vec(0.0, -h * 0.061, 0),
    vec(0.0, h * 0.14, 0.0),
    vec(h * 0.071, h * 0.317, -h * 0.054),
    vec(-h * 0.017, h * 0.59, -h * 0.023),
    vec(-h * 0.063, h * 0.89, h * 0.059),
    d.clone().setY(h),
  ])
  for (let j = 0; j <= 23; j++) {
    const t = j / 23
    const p = root.getPoint(t)
    const r = h * (0.144 * Math.exp(-t * 6.8) + 0.037 + 0.159 * t ** 9)
    for (let i = 0; i <= 42; i++) {
      const a = (i / 42) * tau
      const b = a + 1.36 * t
      const flute = 0.16 * Math.sin(6 * b) + 0.072 * Math.sin(12 * b) + 0.093 * Math.cos(9 * b + t * 7)
      const normal = spin(a + 0.16 * Math.cos(6 * b), 1, -0.25 * t ** 6).normalize()
      const c = violet.clone().lerp(ivory, 0.22 + 0.49 * t + 0.57 * flute)
      const k = cap.vertex(p.clone().add(spin(a, r * (1 + flute))), normal, c, i / 42, t)
      if (i && j) cap.quad(k - 44, k - 1, k, k - 43)
    }
  }
  for (let j = 0; j < 9; j++) {
    const big = j === 0
    const theta = j * 2.39996
    const t = big ? 1 : 0.17 + rng() * 0.69
    const r = h * (big ? 0.363 : 0.082 + rng() * 0.103)
    const at = root.getPoint(t)
    if (!big) at.add(spin(theta, r * 0.736))
    const n = big ? 80 : 30
    const paint = new T.Color(wine[(seed + j) % wine.length])
    const contour = (a: number) =>
      1 + 0.161 * Math.sin(3 * a + theta) + 0.071 * Math.cos(9 * a) + 0.024 * Math.sin(17 * a + theta)
    const table = [
      [0.008, -0.086],
      [0.51, -0.036],
      [0.76, 0.016],
      [0.988, 0.124],
      [1.041, 0.181],
      [0.971, 0.269],
      [0.814, 0.319],
      [0.667, 0.323],
      [0.41, 0.304],
      [0.313, 0.231],
      [0.139, 0.173],
      [0.002, 0.144],
    ]
    const atRim = (angle: number, d: number, y: number) => {
      const wobble = Math.sin(3 * angle + theta) * 0.065 + Math.cos(11 * angle) * 0.016
      const tilt = Math.sin(angle - theta) * 0.146
      return at.clone().add(spin(angle, r * d * contour(angle), r * (y + (tilt + wobble) * d)))
    }
    for (let k = 0; k < table.length; k++) {
      const [radius, y] = table[k]
      for (let i = 0; i <= n; i++) {
        const a = (tau * i) / n
        const c = paint.clone()
        if (k <= 3) c.lerp(ivory, 0.91)
        if (k === 4) c.copy(ivory)
        if (k >= 5) c.lerp(violet, 0.31 + 0.254 * Math.sin(k * 4.64 + theta))
        const ribs = k < 4 ? 0.022 * Math.sin(a * n * 0.5 + 1.69) : 0
        const v = cap.vertex(atRim(a, radius, y + ribs * radius), spin(a, 1), c, i / n, k / 11 + 2)
        if (i && k) cap.quad(v - n - 2, v - 1, v, v - n - 1)
      }
    }
    const count = big ? 37 : 6
    for (let i = 0; i < count; i++) {
      const a = ((i + rng() * 0.7) * tau) / count
      const origin = atRim(a, 0.921, 0.122)
      const length = Math.min(origin.y - 0.49, r * (0.241 + 0.94 * rng() ** 1.29))
      if (length <= 0) continue
      const stalk = [
        origin,
        origin.clone().add(spin(a, r * 0.061, -length * 0.39)),
        origin.clone().add(spin(a - 0.43, r * 0.034, -length * 0.72)),
        origin.clone().add(spin(a + 0.91, r * 0.044, -length)),
      ]
      veil.stem(stalk, [0.046, 0.031, 0.02, 0.017], 4, new T.Color(0x6cab99))
      const w = Math.min(0.19, r * 0.015) * (0.48 + rng() * 0.88)
      amber.ellipsoid(stalk[3], w, w * 2.43, w, hue, 6)
    }
  }
  const g = cap.geometry()
  g.computeVertexNormals()
  return [g, veil.geometry(), amber.geometry()]
}

const fruiting = [
  [-131, 129, 48, 0x60ffe1],
  [-64, 146, 23, 0xff7fbb],
  [27, 188, 34, 0x65faff],
  [166, 139, 58, 0xb486ff],
  [-210, 48, 31, 0xff846c],
  [156, -44, 41, 0x47ffe2],
]
export function colonies(w: World) {
  if (w.biome !== 'Mushroom') return
  const gills = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.62 })
  gills.onBeforeCompile = (s) => {
    s.uniforms.dusk = w.sky.night
    s.uniforms.clock = w.maps.time
    s.uniforms.noiseField = { value: w.maps.weather }
    const pass = 'varying vec2 layer;varying vec3 volume;\n'
    s.vertexShader =
      pass +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      layer=uv;volume=position;
    `,
      )
    s.fragmentShader =
      pass +
      'uniform float dusk,clock;uniform sampler2D noiseField;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 grain=texture2D(noiseField,volume.xz*.086+volume.yy*.027).rgb;
      float flutes=pow(.5+.5*sin(94.248*layer.x+grain.r*1.86),5.);
      float rim=exp(-abs(layer.y-2.368)*49.);
      float gill=step(1.6,layer.y)*(1.-smoothstep(2.22,2.32,layer.y));
      float filament=.42+.58*cos(458.67*layer.x+.34*grain.b);
      float ribs=(.28+.61*filament)*gill;
      float dots=smoothstep(.62,.84,grain.g+.13*grain.r)*smoothstep(2.37,2.66,layer.y);
      float sap=smoothstep(.72,.89,flutes*.69+grain.b*.34)*(1.-step(1.6,layer.y));
      float shine=(.62*rim+.61*ribs+.64*dots+.42*sap);
      diffuseColor.rgb*=(.58+.31*grain.b+.32*grain.g+.33*flutes);
      vec3 light=mix(vec3(.058,1.2,1.16),vec3(1.,.152,.498),.36+.28*sin(volume.y*.621+clock*.76));
      totalEmissiveRadiance+=light*shine*(.32+1.55*dusk);
    `,
      )
  }
  clearSight(gills, w.maps)
  const thread = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const droplets = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.48, 1.67, 1.68) })
  for (const [i, [x, z, h, hue]] of fruiting.entries()) {
    const [cap, lace, fruit] = shelves(h, 924 + i, hue)
    const stem = new T.Mesh(cap, gills),
      vines = new T.Mesh(lace, thread),
      seeds = new T.Mesh(fruit, droplets)
    const root = vec(x, Math.max(-0.47, ground(x, z)), z)
    for (const m of [stem, vines, seeds]) {
      m.position.copy(root)
      m.name = 'Lantern mushrooms'
      w.scene.add(m)
    }
    stem.receiveShadow = stem.castShadow = true
    w.structures.push(stem)
    w.detail.push((eye) => {
      const d = eye.distanceToSquared(root)
      stem.visible = d < 582 ** 2
      vines.visible = d < 162 ** 2
      seeds.visible = d < 244 ** 2
    })
  }
}
