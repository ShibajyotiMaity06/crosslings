import * as T from 'three'
import { Surface } from './branch'
import { ground } from './land'
import { clearSight } from './sight'
import { pbr, type Surfaces } from './terrain'
import type { World } from './world'

export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const tau = 2 * Math.PI
export const spin = (a: number, r: number, y = 0) => vec(Math.cos(a) * r, y, Math.sin(a) * r)
const dye = (hex: number) => new T.Color(hex)
type Ring = [number, number, number, number, number?]
// A sweep along a smooth centreline with independent radii. The reference
// vector fixes the plane of the profile through tight bends in the casting.
export class Cast extends Surface {
  sweep(profile: Ring[], color: number, sides = 12, subdivide = 2, reference = vec(0, 0, 1)) {
    const centers = profile.map(([x, y, z]) => vec(x, y, z))
    const curve = new T.CatmullRomCurve3(centers)
    const n = (profile.length - 1) * subdivide
    const c = dye(color)
    let length = 0
    const prev = centers[0].clone()
    const get = (i: number, k: 3 | 4) => {
      const row = profile[Math.max(0, Math.min(profile.length - 1, i))]
      return row[k] ?? row[3]
    }
    function radius(i: number, k: 3 | 4) {
      const f = i / subdivide,
        j = Math.floor(f),
        t = f - j
      const a = get(j - 1, k),
        b = get(j, k),
        c = get(j + 1, k),
        d = get(j + 2, k)
      return Math.max(
        0.0001,
        b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))),
      )
    }
    let side = reference.clone()
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n),
        axis = curve.getTangent(i / n)
      const up = side.clone().cross(axis)
      if (up.lengthSq() < 0.0001)
        up.copy(Math.abs(axis.y) > 0.91 ? vec(1, 0, 0) : vec(0, 1, 0)).cross(axis)
      up.normalize()
      side = axis.clone().cross(up).normalize()
      const h = radius(i, 3),
        w = radius(i, 4)
      const along = Math.max(
        0.00001,
        curve.getPoint(Math.min((i + 1) / n, 1)).distanceTo(curve.getPoint(Math.max((i - 1) / n, 0))),
      )
      const dh = radius(Math.min(n, i + 1), 3) - radius(Math.max(i - 1, 0), 3)
      const dw = radius(Math.min(n, i + 1), 4) - radius(Math.max(i - 1, 0), 4)
      length += p.distanceTo(prev)
      prev.copy(p)
      for (let k = 0; k <= sides; k++) {
        const a = (k * tau) / sides,
          s = Math.sin(a),
          u = Math.cos(a)
        const q = p
          .clone()
          .addScaledVector(up, h * u)
          .addScaledVector(side, w * s)
        const norm = up
          .clone()
          .multiplyScalar(u / h)
          .addScaledVector(side, s / w)
        norm.addScaledVector(axis, -((dh * u * u) / h + (dw * s * s) / w) / along).normalize()
        const tint = c.clone().multiplyScalar(0.88 + 0.16 * norm.y + 0.036 * Math.sin(5 * a + i * 0.67))
        const id = this.vertex(q, norm, tint, k / sides, length)
        if (i && k) this.quad(id - sides - 2, id - sides - 1, id, id - 1)
      }
    }
  }
  ring(
    c: T.Vector3,
    x: T.Vector3,
    y: T.Vector3,
    r: number,
    w: number,
    col: number,
    count = 48,
    steps = 7,
  ) {
    const z = x.clone().cross(y).normalize()
    const color = dye(col)
    for (let j = 0; j <= count; j++) {
      const a = (j * tau) / count
      const radial = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a))
      const pt = c.clone().addScaledVector(radial, r)
      for (let k = 0; k <= steps; k++) {
        const normal = radial
          .clone()
          .multiplyScalar(Math.cos((k * tau) / steps))
          .addScaledVector(z, Math.sin((k * tau) / steps))
        const i = this.vertex(pt.clone().addScaledVector(normal, w), normal, color, k / steps, j / count)
        if (j && k) this.quad(i - steps - 2, i - 1, i, i - steps - 1)
      }
    }
  }
  ellipsoid(p: T.Vector3, rx: number, ry: number, rz: number, col: number, segments = 12) {
    const tint = dye(col),
      rings = Math.ceil(segments * 0.6)
    for (let j = 0; j <= rings; j++) {
      const angle = (Math.PI * j) / rings
      for (let i = 0; i <= segments; i++) {
        const normal = spin((i * tau) / segments, Math.sin(angle), Math.cos(angle))
        const q = vec(normal.x * rx, normal.y * ry, normal.z * rz).add(p)
        normal.set(normal.x / rx, normal.y / ry, normal.z / rz).normalize()
        const k = this.vertex(q, normal, tint, i / segments, j / rings)
        if (i && j) this.quad(k - segments - 2, k - 1, k, k - segments - 1)
      }
    }
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, color: number, taper = 1, sides = 7) {
    this.stem([a, b], [r, r * taper], sides, dye(color))
  }
}

// Bronze develops cool verdigris in its pits and brighter highlights along
// exposed ridges. A low angle sky reflection supplies the grazing light.
export function bronze(maps: Surfaces) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.57,
    roughness: 0.38,
    side: T.DoubleSide,
  })
  m.onBeforeCompile = (s) => {
    s.uniforms.etch = { value: maps.weather }
    s.uniforms.storm = maps.wetness
    s.uniforms.skyEdge = maps.horizon
    s.vertexShader =
      'varying vec3 mineral;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmineral=position;')
    s.fragmentShader =
      'varying vec3 mineral;uniform sampler2D etch;uniform vec3 skyEdge;uniform float storm;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     vec2 surface=mineral.xy+mineral.zy*vec2(.63,.31)+mineral.z*vec2(.21,-.87);
     vec3 oxide=texture2D(etch,surface*.17).rgb;
     vec3 salt=texture2D(etch,surface*.76).rgb;
     float patina=smoothstep(.52,.88,oxide.r*.65+oxide.g*.39+salt.b*.28);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.074,.255,.178),patina*.86)*(.8+.42*salt.g);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(.25+.38*patina+salt.b*.13-storm*.2,.14,.79);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     normal=normalize(normal+(.038+.081*patina)*(salt-.5));
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     float glancing=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
     float lit=.37+.55*max(0.,inverseTransformDirection(normal,viewMatrix).y);
     outgoingLight+=skyEdge*lit*(.045+.39*glancing)*(1.-.64*patina);
     #include <opaque_fragment>
   `,
        )
  }
  return m
}

export function studio(w: World, x: number, z: number) {
  const origin = vec(x, ground(x, z), z)
  const metal = new Cast(),
    timber = new Cast(),
    glass = new Cast()
  function place(
    surface: Surface,
    material: T.Material,
    at = origin,
    yaw = 0,
    scale = 1,
    range = 190,
    shadow = true,
  ) {
    if (!surface.index.length) return
    clearSight(material, w.maps)
    const mesh = new T.Mesh(surface.geometry(), material)
    mesh.position.copy(at)
    mesh.scale.setScalar(scale)
    mesh.rotation.y = yaw
    mesh.receiveShadow = true
    mesh.castShadow = shadow
    mesh.updateMatrixWorld()
    w.scene.add(mesh)
    if (shadow) w.structures.push(mesh)
    w.detail.push((eye) => {
      mesh.visible = eye.distanceToSquared(at) < range * range
    })
    return mesh
  }
  function install(at = origin, yaw = 0, scale = 1, range = 210) {
    if (metal.index.length) place(metal, bronze(w.maps), at, yaw, scale, range)
    if (timber.index.length) {
      const m = pbr(w.maps.bark, w.maps.barkNR)
      m.side = T.DoubleSide
      m.vertexColors = true
      place(timber, m, at, yaw, scale, range)
    }
    if (glass.index.length) {
      const m = new T.MeshStandardMaterial({
        roughness: 0.18,
        metalness: 0.12,
        vertexColors: true,
        side: T.DoubleSide,
      })
      m.emissive.setHex(0xf09634)
      w.detail.push(() => {
        m.emissiveIntensity = 0.52 + w.sky.night.value * 1.35
      })
      place(glass, m, at, yaw, scale, range, false)
    }
  }
  return { metal, timber, glass, place, install, origin }
}
