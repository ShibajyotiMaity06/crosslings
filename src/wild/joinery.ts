import * as T from 'three'
import { Surface } from './branch'
import { tau, vec } from './artisan'
import { clearSight } from './sight'
import type { World } from './world'

// Each atlas panel includes a 1/64 margin. Keep all samples inside its
// gutter even when a swaying sail is seen nearly edge-on.
export class Timber extends Surface {
  corner(p: T.Vector3, n: T.Vector3, tint: number, tile: number, u: number, v: number, shade = 1) {
    return this.vertex(
      p,
      n,
      new T.Color(tint).multiplyScalar(shade),
      ((tile % 4) + 0.017 + 0.966 * u) / 4,
      1 - (Math.floor(tile / 4) + 0.983 - 0.966 * v) / 4,
    )
  }
  face(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    tile: number,
    tint = 0xffffff,
    occlusion = 1,
  ) {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize()
    const i = this.corner(a, n, tint, tile, 0, 0)
    this.corner(b, n, tint, tile, 1, 0)
    this.corner(c, n, tint, tile, 1, 1, occlusion)
    this.corner(d, n, tint, tile, 0, 1, occlusion)
    this.quad(i, i + 1, i + 2, i + 3)
  }
  triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, tile: number, tint = 0xffffff) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const i = this.corner(a, n, tint, tile, 0, 0)
    this.corner(b, n, tint, tile, 1, 0)
    this.corner(c, n, tint, tile, 0.5, 1, 0.69)
    this.index.push(i, i + 1, i + 2)
  }
  beam(a: T.Vector3, b: T.Vector3, width: number, tint = 0xffffff, tile = 6, end = 1, sides = 4) {
    const n = b.clone().sub(a).normalize()
    const sx = (Math.abs(n.y) > 0.86 ? vec(0, 0, 1) : vec(0, 1, 0)).cross(n).normalize()
    const sy = n.clone().cross(sx)
    const ring = (i: number) =>
      sx
        .clone()
        .multiplyScalar(Math.cos(((i + 0.5) * tau) / sides))
        .addScaledVector(sy, Math.sin(((i + 0.5) * tau) / sides))
        .multiplyScalar(width)
    let s = ring(0)
    for (let i = 0; i < sides; i++) {
      const t = ring(i + 1)
      this.face(
        s.clone().add(a),
        t.clone().add(a),
        b.clone().addScaledVector(t, end),
        b.clone().addScaledVector(s, end),
        tile,
        tint,
      )
      s = t
    }
  }
  box(p: T.Vector3, w: number, h: number, d: number, tile: number, tint = 0xffffff, angle = 0) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const q = (i: number, y: number) => {
      const x = i === 0 || i === 3 ? -w * 0.5 : w * 0.5,
        z = i < 2 ? d * 0.5 : -d * 0.5
      return vec(p.x + x * c + z * s, p.y + y * h * 0.5, p.z + z * c - x * s)
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(q(i, -1), q(j, -1), q(j, 1), q(i, 1), tile, tint, 0.88)
    }
    this.face(q(0, 1), q(1, 1), q(2, 1), q(3, 1), tile, tint)
    this.face(q(3, -1), q(2, -1), q(1, -1), q(0, -1), tile, tint)
  }
  profile(at: T.Vector3, rings: [number, number, number, number][], sides = 12, yaw = 0) {
    const pos = (i: number, j: number) => {
      const [r, y] = rings[j],
        a = (tau * i) / sides + yaw
      return vec(at.x + Math.cos(a) * r, at.y + y, at.z + Math.sin(a) * r)
    }
    for (let j = 1; j < rings.length; j++) {
      const [, , tile, tint] = rings[j]
      for (let i = 0; i < sides; i++) {
        this.face(pos(i + 1, j - 1), pos(i, j - 1), pos(i, j), pos(i + 1, j), tile, tint, 0.84)
      }
    }
  }
}

export function harbourMaterial(w: World) {
  const m = new T.MeshStandardMaterial({
    map: w.maps.harbour,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.81,
  })
  m.customProgramCacheKey = () => 'harbour-lights'
  m.onBeforeCompile = (s) => {
    s.uniforms.surfaces = { value: w.maps.harbourNR }
    s.uniforms.irradiance = { value: w.maps.quays }
    s.uniforms.grainField = { value: w.maps.weather }
    s.uniforms.dusk = w.sky.night
    s.uniforms.storm = w.maps.wetness
    s.uniforms.clock = w.maps.time
    const world = 'varying vec3 harbourPoint;varying vec2 bakedUV;\n'
    s.vertexShader =
      world +
      'attribute vec2 irradianceUV;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
       #include <project_vertex>
       harbourPoint=(modelMatrix*vec4(transformed,1.)).xyz;
       bakedUV=irradianceUV;
    `,
      )
    s.fragmentShader =
      world +
      'uniform sampler2D surfaces,irradiance,grainField; uniform float dusk,storm,clock;\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
       vec3 skin=texture2D(surfaces,vMapUv).rgb;
       // Set the black point above the maximum YUV ringing of the normals.
       float glow=smoothstep(.42,.91,skin.b);
       float roughnessFactor=mix(.84-.37*storm,.23,glow);
       vec3 field=texture2D(irradiance,bakedUV).rgb;
       vec3 ink=texture2D(grainField,harbourPoint.xz*.032+harbourPoint.xy*vec2(.017,.053)).rgb;
       float waterline=1.-smoothstep(.0,.74,harbourPoint.y+ink.g*.26);
       diffuseColor.rgb*=1.-.21*storm;
       diffuseColor.rgb*=mix(vec3(1.),vec3(.32,.64,.59),waterline)*(.69+.43*ink.r+.16*ink.g);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.89,1.17),.47*(1.-field.g));
       diffuseColor.rgb*=1.-.13*glow;
    `,
        )
        .replace(
          '#include <aomap_fragment>',
          `
       #include <aomap_fragment>
       float air=.142+.92*pow(field.r,1.32);
       float exposure=.26+.74*field.g;
       reflectedLight.indirectDiffuse*=air;
       reflectedLight.directDiffuse*=exposure*(.47+.57*field.r);
       reflectedLight.directSpecular*=exposure;
       reflectedLight.indirectSpecular*=air;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
       // Scale each face's normal relief in tangent space. Flat sprites
       // and narrow ropework use the same (possibly mirrored) atlas.
       vec3 dpdx=dFdx(-vViewPosition);
       vec3 dpdy=dFdy(-vViewPosition);
       vec3 t1=cross(dpdy,normal),t2=cross(normal,dpdx);
       vec2 a=dFdx(vMapUv),b=dFdy(vMapUv);
       vec3 tu=t1*a.x+t2*b.x,tv=t1*a.y+t2*b.y;
       float gain=inversesqrt(max(1.e-12,max(dot(tu,tu),dot(tv,tv))));
       normal=normalize(normal+gain*((skin.r-.5)*tu+(skin.g-.5)*tv)*1.17);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
       float candle=.89+.11*sin(2.4*clock+dot(harbourPoint,vec3(.14,.41,.61)));
       float room=.76+.24*cos(.714*harbourPoint.y+.48*harbourPoint.x+.17*harbourPoint.z);
       outgoingLight+=vec3(1.94,.61,.092)*glow*room*candle*(.085+1.33*dusk);
       outgoingLight+=field.b*field.b*candle*vec3(1.48,.56,.091)*(.16+1.4*dusk)*(.12+diffuseColor.rgb);
       #include <opaque_fragment>
    `,
        )
  }
  clearSight(m, w.maps)
  return m
}
export function build(w: World, kit: Timber, m: T.Material, name: string, near?: number) {
  const mesh = new T.Mesh(kit.geometry(), m)
  const g = mesh.geometry
  // (0,0) is the neutral white-light swatch for moving or minute details.
  g.setAttribute(
    'irradianceUV',
    new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
  )
  mesh.name = name
  mesh.receiveShadow = mesh.castShadow = true
  mesh.geometry.computeBoundingSphere()
  w.scene.add(mesh)
  if (near) {
    const center = mesh.geometry.boundingSphere!.center
    w.detail.push((eye) => {
      mesh.visible = eye.distanceToSquared(center) < near * near
    })
  }
  return mesh
}
