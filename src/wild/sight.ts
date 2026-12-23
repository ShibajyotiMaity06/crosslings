import * as T from 'three'
import { groundSampler } from './land'
import type { Surfaces } from './terrain'

const prepared = new WeakSet<T.Material>()

// Clear only foliage near the lens-to-animal segment. In particular a steep
// hillside can put a plant at eye level even a few metres behind the fox.
export const brushClearance = `
float clearance(vec3 root,vec3 target){
 vec3 toward=cameraPosition-target;
 vec3 offset=root-target;
 float f=clamp(dot(offset.xz,toward.xz)/max(.01,dot(toward.xz,toward.xz)),0.,1.);
 vec3 deviation=offset-toward*f;
 float behind=smoothstep(.02,.22,f);
 float raised=smoothstep(-1.62,-.61,deviation.y);
 float corridor=1.-smoothstep(.32,1.36,length(deviation.xz));
 return 1.-.95*raised*behind*corridor;
}
`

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
    surface = groundSampler()
  // The complete masonry instance list also serves the reflected view.
  ray.layers.enable(2)
  const hits: T.Intersection[] = []
  let distance = 10
  const previous = new T.Vector3(1e5, 1e5, 1e5),
    previousAim = previous.clone()
  let limit = 10,
    extent = 10
  return (position: T.Vector3, aim: T.Vector3, dt: number) => {
    if (previous.distanceToSquared(position) > 0.0004 || previousAim.distanceToSquared(aim) > 0.0004) {
      previous.copy(position)
      previousAim.copy(aim)
      // Raise the sight line over convex slopes before shortening it for
      // structures. A minimum follow distance alone can put the lens inside
      // a ridge, even when both endpoints were clear of the ground.
      const dx = position.x - aim.x,
        dz = position.z - aim.z
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.19))
      for (let i = 1; i <= steps; i++) {
        const k = i / steps
        const floor = surface(aim.x + k * dx, aim.z + k * dz)
        const minHeight = aim.y + (floor + 0.62 + 0.12 * k - aim.y) / k
        position.y = Math.max(position.y, minHeight)
      }
      extent = position.distanceTo(aim)
      axis.copy(position).sub(aim).normalize()
      limit = Math.min(extent, 1.2 * Math.hypot(dx, dz) + 0.6)
      hits.length = 0
      ray.set(aim, axis)
      ray.near = 0.4
      ray.far = limit
      ray.intersectObjects(structures, false, hits)
      if (hits.length) limit = Math.min(limit, hits[0].distance - 0.32)
    }
    limit = Math.max(Math.min(2.23, extent), limit)
    distance = Math.min(limit, distance + Math.max(0.016, dt) * 4.4)
    position.copy(aim).addScaledVector(axis, distance)
  }
}

// The boom stops at a hillside. Keep pitching the lens up independently,
// while preserving the lower part of the frame for the fox and its paws.
// Run this after collision checks so it never changes the physical camera.
export function frameSummit(eye: T.Vector3, aim: T.Vector3, pitch: number, fov: number) {
  if (pitch >= 0) return
  const distance = Math.hypot(aim.x - eye.x, aim.z - eye.z)
  if (distance < 0.09) return
  const angle = Math.atan2(aim.y - eye.y, distance)
  const groundAngle = Math.atan2(aim.y - 0.91 - eye.y, distance)
  const half = T.MathUtils.degToRad(fov) * 0.5
  const margin = Math.min(half * 0.439, half * 0.81 - (angle - groundAngle))
  const tilt = Math.min(margin, -pitch - angle, 0.15 - angle * 0.14 + 0.31 * -pitch)
  if (tilt > 0) {
    const fade = T.MathUtils.smoothstep(-pitch, 0, 0.175)
    aim.y = eye.y + distance * Math.tan(angle + fade * tilt)
  }
}

// Give the long brush the clearance it needs when it points towards the
// lens. Face and side portraits retain the full close-up range.
export function boomLength(zoom: number, pitch: number, angle: number) {
  const overlap = T.MathUtils.smoothstep(Math.cos(angle), 0.27, 0.933)
  const low = 1 - T.MathUtils.smoothstep(pitch, 0.28, 0.94)
  const close = 1 - T.MathUtils.smoothstep(zoom, 2.3, 4.32)
  return zoom + overlap * close * (0.67 + 0.59 * low)
}
