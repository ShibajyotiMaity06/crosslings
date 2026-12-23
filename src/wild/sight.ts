import * as T from 'three'
import { ground } from './land'
import type { Surfaces } from './terrain'

const prepared = new WeakSet<T.Material>()

// Fade only occluders between the lens and the animal, independent of the
// depth and shadow passes. Wide falloff avoids a sharp cutout in leaf fans.
export function clearSight(m: T.Material, t: Surfaces, foliage = false) {
  if (prepared.has(m)) return
  prepared.add(m)
  const old = m.onBeforeCompile.bind(m)
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + '-sight-' + (foliage ? 1 : 0)
  m.onBeforeCompile = (s, r) => {
    old(s, r)
    s.uniforms.eyeTarget = t.eyeTarget
    s.vertexShader =
      'varying vec3 viewRay;\n' +
      s.vertexShader.replace(
        '#include <logdepthbuf_vertex>',
        'viewRay=mvPosition.xyz;\n#include <logdepthbuf_vertex>',
      )
    s.fragmentShader =
      'varying vec3 viewRay; uniform vec3 eyeTarget;\n' +
      s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
   vec3 toPet=(viewMatrix*vec4(eyeTarget,1.)).xyz;
   if(viewRay.z>toPet.z+.12&&toPet.z<0.){
    vec2 dist=(viewRay.xy-toPet.xy*viewRay.z/toPet.z);
    float radius=${foliage ? '1.18' : '.875'}*clamp(viewRay.z/toPet.z+.74,.72,1.31);
    float show=smoothstep(radius*.68,radius,length(dist))*smoothstep(.29,.79,-viewRay.z);
    float dith=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
    if(show<=dith)discard;
   }`,
      )
  }
}

export function sightLine(structures: T.Object3D[]) {
  const ray = new T.Raycaster(),
    axis = new T.Vector3(),
    sample = new T.Vector3()
  const hits: T.Intersection[] = []
  let distance = 10
  const previous = new T.Vector3(1e5, 1e5, 1e5),
    previousAim = previous.clone()
  let limit = 10
  return (position: T.Vector3, aim: T.Vector3, dt: number) => {
    const extent = position.distanceTo(aim)
    axis.copy(position).sub(aim).normalize()
    if (previous.distanceToSquared(position) > 0.0004 || previousAim.distanceToSquared(aim) > 0.0004) {
      previous.copy(position)
      previousAim.copy(aim)
      limit = extent
      // Step toward the camera, stopping in front of the first intervening ridge.
      for (let d = 0.48; d < extent; d += 0.26) {
        sample.copy(aim).addScaledVector(axis, d)
        if (ground(sample.x, sample.z) + 0.24 > sample.y) {
          limit = d - 0.3
          break
        }
      }
      hits.length = 0
      ray.set(aim, axis)
      ray.near = 0.4
      ray.far = extent
      ray.intersectObjects(structures, false, hits)
      if (hits.length) limit = Math.min(limit, hits[0].distance - 0.32)
    }
    limit = Math.max(Math.min(2.23, extent), limit)
    distance = Math.min(limit, distance + Math.max(0.016, dt) * 4.4)
    position.copy(aim).addScaledVector(axis, distance)
  }
}
