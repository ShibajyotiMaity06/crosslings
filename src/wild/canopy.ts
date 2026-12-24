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
// Both passes use the same threshold in screen space. Around 26.5 metres
// one fragment belongs either to the wind-blown branches or
// to the distant stand. Reflection cards always retain full coverage.
const transitionV = `
uniform vec3 petPos;
uniform float standWidth;
varying float standWeight;
float level(vec2 root){
  return smoothstep(-.5,.5,(distance(root,petPos.xz)-26.5)/standWidth);
}
`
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
      shader.uniforms.standWidth = t.standWidth
      shader.vertexShader =
        transitionV +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      standWeight=level(instanceMatrix[3].xz);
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
  const geo = new T.PlaneGeometry(1, 1, 1, 3)
  const mat = new T.MeshBasicMaterial({
    map: atlas,
    side: T.DoubleSide,
    alphaTest: 0.26,
    alphaToCoverage: true,
  })
  const cards = new T.InstancedMesh(geo, mat, trees.length)
  const dummy = new T.Object3D()
  const version = new Float32Array(trees.length),
    active = new Float32Array(trees.length)
  cards.instanceColor = new T.InstancedBufferAttribute(new Float32Array(trees.length * 3), 3)
  const show = new T.InstancedBufferAttribute(new Float32Array(trees.length), 1)
  const forms = new T.InstancedBufferAttribute(version, 1)
  const colors = cards.instanceColor!
  const matrix = cards.instanceMatrix
  cards.frustumCulled = false
  for (const a of [show, forms, colors, matrix]) a.setUsage(T.DynamicDrawUsage)
  const clip = new T.Frustum(),
    combined = new T.Matrix4(),
    ball = new T.Sphere()
  const last = new T.Vector3(),
    rotation = new T.Quaternion()
  let dirty = true,
    fov = 0,
    aspect = 0
  // Near branches have a companion card in the mirror. Test the reflected
  // tree against the same frustum to include roots just below our eyeline.
  // Expand the test sphere by the maximum translation and rotation allowed
  // before the next rebuild, plus enough room for gusts in the crown.
  function visible(camera: T.PerspectiveCamera) {
    if (
      !dirty &&
      camera.fov === fov &&
      camera.aspect === aspect &&
      last.distanceToSquared(camera.position) < 36 &&
      rotation.angleTo(camera.quaternion) < 0.1
    )
      return
    last.copy(camera.position)
    rotation.copy(camera.quaternion)
    fov = camera.fov
    aspect = camera.aspect
    dirty = false
    clip.setFromProjectionMatrix(
      combined.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    let count = 0
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i]
      if (!tree.h) continue
      ball.center.set(tree.x, tree.y + 0.57 * tree.h, tree.z)
      const d = last.distanceTo(ball.center)
      const radius = Math.hypot(1.96 * tree.w, 0.71 * tree.h)
      ball.radius = radius + 7.5 + 0.104 * d
      if (!clip.intersectsSphere(ball)) {
        ball.center.y *= -1
        ball.radius = radius + 7.5 + 0.104 * last.distanceTo(ball.center)
        if (!clip.intersectsSphere(ball)) continue
      }
      dummy.position.set(tree.x, tree.y, tree.z)
      dummy.scale.set(tree.w * 3.91, tree.h * 1.4, 1)
      dummy.updateMatrix()
      cards.setMatrixAt(count, dummy.matrix)
      colors.setXYZ(count, tree.shade, tree.shade, tree.shade)
      show.setX(count, active[i])
      forms.setX(count++, tree.variant)
    }
    cards.count = count
    for (const a of [show, forms, colors, matrix]) {
      a.clearUpdateRanges()
      if (count) a.addUpdateRange(0, count * a.itemSize)
      a.needsUpdate = true
    }
  }
  const reflection = { value: 0 }
  geo.setAttribute('variant', forms)
  geo.setAttribute('showTree', show)
  scene.add(cards)
  cards.onBeforeRender = (_r, _s, camera) => {
    reflection.value = camera.layers.isEnabled(1) ? 0 : 1
  }
  mat.onBeforeCompile = (s) => {
    s.uniforms.petPos = t.eyeTarget
    s.uniforms.standWidth = t.standWidth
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
   standWeight=max(max(showTree,reflectionLayer),level(eye.xz));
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
  if (t.region === 'Mushroom') {
    const apply = mat.onBeforeCompile.bind(mat)
    mat.customProgramCacheKey = () => 'spore-canopy'
    mat.onBeforeCompile = (s, r) => {
      apply(s, r)
      s.uniforms.dusk = t.dusk
      s.vertexShader =
        'varying float family;\n' +
        s.vertexShader.replace(
          'vec3 eye=instanceMatrix[3].xyz;',
          `
        vec3 eye=instanceMatrix[3].xyz;
        family=fract(dot(eye.xz,vec2(.3811,.6903)));
      `,
        )
      s.fragmentShader =
        'uniform float dusk;varying float family;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 texel=texture2D(map,vMapUv).rgb;
        float fringe=smoothstep(.23,.7,texel.g)*smoothstep(.34,.48,vMapUv.y);
        vec3 tint=mix(vec3(.012,.81,.69),vec3(.93,.092,.38),family);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.5,1.13,2.22),smoothstep(.38,.93,family));
        diffuseColor.rgb+=tint*fringe*(.075+.29*dusk);
      `,
        )
    }
  }
  return {
    mat,
    active,
    visible,
    invalidate: () => {
      dirty = true
    },
  }
}
// One instance list is complete for directional shadows. The camera draws
// only its visible subset. Both pass through the same wind deformation, so a
// branch behind the eye can still move its shadow across the road.
function displayStand(scene: T.Scene, source: T.InstancedMesh) {
  const limit = source.instanceMatrix.count
  const visible = new T.InstancedMesh(source.geometry, source.material, limit)
  source.layers.set(3)
  source.name = 'Tree shadow'
  visible.layers.set(1)
  visible.name = 'Near canopy'
  visible.frustumCulled = false
  visible.receiveShadow = true
  visible.instanceColor = new T.InstancedBufferAttribute(new Float32Array(limit * 3), 3)
  visible.instanceColor.setUsage(T.DynamicDrawUsage)
  visible.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const bounds = Array.from({ length: limit }, () => new T.Box3())
  const sequence = new Int16Array(limit).fill(-1)
  const matrix = new T.Matrix4()
  const box = new T.Box3()
  const g = source.geometry
  if (!g.boundingBox) g.computeBoundingBox()
  let revision = -1
  scene.add(visible)
  return (frustum: T.Frustum, pet: T.Vector3, range: number) => {
    if (revision !== source.instanceMatrix.version) {
      revision = source.instanceMatrix.version
      sequence.fill(-1)
      for (let i = 0; i < source.count; i++) {
        source.getMatrixAt(i, matrix)
        box.copy(g.boundingBox!).applyMatrix4(matrix)
        const drift = 0.22 + (box.max.y - box.min.y) * 0.053
        bounds[i].copy(box).expandByScalar(drift)
      }
    }
    let n = 0,
      dirty = false
    const transforms = source.instanceMatrix.array
    const pigment = source.instanceColor?.array
    for (let i = 0; i < source.count; i++) {
      if (!frustum.intersectsBox(bounds[i])) continue
      const dx = transforms[16 * i + 12] - pet.x,
        dz = transforms[16 * i + 14] - pet.z
      if (dx * dx + dz * dz > range * range) continue
      if (sequence[n] !== i) {
        sequence[n] = i
        for (let j = 0; j < 16; j++) visible.instanceMatrix.array[16 * n + j] = transforms[16 * i + j]
        if (pigment)
          for (let j = 0; j < 3; j++) visible.instanceColor!.array[3 * n + j] = pigment[3 * i + j]
        dirty = true
      }
      n++
    }
    if (dirty) visible.instanceMatrix.needsUpdate = visible.instanceColor!.needsUpdate = true
    visible.count = n
    visible.visible = n > 0
  }
}

export function canopy(scene: T.Scene, t: Surfaces, trees: Tree[], skyline: Tree[] = []) {
  const far = canopyCards(scene, t, skyline.length ? [...trees, ...skyline] : trees, t.treeAtlas)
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
      s.uniforms.dusk = t.dusk
      s.vertexShader =
        'varying vec2 stemUV;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstemUV=uv;')
      s.fragmentShader =
        'uniform sampler2D growth;uniform float dusk;varying vec2 stemUV;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
     vec3 specks=texture2D(growth,stemUV*vec2(1.,.13)).rgb;
     float ridges=sin(stemUV.x*150.79645+specks.r*6.);
     float tint=.41+.31*specks.b+.26*ridges;
     vec3 wood=mix(vec3(.146,.079,.135),vec3(.94,.72,.41),tint);
     float band=sin(stemUV.y*37.+specks.r*9.+ridges*.7);
     float thread=smoothstep(.77,.97,specks.b+.14*band);
     diffuseColor.rgb*=wood*(.56+.66*specks.r+.29*specks.g);
     totalEmissiveRadiance+=vec3(.051,.41,.42)*thread*(.1+dusk*.76);
    `,
        )
    }
  }
  wood.vertexColors = true
  const branchDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  const fungus = new T.MeshStandardMaterial({ roughness: 0.65, vertexColors: true, side: T.DoubleSide })
  fungus.onBeforeCompile = (s) => {
    s.uniforms.surfaceNoise = { value: t.weather }
    s.uniforms.dusk = t.dusk
    s.uniforms.storm = t.wetness
    s.vertexShader =
      'varying vec3 skin,spore;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nskin=position;spore=vec3(uv,fract(dot(instanceMatrix[3].xz,vec2(.3811,.6903))));',
      )
    s.fragmentShader =
      'uniform sampler2D surfaceNoise;uniform float storm,dusk;varying vec3 skin,spore;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 q=skin.xz*.69+vec2(.079,.044)*skin.y;
      vec3 pores=texture2D(surfaceNoise,q*.48).rgb;
      vec3 grain=texture2D(surfaceNoise,q*2.27).rgb;
      diffuseColor.rgb*=.77+.32*pores.b+.21*grain.g;
      diffuseColor.rgb+=.095*smoothstep(.71,.91,pores.g+.21*grain.b);
      float lamella=smoothstep(.486,.539,spore.y);
      float rib=.56+.44*cos(spore.x*251.327+pores.r*2.4);
      float edge=exp(-abs(spore.y-.51)*36.);
      float family=smoothstep(.38,.93,spore.z);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.5,1.13,2.22),family);
      vec3 halo=mix(vec3(.012,.81,.69),vec3(.93,.092,.38),spore.z);
      float light=(.13+.71*rib)*lamella+.51*edge;
      totalEmissiveRadiance+=halo*light*(.116+.62*dusk);
      diffuseColor.rgb*=mix(1.,.52+.51*rib,lamella);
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
  const display = models.flat().map((m) => displayStand(scene, m))
  const frustum = new T.Frustum(),
    pv = new T.Matrix4()
  function visible(camera: T.PerspectiveCamera) {
    far.visible(camera)
    frustum.setFromProjectionMatrix(
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const render of display) render(frustum, t.eyeTarget.value, 26.55 + t.standWidth.value * 0.5)
  }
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
    far.invalidate()
  }
  return {
    update,
    visible,
    light: (dark: number) => {
      far.mat.color.setRGB(1.03 - 0.93 * dark, 1.11 - 0.94 * dark, 1.02 - 0.71 * dark)
    },
  }
}
