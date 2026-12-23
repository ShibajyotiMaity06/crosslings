import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { vec, studio, spin, tau, Cast } from './artisan'
import { noise, ground } from './land'
import { outcrop, stoneMaterial } from './stone'
import { batch } from './forest'
import type { World } from './world'

// Cleavage planes, rounded snow lips and thin icicles catch light from
// different directions. Microfractures stay locked to the local ice.
function ice(w: World) {
  const material = new T.MeshStandardMaterial({
    roughness: 0.29,
    vertexColors: true,
    side: T.DoubleSide,
  })
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      skyEdge: w.sky.uniforms.horizon,
      crystal: { value: w.maps.weather },
      rime: { value: w.maps.snowNR },
      sunDirection: { value: w.sky.vector },
    })
    s.vertexShader =
      'varying vec3 place,axis;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nplace=position;axis=normal;',
      )
    s.fragmentShader =
      'varying vec3 place,axis;uniform vec3 skyEdge,sunDirection;uniform sampler2D crystal,rime;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     vec2 q=place.xy*vec2(.81,.43)+place.z*vec2(.61,-.38);
     vec3 bubbles=texture2D(crystal,q*.023).rgb;
     vec3 flakes=texture2D(crystal,q*.253+bubbles.rg*.09).rgb;
     vec3 rimeNR=texture2D(rime,q*.28+flakes.rg*.042).rgb;
     float slab=dot(place,vec3(.24,-.192,.17))+bubbles.b*1.18+flakes.g*.113;
     float vent=abs(fract(slab)-.5);
     float line=(1.-smoothstep(.002,.012,vent))*(1.-smoothstep(.014,.092,fwidth(slab)));
     float pocket=abs(bubbles.b*.54+flakes.g*.4+rimeNR.g*.06-.49);
     float fracture=1.-smoothstep(.002,.051,pocket);
     float frosting=smoothstep(.22,.82,axis.y+1.44*(bubbles.g-.51)+.46*(flakes.r-.5));
     float scatter=.26+bubbles.b*.56+flakes.g*.38;
     diffuseColor.rgb*=scatter*vec3(.48,.79,.96);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.84,.95)*(.63+.61*rimeNR.b),frosting);
     diffuseColor.rgb+=vec3(.35,.61,.73)*(.69*line+.17*fracture);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+(bubbles-.5)*.47+(flakes-.5)*.32+vec3(rimeNR.rg-.5,0.)*.48);',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=.14+.19*bubbles.r+.39*frosting;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
     vec3 view=normalize(vViewPosition);
     float edge=pow(1.-clamp(abs(dot(view,normal)),0.,1.),3.);
     float transmission=max(0.,dot(-view,mat3(viewMatrix)*sunDirection));
     vec3 reflected=inverseTransformDirection(reflect(-view,normal),viewMatrix);
     float gradient=smoothstep(-.13,.27,reflected.y+.41*flakes.b-.22);
     float ripple=texture2D(crystal,reflected.xz*.34+q*.009).g;
     float core=(.18+.61*gradient)*(.48+.94*ripple)*(.15+.85*edge);
     outgoingLight+=skyEdge*vec3(.32,.76,.91)*(core+.064*pow(transmission,6.))*(1.-.61*frosting);
     outgoingLight*=.62+.38*smoothstep(-.7,1.81,place.y);
     #include <opaque_fragment>
    `,
        )
  }
  return material
}

export function frostspire(w: World, x: number, z: number) {
  const { place, origin, metal, install } = studio(w, x, z)
  const rand = seedRandom(77087)
  const glacier = new Cast()
  const azure = 0x76abc4
  for (let j = 0; j < 58; j++) {
    const big = j < 6
    const a = 2.4 * j
    const spread = big ? j * 0.76 : Math.sqrt(rand()) * 6.51
    const p = spin(a, spread).add(vec(-6.53, 0, -11.5))
    p.y = ground(x + p.x, z + p.z) - origin.y
    const lean = vec(-0.17 + 0.69 * (rand() - 0.5), 1, (rand() - 0.5) * 0.53)
    const length = big ? 4.73 + rand() * 6.93 : 1.21 + 2.73 * rand()
    const width = length * (0.085 + rand() * 0.14)
    const crown = p.clone().addScaledVector(lean, length)
    const sides = 5 + Math.floor(rand() * 3)
    for (let k = 0; k < sides; k++) {
      const b = (k / sides) * tau + a
      const normal = spin(b + Math.PI / sides, 1, 0.07).normalize()
      const tint = new T.Color(azure).lerp(new T.Color(0x84dedc), rand() * 0.46)
      for (let i = 0; i <= 8; i++) {
        const h = [0, 0.08, 0.24, 0.47, 0.68, 0.79, 0.877, 0.961, 1][i]
        const r = width * [1.51, 1.23, 0.93, 0.89, 0.72, 0.78, 0.62, 0.29, 0.025][i]
        for (let s = 0; s < 2; s++) {
          const theta = b + (tau * s) / sides
          const rough = noise(Math.sin(theta) * 3 + j, Math.cos(theta) * 2 + i * 0.89)
          const q = p
            .clone()
            .lerp(crown, h)
            .add(spin(theta, r * (1 + 0.24 * rough)))
          q.y += (Math.sin(theta * 3 + j) * 0.43 + 0.21 * rough) * width * (i === 8 ? 0 : 1)
          if (i === 0) q.y -= 2.3 + width
          const c = tint.clone().multiplyScalar(0.35 + 0.99 * h)
          const n = normal.clone()
          n.y += h > 0.9 ? 0.89 : rough * 0.33
          const id = glacier.vertex(q, n.normalize(), c, s, h)
          if (i && s) glacier.quad(id - 3, id - 1, id, id - 2)
        }
      }
    }
  }
  // Ice teeth gather on the cold side of the beacon's parapet.
  for (let j = 0; j < 126; j++) {
    const a = tau * rand()
    const p = spin(a, 4.65, 15.81).add(vec(8, 0, -1))
    const h = 0.33 + rand() ** 2 * 2.83
    const r = 0.039 + 0.051 * h
    glacier.sweep(
      [
        [p.x, p.y + 0.23, p.z, r * 0.62],
        [p.x, p.y, p.z, r],
        [p.x, p.y - h * 0.63, p.z, r * 0.49],
        [p.x + 0.04, p.y - h, p.z, 0.002],
      ],
      0xc2eeff,
      7,
      1,
    )
  }
  place(glacier, ice(w), origin, 0, 1, 218)
  const snow: Parameters<typeof batch>[3] = []
  for (let i = 0; i < 66; i++) {
    const p = spin(i * 2.4, rand() * 5.7 + 0.28).add(vec(-6.4, 0, -11.9))
    const r = 0.36 + rand() ** 2 * 2.04
    snow.push({
      x: x + p.x,
      y: ground(x + p.x, z + p.z) - 0.16,
      z: z + p.z,
      sx: r * 1.18,
      sy: r * 0.71,
      sz: r,
      yaw: i * 2.4,
      tint: 0x93becf,
    })
  }
  const apron = batch(w.scene, outcrop(11, 3), stoneMaterial(w.maps), snow)
  w.detail.push((eye) => {
    apron.visible = eye.distanceToSquared(origin) < 186 ** 2
  })
  // A thin sun wheel above a snowbound waystone marks the pass.
  const c = vec(-3.1, 2.83, -6.86)
  const a = vec(1, 0, 0),
    b = vec(0, 1, 0)
  for (const r of [0.78, 0.92]) metal.ring(c, a, b, r, 0.034, 0xc49052)
  for (let j = 0; j < 12; j++) {
    const p = vec(Math.cos((tau * j) / 12), Math.sin((tau * j) / 12), 0)
    const k = j % 3 === 0
    metal.rod(
      c.clone().addScaledVector(p, 0.17),
      c.clone().addScaledVector(p, k ? 1.37 : 1.06),
      k ? 0.059 : 0.034,
      0xe5b865,
      0.042,
    )
    metal.ellipsoid(c.clone().addScaledVector(p, 0.86), 0.051, 0.059, 0.057, 0x89a9ad)
    if (k) {
      const d = vec(-p.y, p.x, 0)
      for (const side of [-1, 1]) {
        const root = c.clone().addScaledVector(p, 0.89)
        const tip = c.clone().addScaledVector(p, 1.31)
        const mid = c
          .clone()
          .addScaledVector(p, 1.04)
          .addScaledVector(d, 0.093 * side)
        metal.stem([root, mid, tip], [0.033, 0.028, 0.004], 6, new T.Color(0xe0a658))
      }
    }
  }
  metal.ellipsoid(c, 0.227, 0.227, 0.11, 0xeabb68, 20)
  metal.rod(vec(c.x, -0.51, c.z), vec(c.x, 2, c.z), 0.137, 0x836343, 0.72)
  install()
}

// Differential weathering leaves broad shelves of harder iron-rich stone
// separated by fine pale fractures. Keep the original pass and tower clear.
export function redCliffs(w: World, x: number, z: number) {
  const { origin, place } = studio(w, x, z)
  const rand = seedRandom(1517)
  const rock = new Cast()
  for (let j = 0; j < 26; j++) {
    const a = j * 2.39996
    const p = spin(a, Math.sqrt(rand()) * (j < 5 ? 4.38 : 10.74)).add(vec(-8.42, 0, -14.1))
    if (p.x > -0.83 && p.z > -10) continue
    p.y = ground(x + p.x, z + p.z) - origin.y - 1.58
    const height = j < 5 ? rand() * 7.75 + 10.11 : rand() ** 2 * 10.37 + 2.21
    const base = 1.86 + rand() * 1.31
    const lean = spin(a + 0.67, rand() * 1.63)
    const levels = 12 + Math.ceil(2.87 * height)
    const corners = 21
    for (let k = 0; k <= levels; k++) {
      const f = k / levels
      const heightY = f * (height + 2.11) - 2.11
      const layer = heightY + p.y + 0.074 * p.x
      const strata =
        0.62 * Math.sin(layer * 3.17) + 0.31 * Math.sin(layer * 1.3) + 0.41 * noise(layer * 0.71, 7.19)
      const shelf = Math.pow(Math.max(0, Math.sin(layer * 2.42 + 0.16 * Math.sin(layer))), 5)
      const radius =
        base * (1.16 - 0.64 * f + 0.073 * strata + 0.12 * shelf) * (k === levels ? 0.001 : 1)
      for (let i = 0; i <= corners; i++) {
        const theta = (tau * i) / corners
        const wave = Math.cos(4 * theta + 1.1 * a) * 0.062 + 0.081 * Math.sin(theta * 7 + 0.36 * f + a)
        const r = radius * (1 + wave + 0.08 * noise(Math.cos(theta) * 4, f * 13))
        const q = p
          .clone()
          .addScaledVector(lean, f)
          .add(spin(theta, r, heightY + 0.18 * Math.sin(theta + f) * r))
        const n = spin(theta, 1, k === levels ? 4 : 0.09 + 0.42 * Math.cos(layer * 3.2)).normalize()
        const c = new T.Color(j % 3 ? 0xe09065 : 0xc9764d)
          .lerp(new T.Color(0xffc696), 0.64 * shelf)
          .multiplyScalar(0.8 + 0.23 * strata)
        const id = rock.vertex(q, n, c, i / corners, layer)
        if (i && k) rock.quad(id - corners - 2, id - 1, id, id - corners - 1)
      }
    }
  }
  const m = stoneMaterial(
    { ...w.maps, palette: { ...w.maps.palette, snow: origin.y + 58, rockTint: 0xfff7dc } },
    0.257,
  )
  m.vertexColors = true
  m.side = T.DoubleSide
  place(rock, m, origin, 0, 1, 410)
  const talus: Parameters<typeof batch>[3] = []
  for (let i = 0; i < 116; i++) {
    const p = spin(i * 2.4, rand() * 8.1 + 3).add(vec(-8.42, 0, -14.1))
    if (p.x > -0.92 && p.z > -11.63) continue
    const r = 0.13 + rand() ** 2 * 1.29
    talus.push({
      x: x + p.x,
      z: z + p.z,
      y: ground(x + p.x, z + p.z) - r * 0.13,
      sx: r,
      sy: r * (0.54 + 0.54 * rand()),
      sz: r * 0.78,
      yaw: i * 1.44,
      tint: i % 2 ? 0xdb8c5b : 0xc99372,
    })
  }
  const gravel = batch(w.scene, outcrop(12, 3), stoneMaterial(w.maps), talus)
  w.detail.push((eye) => {
    gravel.visible = eye.distanceToSquared(origin) < 136 ** 2
  })
}

export function winterDen(w: World, x: number, z: number) {
  const { origin, timber: wood, install, place } = studio(w, x, z)
  const rand = seedRandom(1843)
  const stone: Parameters<typeof batch>[3] = []
  for (let j = 0; j < 29; j++) {
    const a = j * 2.4
    const p = spin(a, rand() * 5.4).add(vec(5.83, 0, -9.11))
    const size = j < 4 ? 1.54 + 2.4 * rand() : 0.28 + rand() * 1.43
    stone.push({
      x: x + p.x,
      y: ground(x + p.x, z + p.z) - size * 0.29,
      z: z + p.z,
      sx: size * 1.26,
      sy: size,
      sz: size * 0.81,
      yaw: a,
      tint: 0xcbdbec,
    })
  }
  const rocks = batch(w.scene, outcrop(27, 6), stoneMaterial(w.maps), stone)
  w.structures.push(rocks)
  w.detail.push((eye) => {
    rocks.visible = eye.distanceToSquared(origin) < 151 ** 2
  })
  // A wind-felled pine with a split bole and battered branch stubs.
  const a = vec(-6.29, 0.48, -4.37),
    b = vec(-2.63, 0.31, -11.96)
  a.y += ground(x + a.x, z + a.z) - origin.y
  b.y += ground(x + b.x, z + b.z) - origin.y
  const axis = b.clone().sub(a).normalize()
  const side = axis
    .clone()
    .cross(vec(0, 1, 0))
    .normalize()
  const up = side.clone().cross(axis).normalize()
  const core = new Cast()
  const bole = Array.from({ length: 17 }, (_, i) => {
    const f = i / 16
    return a
      .clone()
      .lerp(b, f)
      .addScaledVector(side, 0.079 * Math.sin(f * 4.91))
      .addScaledVector(up, 0.118 * Math.sin(f * 6.14))
  })
  wood.stem(
    bole,
    bole.map((_, i) => 0.49 - 0.0147 * i),
    18,
    new T.Color(0xa9816b),
  )
  for (const end of [false, true]) {
    const center = end ? b : a
    const r = end ? 0.25 : 0.49
    for (let j = 0; j <= 31; j++)
      for (let k = 0; k <= 46; k++) {
        const d = j / 31,
          angle = (k * tau) / 46
        const radius = r * d * (1 + 0.033 * Math.sin(angle * 7) + 0.067 * Math.sin(3 * angle))
        const n = axis.clone().multiplyScalar(end ? 1 : -1)
        const p = center
          .clone()
          .addScaledVector(side, radius * Math.cos(angle))
          .addScaledVector(up, radius * Math.sin(angle))
        const crack = 0.021 * (Math.sin(9 * angle + 0.17 * j) + Math.sin(4 * angle)) * d
        p.addScaledVector(n, crack)
        const c = new T.Color(j === 31 ? 0x694226 : 0xb58b61).multiplyScalar(
          0.88 + 0.29 * Math.sin(j * 1.7) + 0.11 * Math.cos(k),
        )
        const q = core.vertex(p, n, c, d, k / 46)
        if (j && k) core.quad(q - 48, q - 1, q, q - 47)
      }
  }
  for (let j = 0; j < 27; j++) {
    const f = 0.08 + 0.89 * rand(),
      angle = rand() * tau
    const p = a.clone().lerp(b, f)
    const v = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
    const end = p
      .clone()
      .addScaledVector(v, 0.44 + 0.97 * rand())
      .addScaledVector(axis, 0.61)
    const crotch = p.clone().lerp(end, 0.63).addScaledVector(up, 0.13)
    wood.stem([p, crotch, end], [0.081, 0.039, 0.014], 7, new T.Color(0x9f7864))
    if (j % 3 !== 0)
      for (const s of [-1, 1]) {
        const q = crotch
          .clone()
          .lerp(end, 0.69)
          .addScaledVector(axis, s * 0.31)
          .addScaledVector(side, -s * 0.29)
        wood.stem(
          [crotch, q, q.clone().addScaledVector(v, 0.21)],
          [0.019, 0.01, 0.002],
          4,
          new T.Color(0x96735a),
        )
      }
  }
  for (let k = 0; k < 19; k++) {
    const f = (k * tau) / 19
    const r = up.clone().multiplyScalar(Math.sin(f)).addScaledVector(side, Math.cos(f))
    const p = a.clone().addScaledVector(r, 0.42)
    const end = p.clone().addScaledVector(axis, -(rand() ** 2) * 0.42)
    wood.rod(p, end, 0.071, 0xbc917a, 0.07)
    core.rod(p.clone().addScaledVector(r, -0.044), end, 0.037, 0xc4986c, 0.035)
  }
  place(
    core,
    new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.87 }),
    origin,
    0,
    1,
    64,
  )
  install()
}
