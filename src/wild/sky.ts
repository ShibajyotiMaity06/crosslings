import * as T from 'three'
import type { Surfaces } from './terrain'
import { seedRandom } from '../../shared/genes'
const vshader = `
varying vec3 dir;
void main(){
 dir=position;
 vec4 projected=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=projected.xyww;
}`
export function atmosphere(scene: T.Scene, t: Surfaces) {
  const sun = new T.DirectionalLight(0xffe0ac, 3.05)
  const hemi = new T.HemisphereLight(0xc4dffb, 0xafa084, 1.68)
  const vector = new T.Vector3(0.53, 0.39, -0.86).normalize()
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -24, right: 24, bottom: -24, top: 24, near: 1, far: 125 })
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.0004
  sun.shadow.radius = 2
  const fill = new T.DirectionalLight(0xffe4c4, 1.23)
  fill.position.set(-0.81, 0.41, 0.37)
  scene.add(hemi, sun, sun.target, fill)
  const fog = (scene.fog = new T.FogExp2(0xadc9d5, 0.00182))
  const night = { value: 0 },
    cloud = { value: 0 }
  const uniforms = {
    night,
    cloud,
    sky: { value: t.sky },
    solar: { value: vector },
    mist: { value: fog.color },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: vshader,
      fragmentShader: `
   varying vec3 dir;
   uniform sampler2D sky;
   uniform vec3 solar,mist;
   uniform float night,cloud;
   void main(){
    vec3 d=normalize(dir);
    vec2 uv=vec2(atan(d.x,-d.z)*.159155+.504, asin(d.y)*.31831+.514);
    vec3 day=texture2D(sky,uv).rgb*vec3(.81,.98,1.04);
    day=mix(day,vec3(dot(day,vec3(.3,.5,.2))*.75),cloud);
    float s=max(0.,dot(d,solar));
    vec3 glow=vec3(1.,.741,.364)*(pow(s,12.)*.6+pow(s,125.)*1.5+pow(s,4200.)*4.);
    vec3 col=mix(day+glow*(1.-cloud),day*vec3(.032,.068,.156)+glow*vec3(.29,.45,.83),night);
    col=mix(mist,col,smoothstep(-.02,.21,d.y));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -100
  scene.add(sky)
  const baseFog = new T.Color(0xbcced2),
    dusk = new T.Color(0x405979)
  const rays = new T.Color(0xffe0ac),
    lunar = new T.Color(0xb5d9ff)
  function light(dark: number, overcast: number) {
    night.value = dark
    cloud.value = overcast
    fog.color.copy(baseFog).lerp(dusk, dark)
    fog.density = 0.00185 + 0.00094 * overcast
    sun.color.copy(rays).lerp(lunar, dark)
    sun.intensity = (3.15 - 1.8 * dark) * (1 - 0.66 * overcast)
    hemi.intensity = 1.21 - 0.67 * dark
    fill.intensity = 1.16 - 0.91 * dark
    hemi.color.set(0xc4dffb).lerp(new T.Color(0x83a4f6), dark)
  }
  function follow(p: T.Vector3) {
    sun.position.copy(p).addScaledVector(vector, 63)
    sun.target.position.copy(p)
  }
  light(0, 0)
  return { follow, light, vector, night }
}
export function water(scene: T.Scene, sky: ReturnType<typeof atmosphere>) {
  const rt = new T.WebGLRenderTarget(640, 384, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const mirror = new T.PerspectiveCamera(),
    proj = new T.Matrix4()
  const time = { value: 0 }
  const sea = new T.Mesh(
    new T.PlaneGeometry(5000, 5000),
    new T.ShaderMaterial({
      uniforms: {
        time,
        reflectMap: { value: rt.texture },
        proj: { value: proj },
        solar: { value: sky.vector },
        night: sky.night,
        mist: { value: (scene.fog as T.FogExp2).color },
      },
      vertexShader: `
   varying vec4 uvw;
   varying vec3 p;
   uniform mat4 proj;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    uvw=proj*vec4(p,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
      fragmentShader: `
   varying vec3 p;
   varying vec4 uvw;
   uniform sampler2D reflectMap;
   uniform float time,night;
   uniform vec3 solar,mist;
   float wave(vec2 p){
    return sin(p.x*2.+p.y*3.7+time*.74+sin(p.x*1.8+time))+sin(p.y*11.+p.x*.94+time*2.+sin(p.x*3.3-time));
   }
   void main(){
    vec3 v=normalize(cameraPosition-p);
    float dist=distance(cameraPosition,p);
    vec2 a=p.xz; float f=wave(a)*.5;
    vec3 n=normalize(vec3(f*.047,1.,wave(a.yx*.68)*.032));
    float fres=pow(1.-max(0.,dot(v,n)),3.);
    vec2 uv=uvw.xy/uvw.w*.5+.5;
    uv+=vec2(n.x*.084,n.z*.19)/(1.+dist*.003);
    vec3 refl=texture2D(reflectMap,clamp(uv,.002,.998)).rgb;
    vec3 deep=mix(vec3(.012,.127,.15),vec3(.003,.026,.043),night);
    float glint=pow(max(0.,dot(reflect(-solar,n),v)),235.);
    vec3 col=mix(deep,refl,.25+.64*fres)+glint*vec3(1.8,1.38,.76)+.009*f;
    gl_FragColor=vec4(mix(col,mist,smoothstep(200.,1040.,dist)),1.);
    #include <colorspace_fragment>
   }`,
    }),
  )
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)
  const reflected = new T.Vector3(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const clip = new T.Vector4(),
    corner = new T.Vector4()
  let last = -10
  function render(r: T.WebGLRenderer, c: T.PerspectiveCamera, elapsed: number) {
    time.value = elapsed
    if (elapsed - last < 0.09) return
    last = elapsed
    mirror.copy(c, false)
    mirror.position.y *= -1
    c.getWorldDirection(reflected)
    reflected.y *= -1
    mirror.up.set(0, -1, 0)
    mirror.lookAt(reflected.add(mirror.position))
    mirror.updateMatrixWorld()
    // Oblique near plane at lake level keeps submerged ground out of the reflection.
    plane.set(new T.Vector3(0, 1, 0), 0).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const mat = mirror.projectionMatrix.elements
    corner.set(
      (Math.sign(clip.x) + mat[8]) / mat[0],
      (Math.sign(clip.y) + mat[9]) / mat[5],
      -1,
      (1 + mat[10]) / mat[14],
    )
    clip.multiplyScalar(2 / clip.dot(corner))
    mat[2] = clip.x
    mat[6] = clip.y
    mat[10] = clip.z + 1
    mat[14] = clip.w
    proj.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    sea.visible = false
    const shadows = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    r.setRenderTarget(rt)
    r.render(scene, mirror)
    r.setRenderTarget(null)
    r.shadowMap.autoUpdate = shadows
    sea.visible = true
  }
  return render
}
export function birds(scene: T.Scene) {
  const random = seedRandom(738)
  const data = Array.from({ length: 17 }, () => ({
    angle: random() * 6.28,
    height: random() * 48 + 15,
    r: random() * 180 + 42,
  }))
  const verts = new Float32Array(data.length * 18)
  const g = new T.BufferGeometry()
  const pos = new T.BufferAttribute(verts, 3)
  g.setAttribute('position', pos)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x2b302e, side: T.DoubleSide }))
  mesh.frustumCulled = false
  scene.add(mesh)
  return (t: number, x: number, y: number, z: number) => {
    for (let i = 0; i < data.length; i++) {
      const a = data[i],
        u = t * 0.045 + a.angle,
        s = Math.sin(u),
        c = Math.cos(u)
      const px = x + s * a.r,
        py = y + a.height + Math.sin(t * 0.54 + a.angle) * 2,
        pz = z + c * a.r
      const flap = 0.21 + Math.sin(t * 5 + i) * 0.3
      for (let j = 0; j < 2; j++) {
        const k = i * 6 + j * 3,
          l = (j ? 1 : -1) * 0.94
        pos.setXYZ(k, px, py, pz)
        pos.setXYZ(k + 1, px - c * 0.37, py, pz + s * 0.37)
        pos.setXYZ(k + 2, px + l * s, py + flap, pz + l * c)
      }
    }
    pos.needsUpdate = true
  }
}
