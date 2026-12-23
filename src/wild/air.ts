import * as T from 'three'
import { vapour } from './vapour'
import { nightGLSL } from './night'
import { skyFit, daylightGLSL } from './daylight'
import type { Surfaces } from './terrain'

const skyVertex = `
varying vec3 direction;
void main(){
 direction=position;
 vec4 projected=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=projected.xyww;
}`
const skyFragment = `
varying vec3 direction;
uniform sampler2D weatherMap;
uniform vec3 solar, horizon, sunTint, zenithTint;
uniform float night, storm, seconds;
${daylightGLSL}
${nightGLSL}
${vapour}
void main(){
 vec3 d=normalize(direction);
 float mu=clamp(dot(d,solar),-1.,1.), high=max(.0,d.y);
 vec3 sky=hosekWilkie(high,mu)*vec3(.027,.059,.094)*zenithTint;
 if(night>.001)sky=mix(sky,starlight(d,mu),night);
 float aureole=pow(max(.0,mu),22.);
 float disc=1.-smoothstep(.000061,.000108,1.-mu);
 sky+=sunTint*(disc*11.+pow(max(.0,mu),340.)*1.8+.23*aureole)*(1.-night);
 vec3 atmosphere=horizon*(1.+.21*aureole);
 sky=mix(sky,atmosphere*.65,.55*storm);
 if(d.y>.0){
  vec2 p=d.xz/(.10+d.y)*.103+cameraPosition.xz*.000053;
  vec2 wind=vec2(.00095,.00029)*seconds;
  vec3 body=texture2D(weatherMap,p+wind).rgb;
  vec3 detail=texture2D(weatherMap,p*2.83+wind*1.65).rgb;
  float rho=body.r*.84+detail.g*.22+detail.r*.13+body.b*.09;
  float base=.578-.205*storm;
  float coverage=smoothstep(base-.032,base+.13,rho);
  vec2 stepToLight=normalize(solar.xz)*.011;
  float front=texture2D(weatherMap,p+wind+stepToLight).r;
  float rim=clamp(.54+(body.r-front)*3.4+.4*(detail.r-.5),.0,1.);
  float lit=clamp(.4+rim*.71+.4*aureole-.3*storm+.1*body.b,.0,1.5);
  vec3 dark=mix(vec3(.29,.42,.55),vec3(.024,.042,.098),night);
  vec3 bright=mix(sunTint*vec3(1.67,1.84,2.05),vec3(.086,.13,.28),night);
  vec3 vapor=mix(dark,bright,lit)*(1.-.22*storm);
  vapor+=sunTint*pow(max(.0,mu),8.)*(1.-smoothstep(base,base+.24,rho))*1.8*(1.-.965*night);
  float cirrus=smoothstep(.5,.88,texture2D(weatherMap,p*vec2(.74,4.4)+wind*.7).b);
  sky=mix(sky,bright,.18*cirrus);
  sky=mix(sky,vapor,coverage*smoothstep(.01,.135,high)*(.21+.77*storm));
  sky=clouds(d,sky,mu);
 }
 sky=mix(atmosphere,sky,smoothstep(.0,.16,high));
 float grey=dot(sky,vec3(.215,.716,.069));
 sky=mix(sky,grey*vec3(.53,.66,.79),storm*.76);
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

export function daylight(scene: T.Scene, t: Surfaces, compact: boolean) {
  const p = t.palette
  const sun = new T.DirectionalLight(p.sun, 3.8)
  const skyLight = new T.HemisphereLight(p.sky, p.ground, 1.55)
  const fill = new T.DirectionalLight(0xffedd3, 0.64)
  fill.position.set(-0.85, 0.65, 0.39)
  const vector = new T.Vector3()
  const shadowSpan = compact ? 15 : 22
  const size = compact ? 1024 : 2048
  sun.castShadow = true
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, {
    left: -shadowSpan,
    right: shadowSpan,
    top: shadowSpan,
    bottom: -shadowSpan,
    near: 1,
    far: 164,
  })
  sun.shadow.camera.layers.enable(1)
  sun.shadow.camera.layers.enable(3)
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.009
  sun.shadow.bias = -0.000068
  sun.shadow.radius = compact ? 1.95 : 2.9
  scene.add(skyLight, sun, sun.target, fill)
  const uniforms = {
    solar: { value: vector },
    sunTint: { value: new T.Color() },
    horizon: t.horizon,
    zenithTint: { value: new T.Color(p.sky) },
    night: t.dusk,
    storm: { value: 0 },
    seconds: { value: 0 },
    weatherMap: { value: t.weather },
    cumulus: { value: t.cumulus },
    galaxy: { value: t.weather },
    moonRock: { value: t.weather },
    atlasStrength: { value: 0 },
    cloudBand: { value: (p.elevation - 23) * 0.073 },
    fit: { value: new Float32Array(30) },
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 20, 16),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      depthWrite: false,
      defines: t.region === 'Sky' || t.region === 'Snow' ? { AURORA: 1 } : {},
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 500
  scene.add(dome)
  const moon = new T.Color(0xb6d8ff)
  // Avoid requesting or allocating the two optional night maps until
  // twilight. Weather or connection changes can never block the game.
  let requested = false,
    ready = false
  function nightMaps() {
    requested = true
    const loader = new T.TextureLoader()
    void Promise.all([loader.loadAsync('/wild/starlight.webp'), loader.loadAsync('/wild/lunar.webp')])
      .then(([stars, moon]) => {
        stars.wrapS = T.RepeatWrapping
        uniforms.galaxy.value = stars
        uniforms.moonRock.value = moon
        ready = true
      })
      .catch(() => {
        /* The shader keeps its procedural stars and smooth moon. */
      })
  }
  function light(dark: number, cloud: number) {
    if (dark > 0.012 && !requested) nightMaps()
    uniforms.night.value = dark
    uniforms.storm.value = cloud
    const el = T.MathUtils.degToRad(T.MathUtils.lerp(p.elevation, 7, Math.sin(dark * Math.PI)))
    const az = T.MathUtils.degToRad(p.azimuth)
    vector.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(az) * Math.cos(el))
    uniforms.fit.value.set(skyFit(el, p.turbidity + (5 - p.turbidity) * cloud, p.albedo))
    uniforms.horizon.value.setHex(p.mist).multiplyScalar(1.38).lerp(new T.Color(0x415d87), dark)
    uniforms.sunTint.value.setHex(p.sun).lerp(moon, dark)
    sun.color.copy(uniforms.sunTint.value)
    sun.intensity = (4.38 - 3.12 * dark) * (1 - 0.61 * cloud)
    skyLight.color.set(p.sky).lerp(new T.Color(0x718ec6), dark)
    skyLight.groundColor.set(p.ground).lerp(new T.Color(0x635776), dark)
    skyLight.intensity = 1.69 - 0.86 * dark
    fill.color.set(0xffe4be).lerp(moon, dark)
    fill.intensity = 0.73 - 0.54 * dark
  }
  const right = new T.Vector3(),
    up = new T.Vector3(),
    target = new T.Vector3()
  function follow(center: T.Vector3, elapsed: number) {
    if (ready)
      uniforms.atlasStrength.value = Math.min(
        1,
        uniforms.atlasStrength.value + Math.max(0, elapsed - uniforms.seconds.value) * 1.53,
      )
    uniforms.seconds.value = elapsed
    // Anchor the light-space texel grid to the landscape while following the player.
    right.set(vector.z, 0, -vector.x).normalize()
    up.crossVectors(vector, right)
    const snap = (2 * shadowSpan) / size
    target.copy(center)
    for (const axis of [right, up]) {
      const a = axis.dot(center)
      target.addScaledVector(axis, Math.round(a / snap) * snap - a)
    }
    sun.position.copy(target).addScaledVector(vector, 82)
    sun.target.position.copy(target)
  }
  light(0, 0)
  return { uniforms, follow, light, vector, night: uniforms.night, sun }
}
export type Daylight = ReturnType<typeof daylight>
