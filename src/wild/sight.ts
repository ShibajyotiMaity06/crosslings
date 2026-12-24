import * as T from 'three'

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
    float show=.35+.65*smoothstep(radius*.68,radius,length(dist))*smoothstep(.29,.79,-viewRay.z);
    float dith=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
    if(show<=dith)discard;
   }`,
      )
  }
}
