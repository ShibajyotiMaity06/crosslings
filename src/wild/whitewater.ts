import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { ground, noise, surfaceHeight } from './land'
import { outcrop, stoneMaterial } from './stone'
import { batch } from './forest'
import { vec } from './artisan'
import type { World } from './world'

// A stream spills down the north face of the existing Whitewater terrace.
// Centreline samples are in metres. Acceleration along the fall is encoded
// in the flow coordinates rather than moving the surface through its banks.
export function cascade(w: World, x: number, z: number) {
  const rand = seedRandom(8973)
  const o = vec(x - 4.62, ground(x, z), z - 16.3)
  const rocks: Parameters<typeof batch>[3] = []
  function rock(a: number, h: number, b: number, width: number, rise: number, depth: number) {
    rocks.push({
      x: o.x + a,
      z: o.z + b,
      y: o.y + h,
      sx: width,
      sy: rise,
      sz: depth,
      pitch: 0.17 * (rand() - 0.5),
      yaw: rand() * 1.73,
      roll: (rand() - 0.5) * 0.46,
      tint: rand() > 0.52 ? 0xc1cbb5 : 0xadb397,
    })
  }
  // Inclined ledges and scree hide the contact between spill and hillside.
  for (let i = -5; i <= 5; i++) {
    const d = i * 1.47
    const bank = Math.min(Math.abs(d) * 0.29, 2.1)
    const level = 7.96 + bank * rand()
    rock(d, 4.51, -6.2, 2.08 + rand(), level - 3.73, 3.26)
    rock(d, 3.87, -4.95, 2.27, 3.63, 2.61)
    rock(d, 0.84, -1.52, 2.33, 1.5, 1.45)
  }
  for (const side of [-1, 1])
    for (let j = 0; j < 24; j++) {
      const dz = rand() * 13.3 - 8
      const dx = side * (2.73 + rand() * 2.67)
      const h = dz < -2 ? 5.42 - dz * 0.24 : 1.31
      const vertical = 0.93 + rand() * (dz < -2 ? 2.51 : 1.27)
      rock(dx, h - vertical * 0.56 + rand(), dz, 1 + rand() * 1.44, vertical, 1.37 + rand())
    }
  for (let j = 0; j < 80; j++) {
    const d = rand() * 9.94 - 4.97,
      b = rand() * 7.28
    const y = ground(o.x + d, o.z + b) - o.y
    const k = 0.16 + 0.83 * rand() ** 2
    rock(d, y + 0.12, b, k, k * 0.65, k * 0.91)
  }
  const bank = batch(w.scene, outcrop(36, 4), stoneMaterial(w.maps, 0.44), rocks)
  w.structures.push(bank)
  const curve = new T.CatmullRomCurve3([
    vec(0.37, 10.45, -13.12),
    vec(0.03, 8.87, -8.73),
    vec(-0.17, 8.67, -6.23),
    vec(-0.06, 8.44, -4.26),
    vec(0.14, 7.99, -3.26),
    vec(0.39, 6.46, -2.46),
    vec(0.57, 3.15, -1.48),
    vec(0.45, 2.37, -0.71),
    vec(0.28, 2.31, 0.21),
    vec(0.04, 1.88, 0.84),
    vec(-0.18, 0.49, 1.62),
    vec(-0.5, 0.23, 2.59),
    vec(-0.38, 0.14, 4.11),
    vec(-0.61, 0.077, 6.04),
    vec(-0.98, -0.19, 7.42),
  ])
  const rows = 101,
    cols = 48
  const positions = [],
    coords = [],
    indices = [],
    impact = []
  let travel = 0
  const prev = curve.getPoint(0)
  for (let j = 0; j <= rows; j++) {
    const f = j / rows,
      p = curve.getPoint(f)
    const speed = 1 + Math.max(0, -curve.getTangent(f).y) * 1.19
    travel += prev.distanceTo(p) / speed
    prev.copy(p)
    const width =
      2.1 + 0.38 * Math.sin(f * 8.2) + 0.58 * Math.sin(f * 13.1) + 1.67 * Math.max(0, f - 0.49)
    const spray = Math.exp(-((f - 0.508) ** 2) * 709) + Math.exp(-((f - 0.773) ** 2) * 515)
    for (let k = 0; k <= cols; k++) {
      const u = k / cols
      const d = (u - 0.5) * 2 * width
      const n = noise(d * 2.54, f * 7.21)
      const v = p.clone().add(vec(d, n * 0.131, 0.117 * n + 0.09 * Math.sin(d * 3.32)))
      if (f > 0.82) v.y += surfaceHeight(o.x + v.x, o.z + v.z) - o.y
      positions.push(v.x, v.y, v.z)
      coords.push(d * 0.29, travel * 0.19)
      impact.push(spray)
      const i = j * (cols + 1) + k
      if (j && k) indices.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geometry.setAttribute('impact', new T.Float32BufferAttribute(impact, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const textures = {
    tick: w.maps.time,
    noiseField: { value: w.maps.weather },
    night: w.sky.night,
    sun: { value: w.sky.vector },
    mist: w.sky.uniforms.horizon,
    storm: w.sky.uniforms.storm,
  }
  const material = new T.ShaderMaterial({
    uniforms: textures,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    uniform float tick;
    attribute float impact;
    varying vec2 at;
    varying float splash;
    varying vec3 N,V;
    void main(){
     vec3 p=position;
     splash=impact;
     float ripple=sin(p.x*13.7+uv.y*31.-tick*8.)*.032+sin(uv.y*19.-tick*4.)*.023;
     p+=normal*ripple*(1.+splash);
     at=uv;
     vec4 v=modelMatrix*vec4(p,1.);
     N=normal;
     V=cameraPosition-v.xyz;
     gl_Position=projectionMatrix*viewMatrix*v;
    }`,
    fragmentShader: `
    uniform sampler2D noiseField;
    uniform float tick,night,storm;
    uniform vec3 mist,sun;
    varying vec2 at;
    varying float splash;
    varying vec3 N,V;
    void main(){
     vec2 q=at*vec2(.96,.16);
     vec3 flow=texture2D(noiseField,q-vec2(.0,.111)*tick).rgb;
     vec2 d=flow.rg-.5;
     vec3 small=texture2D(noiseField,q*vec2(2.72,1.43)+d*.08-vec2(.008,.151)*tick).rgb;
     vec3 n=normalize(N+(flow.gbr-.5)*.48+(small-.5)*.22);
     float sheen=pow(max(.0,1.-abs(dot(n,normalize(V)))),4.);
     float streak=smoothstep(.36,.75,.68*flow.r+.42*small.g);
     float spray=smoothstep(.46,.86,splash*.39+flow.g*.56+small.b*.32);
     float foam=clamp(.12+.49*streak+spray*.72+.21*(1.-abs(n.y)),.0,1.);
     float sunlit=.37+.49*max(0.,dot(n,sun));
     vec3 tint=mix(vec3(.016,.146,.177),vec3(.75,.936,.96),foam);
     vec3 color=tint*sunlit*(1.-.63*night-.28*storm)+mist*(.19+.23*sheen);
     gl_FragColor=vec4(color,.56+.27*streak+.16*foam);
    }`,
  })
  const water = new T.Mesh(geometry, material)
  water.position.copy(o)
  water.renderOrder = 360
  w.scene.add(water)
  const space = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(2, 2)
  const count = 510
  space.setIndex(quad.index)
  space.setAttribute('position', quad.getAttribute('position'))
  const seed = Float32Array.from({ length: count * 4 }, rand)
  space.setAttribute('seed', new T.InstancedBufferAttribute(seed, 4))
  space.instanceCount = count
  const drops = new T.Mesh(
    space,
    new T.ShaderMaterial({
      uniforms: textures,
      transparent: true,
      depthWrite: false,
      vertexShader: `
    uniform float tick;
    attribute vec4 seed;
    varying vec2 corner;
    varying float mask;
    void main(){
     bool upper=seed.x>.5;
     vec3 p=upper?vec3(.36,2.32,-.45):vec3(-.16,.37,1.67);
     p.x+=(seed.y-.5)*(upper?2.94:4.36);
     float t=fract(seed.z+tick*(.66+seed.w*.61));
     p.y+=t*(1.-t)*(.53+1.78*seed.w);
     p.z+=t*(.51+seed.w*1.71);
     p.x+=t*sin(49.*seed.x)*.66;
     vec4 v=modelViewMatrix*vec4(p,1.);
     corner=position.xy;
     float soft=step(.67,seed.w);
     mask=4.*t*(1.-t)*mix(.49,.052,soft);
     v.xy+=position.xy*(.014+seed.z*.026+soft*(.14+.46*t));
     gl_Position=projectionMatrix*v;
    }`,
      fragmentShader: `
     varying float mask;
     varying vec2 corner;
     uniform float night;
     void main(){
      gl_FragColor=vec4(mix(vec3(.78,.94,.97),vec3(.19,.31,.52),night),mask*(1.-smoothstep(.0,1.,dot(corner,corner))));
     }`,
    }),
  )
  drops.frustumCulled = false
  drops.layers.set(1)
  drops.position.copy(o)
  drops.renderOrder = 361
  w.scene.add(drops)
  w.detail.push((eye) => {
    const d2 = eye.distanceToSquared(o)
    bank.visible = d2 < 272 ** 2
    water.visible = d2 < 226 ** 2
    drops.visible = d2 < 54 ** 2
  })
}
