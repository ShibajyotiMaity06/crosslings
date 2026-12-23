import * as T from 'three'
import { brushClearance } from './sight'
import { botanical } from './botanical'
import { seedRandom } from '../../shared/genes'
import { groundSampler, noise, path, smooth } from './land'
import { groundCover } from './groundcover'
import { Surface } from './branch'
import type { Surfaces } from './terrain'
import type { Palette, Region } from './palette'

const tau = Math.PI * 2
const up = new T.Vector3(0, 1, 0)
const polar = (a: number, d: number, y = 0) => new T.Vector3(Math.cos(a) * d, y, Math.sin(a) * d)
function ribbon(
  builder: Surface,
  p: T.Vector3,
  heading: number,
  length: number,
  lean: number,
  width: number,
  start: T.Color,
  tip: T.Color,
  segments = 3,
  arc = false,
) {
  const side = polar(heading + Math.PI / 2, width)
  for (let i = 0; i <= segments; i++) {
    const f = i / segments
    const spread = arc
      ? Math.sin(f * Math.PI) ** 0.68
      : (1 - f ** 1.66) * (0.82 + 0.22 * Math.sin(f * 4))
    const q = p.clone().add(polar(heading, lean * f * f, length * f - (arc ? 0.12 * length * f * f : 0)))
    const n = polar(heading, 0.32 - 0.39 * f, 1).normalize()
    const c = start.clone().lerp(tip, f)
    const v = builder.vertex(q.clone().addScaledVector(side, -spread), n, c, 0, f)
    builder.vertex(q.clone().addScaledVector(side, spread), n, c.clone().multiplyScalar(0.78), 1, f)
    if (i) builder.quad(v - 2, v - 1, v + 1, v)
  }
}
function tufts(p: Palette, region: Region, close: boolean, distant = false) {
  const buffer = new Surface(),
    rand = seedRandom(881)
  const low = new T.Color(p.fern),
    high = new T.Color(p.tip)
  const broad = ['Jungle', 'Mushroom', 'Ocean'].includes(region)
  const straw = region === 'Desert' || region === 'Range' || region === 'Snow'
  // Both levels share root positions, silhouettes and colours. Nearby leaves
  // also have a rolled edge, folded central rib and a twisting normal.
  const count = broad ? 14 : 17
  for (let j = 0; j < count; j++) {
    const a = j * 2.39996 + rand() * 0.47
    const root = polar(a, Math.sqrt(rand()) * 0.57, -0.099)
    const colour = low.clone().lerp(high, 0.1 + rand() * 0.79)
    const length = 0.49 + rand() * 0.74
    const lean = (0.19 + rand() * 0.72) * (broad ? 1.16 : 1)
    const width = (0.014 + rand() * 0.025) * (broad ? 2.28 : 1.21)
    const twist = (rand() - 0.5) * 1.9
    const curl = rand() ** 2 * (broad ? 0.79 : 0.53)
    const bent = (rand() - 0.52) * 0.57
    const dry = rand() < (straw ? 0.085 : 0.03)
    const edge = dry ? new T.Color(0xb58648) : colour
    const broadTip = broad && j % 3 !== 1
    const seg = close ? 5 : distant ? (broad || j < 7 || curl > 0.3 ? 2 : 1) : j < 8 ? 3 : 2
    const across = close ? 2 : 1
    const dir = polar(a, 1)
    const right = polar(a + Math.PI / 2, 1)
    for (let i = 0; i <= seg; i++) {
      const f = i / seg,
        f2 = f * f,
        f3 = f * f2
      const radius =
        width *
        (broadTip
          ? (0.12 + 0.88 * Math.sin(f * Math.PI)) ** 0.68 * (1 - f ** 4)
          : (1 - f ** 1.6) * (0.86 + 0.15 * Math.sin(f * 4)))
      const q = root
        .clone()
        .addScaledVector(dir, lean * (0.25 * f + 0.9 * f2 - 0.15 * f3))
        .addScaledVector(right, bent * f2)
      q.y += length * (f + 0.14 * f2 - curl * f3)
      const tangent = dir
        .clone()
        .multiplyScalar(lean * (0.25 + 1.8 * f - 0.45 * f2))
        .addScaledVector(right, 2 * bent * f)
      tangent.y = length * (1 + 0.28 * f - 3 * curl * f2)
      tangent.normalize()
      const widthDir = tangent
        .clone()
        .cross(dir)
        .normalize()
        .lerp(right, 0.78)
        .normalize()
        .applyAxisAngle(tangent, twist * f2)
      const n = widthDir.clone().cross(tangent).normalize()
      if (n.y < 0) n.negate()
      n.lerp(up, 0.32).normalize()
      const c = low
        .clone()
        .multiplyScalar(0.125)
        .lerp(colour, 0.9 * f)
      c.lerp(edge, Math.max(0, (f - 0.69) / 0.31))
      for (let k = 0; k <= across; k++) {
        const u = k / across,
          v = u * 2 - 1
        const vec = q.clone().addScaledVector(widthDir, v * radius * (distant && seg === 1 ? 1.26 : 1))
        vec.y += Math.abs(v) * radius * (0.28 + 0.17 * Math.sin(f * 6))
        const normal = n
          .clone()
          .addScaledVector(widthDir, -v * 0.47)
          .normalize()
        const dye = c.clone().multiplyScalar(1 - 0.14 * v)
        const l = buffer.vertex(vec, normal, dye, u, f)
        // At the tip both outside vertices collapse to the same point.
        if (i && k) {
          if (i === seg) buffer.index.push(l - across - 2, l - across - 1, l - 1)
          else buffer.quad(l - across - 2, l - across - 1, l, l - 1)
        }
      }
    }
  }
  return buffer.geometry()
}

function wildflowers(p: Palette, region: Region, version: number) {
  const b = new Surface(),
    rand = seedRandom(730 + version)
  const leaf = new T.Color(p.fern),
    pollen = new T.Color(0xffbf54)
  const ground = new T.Color(p.fern).multiplyScalar(0.54)
  const white = new T.Color(0xfff9cf)
  const petal = new T.Color(p.petal).multiplyScalar(1.15)
  const purple = new T.Color(region === 'Range' || region === 'Sky' ? 0x827ad3 : p.petal)
  const cane = region === 'Swamp' || region === 'Desert' || region === 'Snow' || region === 'Volcano'
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + rand(),
      point = polar(a, 0.27 + rand() * 0.12, -0.12)
    const height = 0.7 + rand() * 0.56
    const top = point.clone().add(polar(a, 0.115, height))
    const mid = point.clone().lerp(top, 0.44).addScaledVector(up, 0.03)
    b.stem([point, mid, top], [0.012, 0.008, 0.005], 4, leaf)
    for (let k = 0; k < 4; k++) {
      ribbon(
        b,
        point.clone().lerp(top, 0.12 + 0.096 * k),
        a + k * 2.39,
        0.29 + rand() * 0.22,
        0.26,
        0.044,
        ground,
        leaf,
        3,
        true,
      )
    }
    if (cane && version === 1) {
      const color = region === 'Swamp' ? new T.Color(0x8f552c) : new T.Color(0xe7cc8c)
      for (let i = 0; i < 16; i++) {
        const angle = i * 2.39996
        const base = top.clone().addScaledVector(up, -i * 0.014)
        ribbon(b, base, angle, 0.1, 0.052, 0.023, color, pollen, 2, true)
      }
    } else if (version === 1) {
      for (let i = 0; i < 14; i++) {
        const angle = i * 2.39996
        const base = top.clone().addScaledVector(up, -i * 0.019)
        const tint = purple.clone().lerp(white, 0.61 * (1 - i / 14))
        for (let n = 0; n < 3; n++)
          ribbon(
            b,
            base,
            angle + (n - 1) * 0.62,
            0.082,
            0.05 + 0.023 * (i / 14),
            0.026,
            purple,
            tint,
            2,
            true,
          )
      }
    } else {
      const count = region === 'Jungle' || region === 'Ocean' ? 6 : 9
      for (let i = 0; i < count; i++) {
        const angle = (i * tau) / count
        const radial = polar(angle, 0.084 + rand() * 0.022)
        const side = polar(angle + Math.PI / 2, 0.027)
        for (let k = 0; k <= 4; k++) {
          const f = k / 4
          const v = top.clone().addScaledVector(radial, f)
          v.y += Math.sin(f * 2.84) * 0.032 + Math.sin(angle) * f * 0.038
          const w = 0.02 + Math.sin(f * Math.PI) ** 0.59
          const color = pollen.clone().lerp(petal, Math.min(1, f * 1.75))
          const id = b.vertex(v.clone().addScaledVector(side, -w), up, color, 0, f)
          b.vertex(v.clone().addScaledVector(side, w), up, color, 1, f)
          if (k) b.quad(id - 2, id - 1, id + 1, id)
        }
      }
      b.stem(
        [top, top.clone().addScaledVector(up, 0.032), top.clone().addScaledVector(up, 0.041)],
        [0.035, 0.025, 0.001],
        9,
        pollen,
      )
    }
  }
  return b.geometry()
}
function fern(p: Palette, region: Region) {
  const f = new Surface(),
    rand = seedRandom(5439)
  const base = new T.Color(p.fern),
    tip = new T.Color(p.tip)
  const succulent = region === 'Desert' || region === 'Ocean' || region === 'Volcano'
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39
    const reach = 0.47 + rand() * 0.62,
      rise = 0.62 + rand() * 0.47
    if (succulent) {
      ribbon(f, new T.Vector3(0, -0.07, 0), a, rise, reach, 0.184, base, tip, 6, true)
      continue
    }
    const points = Array.from({ length: 12 }, (_, j) =>
      polar(a, (j * reach) / 11, Math.sin((j / 11) * 2.38) * rise - 0.052),
    )
    f.stem(
      points,
      points.map((_, j) => 0.018 - j * 0.0015),
      3,
      base,
    )
    for (let k = 2; k < 12; k++) {
      const length = (0.14 + 0.23 * Math.sin((k / 13) * Math.PI)) * (1 - k * 0.034)
      for (const s of [-1, 1])
        ribbon(
          f,
          points[k],
          a + s * 0.96,
          0.064 + length * 0.14,
          length,
          0.035,
          base,
          base.clone().lerp(tip, 0.19 + (0.45 * k) / 12),
          4,
          true,
        )
    }
  }
  return f.geometry()
}

function coverMaterial(t: Surfaces, flowers = false) {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  mat.customProgramCacheKey = () => (flowers ? 'flower' : 'meadow')
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = t.time
    s.uniforms.flex = t.wind
    s.uniforms.petPos = t.eyeTarget
    s.uniforms.moisture = t.wetness
    const detail = 'varying vec2 bladeUv;\n'
    s.vertexShader =
      detail +
      brushClearance +
      'uniform float wind,flex;uniform vec3 petPos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    bladeUv=uv;
    vec3 pos=instanceMatrix[3].xyz;
    // A blade bends away from the animal, then springs back into the breeze.
    vec2 offset=pos.xz-petPos.xz;
    float press=(1.-smoothstep(.12,.68,length(offset)))*(1.-smoothstep(.84,1.45,petPos.y-pos.y));
    transformed.y*=1.-.71*press;
    transformed.xz+=offset*mat2(instanceMatrix)*press*max(.0,position.y)*2.2;
    float wave=sin(wind*1.56+dot(pos.xz,vec2(.85,.47)))+.42*sin(wind*2.02+pos.z*2.2+position.x);
    transformed.xz+=vec2(.16,.071)*flex*wave*max(.0,position.y)*max(.0,position.y);
    float cameraDist=distance(pos.xz,cameraPosition.xz);
    float horizon=1.-smoothstep(21.,30.,cameraDist);
    float below=smoothstep(.06,1.6,cameraDist);
    transformed.y*=horizon*(.27+.73*below)*clearance(pos,petPos);
   `,
      )
    s.fragmentShader =
      detail +
      'uniform float moisture;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal*=faceDirection;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float midrib=abs(bladeUv.x*2.-1.);
    float visible=1.-smoothstep(.095,.54,fwidth(bladeUv.x));
    float rib=1.-smoothstep(.0,.095,midrib);
    float veins=abs(fract(bladeUv.y*14.-midrib*.74+.13*sin(8.*bladeUv.y))-.5);
    float fringe=.103*smoothstep(.75,1.,midrib);
    float striae=.046*sin(48.*midrib+bladeUv.y*4.);
    float filament=visible*(striae+.22*rib+fringe+.079*(1.-smoothstep(.0,.15,veins)));
    float fresnel=1.-abs(dot(normal,normalize(vViewPosition)));
    float bladeSheen=pow(max(0.,fresnel),4.)*(.04+.17*moisture);
    outgoingLight*=1.02+filament-.27*moisture;
    outgoingLight+=diffuseColor.rgb*(${flowers ? '.105' : '.05'}+.14*smoothstep(.3,1.,bladeUv.y)+bladeSheen);
    #include <opaque_fragment>
   `,
        )
  }
  return mat
}
export function meadow(scene: T.Scene, t: Surfaces) {
  const litter = groundCover(scene, t)
  const flowers = botanical(scene, t)
  const sample = groundSampler()
  const p = t.palette,
    m = coverMaterial(t),
    fm = coverMaterial(t, true)
  const blades = new T.InstancedMesh(tufts(p, t.region, false), m, 8050)
  const sweep = new T.InstancedMesh(tufts(p, t.region, false, true), m, 6200)
  sweep.name = 'Distant grass'
  const close = new T.InstancedMesh(tufts(p, t.region, true), m, 642)
  close.name = 'Near grass'
  blades.name = 'Field grass'
  const daisy = new T.InstancedMesh(wildflowers(p, t.region, 0), fm, 118)
  const spire = new T.InstancedMesh(wildflowers(p, t.region, 1), fm, 92)
  const ferns = new T.InstancedMesh(fern(p, t.region), m, 103)
  const meshes = [close, blades, sweep, daisy, spire, ferns]
  for (const i of meshes) {
    i.layers.set(1)
    i.receiveShadow = true
    i.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(i)
  }
  const dummy = new T.Object3D(),
    tint = new T.Color()
  function add(
    mesh: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a: number,
    dim: number,
  ) {
    const i = mesh.count
    if (i === mesh.instanceMatrix.count) return
    // Consume the same random sequence whether a blade is seen or not.
    // Otherwise turning the camera would move its neighbours.
    cell.center.set(x, y + h * 0.42, z)
    cell.radius = 1.68 + 0.125 * cell.center.distanceTo(lastCamera)
    if (!frustum.intersectsSphere(cell)) return
    dummy.position.set(x, y, z)
    dummy.rotation.y = a
    dummy.scale.set(w, h, w)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, tint.setScalar(dim))
    mesh.count = i + 1
  }
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    cell = new T.Sphere()
  const lastCamera = new T.Vector3(0, -1e4, 0),
    direction = new T.Vector3(),
    previousDir = new T.Vector3()
  let ratio = 0,
    wasTitle = false
  function update(x: number, z: number, camera: T.PerspectiveCamera, title: boolean) {
    camera.getWorldDirection(direction)
    if (
      ratio === camera.aspect &&
      wasTitle === title &&
      lastCamera.distanceToSquared(camera.position) < 1.21 &&
      previousDir.dot(direction) > 0.994
    )
      return
    lastCamera.copy(camera.position)
    previousDir.copy(direction)
    ratio = camera.aspect
    wasTitle = title
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    litter.update(x, z, frustum)
    flowers.update(x, z, frustum)
    for (const m of meshes) m.count = 0
    for (let u = Math.floor(x) - 28; u <= x + 28; u++)
      for (let v = Math.floor(z) - 28; v <= z + 28; v++) {
        const d = (u - x) ** 2 + (v - z) ** 2
        if (d > 790) continue
        // Cull whole rooted patches, with enough margin for the next camera
        // update, a full wind gust, and the tallest flowers on a steep grade.
        cell.center.set(u + 0.5, sample(u + 0.5, v + 0.5) + 0.4, v + 0.5)
        cell.radius = 2.63 + 0.118 * cell.center.distanceTo(camera.position)
        if (!frustum.intersectsSphere(cell)) continue
        const distance = cell.center.distanceToSquared(camera.position)
        const nearby = distance < 3.27 ** 2,
          distant = distance > 8.4 ** 2
        const roll = seedRandom(7207 * u + v + 6548)
        const patch = noise(u * 0.235, v * 0.235)
        const flower = noise(u * 0.273 + 3, v * 0.285)
        const n = d < 49 ? 10 : d < 132 ? 5 : d < 298 ? 2 : 1
        for (let j = 0; j < n; j++) {
          const px = u + roll(),
            pz = v + roll()
          if (roll() > p.cover) continue
          const y = sample(px, pz)
          const trail = smooth(0.51, 2.31, path(px, pz) + roll() * 0.62)
          if (y < 0.6 || y > p.canopy + 15 || trail < 0.085) continue
          const alpine = smooth(p.snow - 17, p.snow + 14, y)
          const scale = trail * (0.88 + 0.21 * patch) * (t.region === 'Snow' ? 1 : 1 - 0.78 * alpine)
          const width = (0.34 + roll() * 0.31) * (d < 49 ? 1 : d < 132 ? 1.28 : 1.69)
          const clear =
            title && pz > z - 0.28 ? smooth(0.46, 1.53, Math.abs(px - x + (pz - z) * 0.128)) : 1
          const ht = (0.219 + roll() * 0.427 + 0.173 * patch) * scale * (0.32 + 0.68 * clear)
          const k = 0.87 + roll() * 0.62
          const grass =
            nearby && close.count < close.instanceMatrix.count ? close : distant ? sweep : blades
          add(grass, px, y - 0.028, pz, width * scale, ht, roll() * tau, k)
          if (flower > 0.21 && roll() < 0.14 && scale > 0.43 && clear > 0.42) {
            const type = patch > 0.26 || t.region === 'Swamp' ? spire : daisy
            const h = ht * 1.18 + 0.07
            add(type, px, y, pz, h, h, roll() * tau, 0.89 + 0.35 * roll())
          } else if (patch > 0.12 && roll() < 0.029 && scale > 0.6 && Math.hypot(px, pz - 300) > 5.1) {
            const w = scale * (0.47 + roll() * 0.47)
            add(ferns, px, y, pz, w, w, roll() * tau, k)
          }
        }
      }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  return { update }
}
