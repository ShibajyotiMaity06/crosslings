import * as T from 'three'
import { clearSight } from './sight'
import { noise } from './land'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Surfaces } from './terrain'

// Project in metres so that a tilted cliff, block, or boulder retains its
// grain direction and texel density. No spherical seams at the poles.
export function stoneMaterial(t: Surfaces, scale = 0.36) {
  const mat = new T.MeshStandardMaterial({ color: t.palette.rockTint, roughness: 0.87, metalness: 0 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      baseMap: { value: t.rock },
      surfaceNR: { value: t.rockNR },
      frost: { value: t.snow },
      snowElevation: { value: t.palette.snow },
      grit: { value: t.weather },
      damp: t.wetness,
      rockScale: { value: scale },
      lichens: { value: new T.Color(t.palette.fern) },
    })
    s.vertexShader =
      'varying vec3 vStone;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
   #ifdef USE_INSTANCING
   vStone=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
   #else
   vStone=(modelMatrix*vec4(transformed,1.)).xyz;
   #endif`,
      )
    s.fragmentShader =
      `varying vec3 vStone;
   uniform sampler2D baseMap,surfaceNR,frost,grit;
   uniform float damp,rockScale,snowElevation;
   uniform vec3 lichens;
   ` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec3 stoneNormal=normalize(inverseTransformDirection(vNormal,viewMatrix));
    vec3 w=pow(abs(stoneNormal),vec3(5.));
    w/=max(dot(w,vec3(1.)),1.e-5);
    vec3 sampleAt=vStone*rockScale;
    vec3 grains=texture2D(grit,vStone.xz*.042+vStone.y*.025).rgb;
    vec3 stone=texture2D(baseMap,sampleAt.zy).rgb*w.x+
      texture2D(baseMap,sampleAt.xz).rgb*w.y+texture2D(baseMap,sampleAt.xy).rgb*w.z;
    vec3 side=texture2D(surfaceNR,sampleAt.zy).rgb;
    vec3 top=texture2D(surfaceNR,sampleAt.xz).rgb;
    vec3 front=texture2D(surfaceNR,sampleAt.xy).rgb;
    vec3 tangentPerturbation=vec3(0.,side.gr-.5)*w.x+vec3(top.r-.5,0.,top.g-.5)*w.y+vec3(front.rg-.5,0.)*w.z;
    float speckle=texture2D(grit,vStone.xz*.118+vStone.y*.026).g;
    float moss=smoothstep(.49,.86,grains.r+.31*speckle)*smoothstep(-.06,.86,stoneNormal.y);
    float snow=smoothstep(snowElevation-12.,snowElevation+15.,vStone.y)*smoothstep(.27,.68,stoneNormal.y+grains.r*.32);
    float wet=max(.71*damp,1.-smoothstep(.01,.86,vStone.y+grains.g*.14));
    vec3 rocky=stone*diffuseColor.rgb*(.71+grains.b*1.48);
    rocky=mix(rocky,stone*lichens*2.1,.72*moss);
    // Narrow bands of lighter minerals wind through neighbouring blocks.
    // Fade below a pixel so receding faces will not shimmer as we pan.
    float vein=dot(vStone,vec3(.076,.349,.122))+grains.g*.27+speckle*.079;
    float fade=1.-smoothstep(.004,.074,fwidth(vein));
    float trace=abs(fract(vein)-.5);
    float seam=1.-smoothstep(.001,.013,trace);
    float split=1.-smoothstep(.001,.009,abs(trace-.021));
    rocky+=vec3(.079,.073,.056)*seam*fade;
    rocky*=1.-.38*split*fade;
    rocky=mix(rocky,texture2D(frost,sampleAt.xz*.53).rgb,snow);
    diffuseColor.rgb=rocky*(1.-wet*.6);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(dot(vec3(side.b,top.b,front.b),w)-wet*.44,.24,.97);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+mat3(viewMatrix)*tangentPerturbation*2.2);',
        )
  }
  clearSight(mat, t)
  return mat
}
export function outcrop(variant: number, detail: number) {
  const poly = new T.IcosahedronGeometry(1, detail)
  poly.deleteAttribute('uv')
  poly.deleteAttribute('normal')
  const g = mergeVertices(poly, 0.0001)
  poly.dispose()
  const xyz = g.getAttribute('position')
  const cuts = Array.from({ length: 6 }, (_, i) => {
    const angle = variant * 0.419 + 2.4 * i
    const n = new T.Vector3(
      Math.cos(angle),
      i === 0 ? 2.7 : Math.sin(3.91 * i + variant * 0.39) * 0.58,
      Math.sin(angle),
    ).normalize()
    return { n, depth: 0.76 + 0.137 * Math.cos(i * 3.82 + variant * 0.65) }
  })
  const p = new T.Vector3()
  for (let i = 0; i < xyz.count; i++) {
    const x = xyz.getX(i),
      y = xyz.getY(i),
      z = xyz.getZ(i)
    const macro = noise(1.9 * x + z + variant, 0.9 * y + z)
    const strata = noise(1.4 * x - y, 6.1 * z + y + variant) * 0.08
    const sculpt = 1 + macro * 0.194 + strata + 0.026 * noise(9 * y, 8 * x + variant)
    const flat = Math.sign(y) * Math.abs(y) ** 0.81
    p.set(x * sculpt + 0.17 * y, flat * sculpt + 0.12 * x + 0.091 * macro, z * sculpt)
    for (const cut of cuts) {
      const d = p.dot(cut.n) - cut.depth
      if (d > 0) p.addScaledVector(cut.n, -d * 0.73)
    }
    xyz.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return g
}
