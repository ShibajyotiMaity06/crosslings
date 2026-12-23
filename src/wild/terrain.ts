import type { Lantern } from './beacons'
import * as T from 'three'
import { range as R } from '../../shared/config'
import { patch, type RequestPatch, type PatchData } from './patch'
import { palettes, type Region } from './palette'
import { weathering } from './surface-detail'
import { places, ground } from './land'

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
    relief,
    depth,
    treeAtlas,
  ] = await Promise.all([
    Promise.all(names.map((s) => load('pbr/' + s + '.webp', true))),
    Promise.all(names.map((s) => load('pbr/' + s + '-nr.webp'))),
    load('weather.webp'),
    load('relief.webp', false, false),
    load('lake-depth.png', false, false),
    // Request only this habitat's atlas, alongside the ground materials.
    load('trees/' + palette.species + '.webp', true, false),
  ])
  const shade = document.createElement('canvas')
  shade.width = shade.height = 2048
  const ctx = shade.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, shade.width, shade.height)
  const shadeMap = new T.CanvasTexture(shade)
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
    relief,
    depth,
    treeAtlas,
    shadeMap,
    horizon: { value: new T.Color(palette.mist) },
    lamps: [] as Lantern[],
    lantern: { value: Array.from({ length: 3 }, () => new T.Vector4()) },
    wind: { value: palette.wind },
    eyeTarget: { value: new T.Vector3() },
    paws: { value: Array.from({ length: 4 }, () => new T.Vector3(0, -200, 0)) },
    sunAngle: { value: (palette.elevation * Math.PI) / 180 },
    wetness: { value: 0 },
    time: { value: 0 },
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
const surfaceGLSL = `
uniform sampler2D cliff,grassy,road,shore,ice,cliffNR,grassyNR,roadNR,shoreNR,iceNR;
uniform sampler2D relief,canopy,weatherMap;
uniform vec3 turfTint,rockTint,trackTint,paws[4];
uniform vec2 winterDen;
uniform float snowline,extent,sunAngle,wetness,seconds;
vec2 toSlope(vec3 nr){return (nr.rg*2.-1.);}
`
const soilGLSL = `
 vec2 at=vLand.xz;
 vec3 n=normalize(vTerrainN);
 vec2 tileUV=vec2(.5+at.x/extent,.5-at.y/extent);
 vec3 horizon=texture2D(relief,tileUV).rgb;
 float shade=texture2D(canopy,tileUV).r;
 float aspect=smoothstep(-.125,.055,sunAngle-horizon.r*1.570796);
 float shadow=mix(.64,1.,aspect)*(.48+.52*horizon.g)*shade;
 vec3 variance=texture2D(weatherMap,at*.00069).rgb;
 vec3 cloud=texture2D(weatherMap,at*.00034+vec2(.00057,.00024)*seconds).rgb;
 float breakup=texture2D(weatherMap,at*.021).g;
 shadow*=1.-.32*smoothstep(.5,.78,cloud.r);
 vec3 weights=pow(abs(n),vec3(4.));weights/=max(.0001,dot(weights,vec3(1.)));
 vec2 uvFront=vLand.xy*.102,uvSide=vLand.zy*.102,uvTop=at*.101;
 vec3 face=texture2D(cliff,uvSide).rgb*weights.x+texture2D(cliff,uvFront).rgb*weights.z+texture2D(cliff,uvTop).rgb*weights.y;
 vec3 cliffA=texture2D(cliffNR,uvSide).rgb,cliffB=texture2D(cliffNR,uvFront).rgb,cliffC=texture2D(cliffNR,uvTop).rgb;
 vec3 cliffSlope=vec3(0.,toSlope(cliffA).yx)*weights.x+vec3(toSlope(cliffB),0.)*weights.z+vec3(toSlope(cliffC).x,0.,toSlope(cliffC).y)*weights.y;
 vec3 rock=face*rockTint*(1.3+.9*(variance.g-.5));
 vec2 uvGrass=at*.217,uvMud=at*.288,uvSand=at*.23,uvIce=at*.149;
 vec3 green=texture2D(grassy,uvGrass).rgb;
 vec3 mud=texture2D(road,uvMud).rgb;
 vec3 sand=texture2D(shore,uvSand).rgb;
 vec3 snowTex=texture2D(ice,uvIce).rgb;
 vec3 lawnNR=texture2D(grassyNR,uvGrass).rgb;
 vec3 soilNR=texture2D(roadNR,uvMud).rgb;
 vec3 beachNR=texture2D(shoreNR,uvSand).rgb;
 vec3 frostNR=texture2D(iceNR,uvIce).rgb;
 float bank=1.-smoothstep(1.,3.45,vLand.y+(breakup-.5)*1.55+variance.b);
 float steep=1.-smoothstep(.54,.87,n.y+.18*(breakup-.5)+.17*(variance.r-.5));
 float crag=clamp(steep+.29*smoothstep(48.,130.,vLand.y)*variance.g,0.,1.);
 float slopeSnow=smoothstep(.45,.82,n.y+(breakup-.5)*.35);
 float snow=smoothstep(snowline-20.,snowline+22.,vLand.y+(variance.g-.5)*50.+(breakup-.5)*12.)*slopeSnow;
 float edge=landData.x+.71*(breakup-.5)+.35*(variance.b-.5);
 float track=(1.-smoothstep(.61,1.17,edge))*(1.-.63*bank)*(1.-crag*.52);
 vec3 lawn=green*turfTint*1.59*mix(vec3(.72,1.,.95),vec3(1.32,1.,.61),variance.g);
 vec3 base=mix(lawn,sand*.89,bank);
 base=mix(base,rock,crag);
 base=mix(base,mix(mud*.92,sand,.105)*trackTint,track);
 base=mix(base,snowTex*vec3(.96,1.02,1.1),snow*(1.-.33*track));
 float damp=max(wetness*.65,1.-smoothstep(-.07,.94,vLand.y+breakup*.24));
 float contact=1.;
 if(distance(vLand,cameraPosition)<15.){
  vec3 center=(paws[0]+paws[1]+paws[2]+paws[3])*.25;
  vec3 offset=vLand-center;
  contact*=1.-.56*exp(-dot(offset,offset)*4.48);
  for(int j=0;j<4;j++){
   vec3 d=vLand-paws[j];d.y+=.039;
   contact*=(1.-.95*exp(-dot(d,d)*78.))*(1.-.42*exp(-dot(d,d)*25.));
  }
 }
 diffuseColor.rgb=base*(1.-.47*damp)*landData.y*shadow;
 vec3 packedGround=mix(mix(lawnNR,beachNR,bank),soilNR,track);
 packedGround=mix(packedGround,frostNR,snow);
 vec3 bump=mix(vec3(toSlope(packedGround).x,0.,toSlope(packedGround).y),cliffSlope,crag*(1.-snow));
 float gloss=clamp(mix(packedGround.b,cliffC.b,crag)-damp*.36,.18,.99);
 // A staggered line of pad impressions crosses the trail at Wolf's Rest.
 // Draw on the actual ground surface so claws never hover on steep slopes.
 vec2 toDen=at-winterDen;
 if(dot(toDen,toDen)<289.){
   float wave=sin(toDen.y*.48);
   float stepID=floor(toDen.y/.69);
   float side=mod(stepID,2.)*2.-1.;
   vec2 q=vec2(toDen.x-.62*wave+.14*side-.43,mod(toDen.y,.69)-.345);
   float heel=length((q-vec2(.0,.047))*vec2(1.,1.17))-.093;
   float toe=length((abs(q-vec2(.0,-.093))-vec2(.048,0.))*vec2(1.,.73))-.039;
   float edgePad=length((abs(q-vec2(.0,-.038))-vec2(.108,0.))*vec2(1.,.76))-.033;
   float nail=length((abs(q-vec2(.0,-.173))-vec2(.043,0.))*vec2(1.,.43))-.009;
   float imprint=min(min(heel,toe),min(nail,edgePad))+.009*(breakup-.5);
   float fade=1.-smoothstep(9.,16.,abs(toDen.y));
   float trench=1.-smoothstep(-.014,.011,imprint);
   float rim=1.-smoothstep(.0,.024,abs(imprint-.012));
   contact*=1.+fade*(.18*rim-.67*trench);
   gloss=mix(gloss,.86,trench*fade);
   bump+=vec3(-.13,.0,.38)*rim*fade;
 }
`
function landMat(t: Surfaces) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1, metalness: 0 })
  const snowline = { value: t.palette.snow }
  m.customProgramCacheKey = () => t.region + '-earth'
  m.onBeforeCompile = (s) => {
    const layers = {
      cliff: t.rock,
      grassy: t.grass,
      road: t.soil,
      shore: t.sand,
      ice: t.snow,
      cliffNR: t.rockNR,
      grassyNR: t.grassNR,
      roadNR: t.soilNR,
      shoreNR: t.sandNR,
      iceNR: t.snowNR,
      relief: t.relief,
      weatherMap: t.weather,
      canopy: t.shadeMap,
      turfTint: new T.Color(t.palette.grass),
      rockTint: new T.Color(t.palette.rockTint),
      trackTint: new T.Color(t.palette.track),
      extent: R.edge * 2,
    }
    for (const [key, value] of Object.entries(layers)) s.uniforms[key] = { value }
    const den = places[11]
    Object.assign(s.uniforms, {
      winterDen: { value: new T.Vector2(den.x, den.z) },
      snowline,
      paws: t.paws,
      sunAngle: t.sunAngle,
      wetness: t.wetness,
      seconds: t.time,
    })
    const vary = 'varying vec3 vLand,vTerrainN;varying vec2 landData;\n'
    s.vertexShader =
      vary +
      'attribute vec2 land;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLand=position;vTerrainN=normal;landData=land;',
      )
    s.fragmentShader =
      vary +
      surfaceGLSL +
      s.fragmentShader
        .replace('#include <map_fragment>', soilGLSL + weathering(t.region))
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+mat3(viewMatrix)*bump*.87);',
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gloss;')
        .replace('#include <opaque_fragment>', 'outgoingLight*=contact;\n#include <opaque_fragment>')
  }
  return { m, snowline }
}
function makeGeometry({ positions, normals, attr, idx }: PatchData) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  g.setAttribute('land', new T.BufferAttribute(attr, 2))
  g.setIndex(new T.BufferAttribute(idx, 1))
  return g
}
export function terrain(world: T.Scene, t: Surfaces) {
  const { m, snowline } = landMat(t)
  const tiles: { x: number; z: number; step: number; wanted: number; skyline: boolean; mesh: T.Mesh }[] =
    []
  const span = 128
  for (let z = -R.edge; z < R.edge; z += span)
    for (let x = -R.edge; x < R.edge; x += span) {
      if (Math.hypot(x + 64, z + 64) > 1100) continue
      const mesh = new T.Mesh(new T.BufferGeometry(), m)
      mesh.receiveShadow = true
      world.add(mesh)
      // Preserve the craggy ridge outline in wide views across the lake.
      const skyline = ground(x + 64, z + 64) > 154
      tiles.push({ x, z, step: 0, wanted: 0, skyline, mesh })
    }
  type Job = RequestPatch & { distance: number }
  let busy = false,
    pending: Job[] = []
  let worker: Worker | undefined
  function apply(id: number, step: number, result: PatchData) {
    const a = tiles[id]
    if (a.wanted !== step || a.step === step) return
    a.mesh.geometry.dispose()
    a.mesh.geometry = makeGeometry(result)
    a.step = step
  }
  function next() {
    if (busy) return
    while (pending.length) {
      const q = pending.shift()!
      if (tiles[q.id].step === q.step) continue
      if (worker) {
        busy = true
        worker.postMessage(q)
        return
      }
      apply(q.id, q.step, patch(q))
    }
  }
  try {
    worker = new Worker(new URL('./patch.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      apply(data.id, data.step, data.result)
      busy = false
      next()
    }
    worker.onerror = () => {
      worker?.terminate()
      worker = undefined
      busy = false
      for (const [id, a] of tiles.entries())
        if (a.step !== a.wanted)
          pending.push({ id, x: a.x, z: a.z, step: a.wanted, size: span, distance: 0 })
      next()
    }
  } catch {
    // A browser which blocks workers still renders the same terrain.
  }
  function update(x: number, z: number) {
    pending = []
    for (const [id, a] of tiles.entries()) {
      const distance = Math.max(0, Math.hypot(a.x + 64 - x, a.z + 64 - z) - 90)
      // Let each switch settle over a few metres when backtracking.
      const step =
        distance < (a.step === 1 ? 48 : 38)
          ? 1
          : distance < (a.step === 2 ? 119 : 103)
            ? 2
            : a.skyline || distance < (a.step === 4 ? 376 : 358)
              ? 4
              : 8
      a.wanted = step
      if (a.step === step) continue
      const q = { id, x: a.x, z: a.z, size: span, step, distance }
      if (!a.step) apply(id, step, patch(q))
      else pending.push(q)
    }
    pending.sort((a, b) => a.distance - b.distance)
    next()
  }
  return { update, snowline }
}
