import * as T from 'three'
import { clearSight } from './sight'
import { frond, sapling } from './branch'
import { pbr, type Surfaces } from './terrain'

export type Tree = {
  x: number
  y: number
  z: number
  h: number
  w: number
  baseWidth: number
  yaw: number
  variant: number
  shade: number
}
const wind = `
uniform float windTime,windForce;
vec3 displaceTree(vec3 v, vec3 root, float height, float flexibility){
 float phase=dot(root.xz,vec2(.163,.087));
 float gust=sin(windTime*1.8+phase)+.48*sin(windTime*.83+phase*2.38);
 float ripple=sin(v.x*2.1+v.z*.74+windTime*3.14);
 float wt=clamp((v.y-root.y)/height,0.,1.);
 v.xz+=vec2(.85,.35)*windForce*(.0086*height*wt*wt*gust+.031*flexibility*ripple);
 v.y+=.029*flexibility*windForce*sin(windTime*3.49+phase+v.z*1.32+v.x)*wt;
 return v;
}
`
// Both passes use the same threshold in screen space. Between 22 and
// 31 metres one fragment belongs either to the wind-blown branches or
// to the distant stand. Reflection cards always retain full coverage.
const transitionV = 'uniform vec3 petPos;varying float standWeight;\n'
const transitionF = `
varying float standWeight;
float coverageNoise(){
  return fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
}
`
function sway(mat: T.Material, t: Surfaces, leaf: boolean) {
  const old = mat.onBeforeCompile.bind(mat),
    key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + '-canopy-' + Number(leaf)
  mat.onBeforeCompile = (shader, r) => {
    old(shader, r)
    shader.uniforms.windTime = t.time
    shader.uniforms.windForce = t.wind
    shader.vertexShader =
      wind +
      shader.vertexShader
        .replace(
          '#include <project_vertex>',
          `
    vec3 placed=(instanceMatrix*vec4(transformed,1.)).xyz;
    placed=displaceTree(placed,instanceMatrix[3].xyz,instanceMatrix[1].y*10.,${leaf ? 'uv.y' : '0.'});
    vec4 mvPosition=modelViewMatrix*vec4(placed,1.);
    gl_Position=projectionMatrix*mvPosition;
   `,
        )
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*vec4(placed,1.);')
    if (!(mat instanceof T.MeshDepthMaterial)) {
      shader.uniforms.petPos = t.eyeTarget
      shader.vertexShader =
        transitionV +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      standWeight=smoothstep(22.,31.,distance(instanceMatrix[3].xz,petPos.xz));
    `,
        )
      shader.fragmentShader =
        transitionF +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
      if(standWeight>0.&&coverageNoise()<standWeight)discard;
      #include <clipping_planes_fragment>`,
        )
    }
    if (leaf)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal*=faceDirection;',
      )
  }
}
function canopyCards(scene: T.Scene, t: Surfaces, trees: Tree[], atlas: T.Texture) {
  const geo = new T.PlaneGeometry(1, 1, 1, 4)
  const mat = new T.MeshBasicMaterial({
    map: atlas,
    side: T.DoubleSide,
    alphaTest: 0.26,
    alphaToCoverage: true,
  })
  const cards = new T.InstancedMesh(geo, mat, trees.length)
  const dummy = new T.Object3D(),
    tint = new T.Color()
  const version = new Float32Array(trees.length),
    active = new Float32Array(trees.length)
  for (const [i, a] of trees.entries()) {
    dummy.position.set(a.x, a.y, a.z)
    dummy.scale.set(a.w * 3.91, a.h * 1.4, 1)
    dummy.updateMatrix()
    cards.setMatrixAt(i, dummy.matrix)
    cards.setColorAt(i, tint.setScalar(a.shade))
    version[i] = a.variant
    active[i] = 1
  }
  const show = new T.InstancedBufferAttribute(active, 1)
  const reflection = { value: 0 }
  geo.setAttribute('variant', new T.InstancedBufferAttribute(version, 1))
  geo.setAttribute('showTree', show)
  scene.add(cards)
  cards.onBeforeRender = (_r, _s, camera) => {
    reflection.value = camera.layers.isEnabled(1) ? 0 : 1
  }
  mat.onBeforeCompile = (s) => {
    s.uniforms.petPos = t.eyeTarget
    s.uniforms.reflectionLayer = reflection
    s.uniforms.windTime = t.time
    s.uniforms.windForce = t.wind
    s.vertexShader =
      transitionV +
      'attribute float variant,showTree;uniform float reflectionLayer;\n' +
      wind +
      s.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(vMapUv.x+variant)*.5;')
        .replace(
          '#include <project_vertex>',
          `
   vec3 eye=instanceMatrix[3].xyz;
   vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
   vec3 pos=eye+right*position.x*instanceMatrix[0].x+vec3(0.,(position.y+.405714)*instanceMatrix[1].y,0.);
   pos=displaceTree(pos,eye,instanceMatrix[1].y*.714,0.);
   vec4 mvPosition=modelViewMatrix*vec4(pos,1.);
   gl_Position=projectionMatrix*mvPosition;
   standWeight=max(max(showTree,reflectionLayer),smoothstep(22.,31.,distance(eye.xz,petPos.xz)));
   if(standWeight<=0.)gl_Position=vec4(0.,0.,2.,1.);
   `,
        )
    s.fragmentShader =
      transitionF +
      s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
     if(standWeight<1.&&coverageNoise()>=standWeight)discard;
     #include <clipping_planes_fragment>`,
      )
  }
  return { mat, active, show }
}
export function canopy(scene: T.Scene, t: Surfaces, trees: Tree[]) {
  const far = canopyCards(scene, t, trees, t.treeAtlas)
  const twig = frond(t.palette.species)
  const leafMat = new T.MeshLambertMaterial({
    map: twig,
    side: T.DoubleSide,
    alphaTest: 0.365,
    alphaToCoverage: true,
    vertexColors: true,
  })
  const leafDepth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: twig,
    alphaTest: 0.46,
    side: T.DoubleSide,
  })
  const mushroom = t.palette.species === 'mushroom'
  const wood = mushroom
    ? new T.MeshStandardMaterial({ roughness: 0.63 })
    : pbr(t.bark, t.barkNR, 0xffffff, 0.93)
  if (mushroom) {
    wood.onBeforeCompile = (s) => {
      s.uniforms.growth = { value: t.weather }
      s.vertexShader =
        'varying vec2 stemUV;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstemUV=uv;')
      s.fragmentShader =
        'uniform sampler2D growth;varying vec2 stemUV;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
     vec3 specks=texture2D(growth,stemUV*vec2(1.,.13)).rgb;
     float ridges=sin(stemUV.x*150.79645+specks.r*6.);
     float tint=.67+.21*specks.b+.13*ridges;
     diffuseColor.rgb*=mix(vec3(.52,.29,.25),vec3(1.,.83,.61),tint);
    `,
        )
    }
  }
  wood.vertexColors = true
  const branchDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  const fungus = new T.MeshStandardMaterial({ roughness: 0.65, vertexColors: true, side: T.DoubleSide })
  fungus.onBeforeCompile = (s) => {
    s.uniforms.surfaceNoise = { value: t.weather }
    s.uniforms.storm = t.wetness
    s.vertexShader =
      'varying vec3 skin;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nskin=position;')
    s.fragmentShader =
      'uniform sampler2D surfaceNoise;uniform float storm;varying vec3 skin;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 q=skin.xz*.69+vec2(.079,.044)*skin.y;
      vec3 pores=texture2D(surfaceNoise,q*.48).rgb;
      vec3 grain=texture2D(surfaceNoise,q*2.27).rgb;
      diffuseColor.rgb*=.77+.32*pores.b+.21*grain.g;
      diffuseColor.rgb+=.095*smoothstep(.71,.91,pores.g+.21*grain.b);
    `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal*=faceDirection;',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(.37+.52*pores.r-.36*storm,.16,.95);',
        )
  }
  for (const m of [leafMat, leafDepth, wood, branchDepth, fungus])
    sway(m, t, m === leafMat || m === leafDepth)
  for (const m of [leafMat, wood, fungus]) clearSight(m, t, true)
  const models = [0, 1, 2, 3].map((i) => {
    const form = sapling(t.palette, 4087 + (i % 2) * 491, i >= 2)
    const meshes: T.InstancedMesh[] = []
    for (const [geo, material] of [
      [form.stem, wood],
      [form.leaves, leafMat],
      [form.cap, fungus],
    ] as const) {
      if (!geo.attributes.position.count) continue
      const mesh = new T.InstancedMesh(geo, material, 36)
      mesh.layers.set(1)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.customDepthMaterial = material === leafMat ? leafDepth : branchDepth
      mesh.count = 0
      scene.add(mesh)
      meshes.push(mesh)
    }
    return meshes
  })
  const obj = new T.Object3D(),
    shade = new T.Color()
  function update(x: number, z: number) {
    far.active.fill(1)
    const list: number[] = []
    for (let i = 0; i < trees.length; i++) {
      const a = trees[i]
      if ((a.x - x) ** 2 + (a.z - z) ** 2 < 36 ** 2) list.push(i)
    }
    const dist = (i: number) => (trees[i].x - x) ** 2 + (trees[i].z - z) ** 2
    list.sort((i, j) => dist(i) - dist(j))
    for (const group of models) for (const m of group) m.count = 0
    for (const i of list) {
      const tr = trees[i],
        group = models[tr.variant + (dist(i) > 15 ** 2 ? 2 : 0)]
      if (group[0].count === group[0].instanceMatrix.count) continue
      const xz = tr.w / 3.57
      obj.position.set(tr.x, tr.y, tr.z)
      obj.rotation.y = tr.yaw
      obj.scale.set(xz, tr.h * 0.1, xz)
      obj.updateMatrix()
      for (const m of group) {
        m.setMatrixAt(m.count, obj.matrix)
        m.setColorAt(m.count++, shade.setScalar(tr.shade))
      }
      far.active[i] = 0
    }
    for (const group of models)
      for (const m of group) {
        m.instanceMatrix.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
        m.computeBoundingSphere()
      }
    far.show.needsUpdate = true
  }
  return {
    update,
    light: (dark: number) => {
      far.mat.color.setRGB(1.03 - 0.93 * dark, 1.11 - 0.94 * dark, 1.02 - 0.71 * dark)
    },
  }
}
