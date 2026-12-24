import * as T from 'three'
import { palettes, type Region } from './palette'
export async function surfaces(region: Region = 'Range') {
  const palette = palettes[region],
    loader = new T.TextureLoader()
  const cache = new Map<string, Promise<T.Texture>>()
  function load(path: string, color = false, repeat = true) {
    if (!cache.has(path))
      cache.set(
        path,
        loader.loadAsync('/wild/' + path).then((t) => {
          if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
          if (color) t.colorSpace = T.SRGBColorSpace
          t.anisotropy = repeat ? 4 : 1
          return t
        }),
      )
    return cache.get(path)!
  }
  const names = [
    palette.rock,
    palette.turf,
    palette.soil,
    'pine_bark',
    palette.shore,
    'snow_02',
    palette.wall,
  ]
  const [
    [rock, grass, soil, bark, sand, snow, wall],
    [rockNR, grassNR, soilNR, barkNR, sandNR, snowNR, wallNR],
    weather,
    treeAtlas,
    cumulus,
    brocade,
    brocadeNR,
  ] = await Promise.all([
    Promise.all(names.map((s) => load('pbr/' + s + '.webp', true))),
    Promise.all(names.map((s) => load('pbr/' + s + '-nr.webp'))),
    load('weather.webp'),
    // Request only this habitat's atlas, alongside the ground materials.
    load('trees/' + palette.species + '.webp', true, false),
    load('cumulus.webp', false, false),
    load('brocade.webp', true),
    load('brocade-nr.webp'),
  ])
  return {
    region,
    palette,
    rock,
    grass,
    soil,
    bark,
    sand,
    snow,
    wall,
    rockNR,
    grassNR,
    soilNR,
    barkNR,
    sandNR,
    snowNR,
    wallNR,
    weather,
    treeAtlas,
    cumulus,
    brocade,
    brocadeNR,
    horizon: { value: new T.Color(palette.mist) },
    lantern: { value: Array.from({ length: 3 }, () => new T.Vector4(0, 0, 0, 0)) },
    wind: { value: palette.wind },
    eyeTarget: { value: new T.Vector3() },
    paws: { value: Array.from({ length: 4 }, () => new T.Vector3(0, -200, 0)) },
    sunAngle: { value: (palette.elevation * Math.PI) / 180 },
    wetness: { value: 0 },
    time: { value: 0 },
    dusk: { value: 0 },
    standWidth: { value: 0.19 },
  }
}
export type Surfaces = Awaited<ReturnType<typeof surfaces>>

// Reconstruct positive tangent Z, then rotate the sampled slope using the
// surface derivatives. The blue component is perceptual roughness.
const nrCode = `
 vec3 nrm=normalize(vNormal);
 vec3 slopeX=normalize(cross(dFdy(-vViewPosition),nrm));
 vec3 slopeY=normalize(cross(nrm,dFdx(-vViewPosition)));
 vec2 du=dFdx(vMapUv),dv=dFdy(vMapUv);
 vec3 tangent=slopeX*du.x+slopeY*dv.x;
 vec3 bitangent=slopeX*du.y+slopeY*dv.y;
 float inv=inversesqrt(max(1.e-9,max(dot(tangent,tangent),dot(bitangent,bitangent))));
 normal=normalize(normal+inv*intensity*((nrTex.r*2.-1.)*tangent+(nrTex.g*2.-1.)*bitangent));
`
export function pbr(map: T.Texture, nr: T.Texture, tint = 0xffffff, amount = 0.8) {
  const mat = new T.MeshStandardMaterial({ map, color: tint, metalness: 0, roughness: 1 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.packedSurface = { value: nr }
    s.uniforms.intensity = { value: amount }
    s.fragmentShader =
      'uniform sampler2D packedSurface;uniform float intensity;\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
   vec3 nrTex=texture2D(packedSurface,vMapUv).rgb;roughnessFactor=clamp(nrTex.b,.34,.98);`,
        )
        .replace('#include <normal_fragment_maps>', nrCode)
  }
  return mat
}
