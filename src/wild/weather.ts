import { almanac } from '../../shared/config'
import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import type { Daylight } from './air'
import type { Surfaces } from './terrain'

// Wind, precipitation, blown blossom, ash and low fireflies are world-space
// effects. Repeating a volume around the eye keeps the population bounded
// without spawning objects or writing instance matrices on each frame.
const vertex = `
attribute vec4 seed;
uniform float seconds,strength,breeze,night;
varying vec2 curve;
varying float alpha,phase;
void main(){
  float t=seconds, p=seed.w*6.283185;
  vec3 extent=vec3(32.,16.,32.);
  vec3 at=seed.xyz*extent;
  vec2 drift=vec2(1.,.35)*breeze;
  float spin=0.;
  vec2 size;
  float glow=1.;
  #if defined(RAIN)
    at.xz+=drift*t*1.43;
    at.y-=t*(12.+5.*seed.z);
    size=vec2(.0042,.139+.083*seed.w);
    glow=.39;
  #elif defined(SNOW)
    spin=p+t*1.36;
    at.y-=t*(.52+.69*seed.x);
    at.xz+=drift*t*.76+vec2(sin(t*1.76+p),cos(t*.74+p))*.31;
    size=vec2(.009+.027*seed.w);
    glow=.47+.48*seed.y;
  #elif defined(BLOSSOM)
    spin=p+t*1.4;
    at.y-=t*(.61+.34*seed.x);
    at.xz+=drift*t*.84+vec2(sin(t*1.36+p),cos(t+p))*.38;
    size=vec2(.034+.047*seed.w)*vec2(.18+.82*abs(sin(1.32*spin)),.93);
  #elif defined(CINDER)
    spin=p+t*.81;
    at.y+=t*(.47+1.29*seed.z);
    at.xz+=drift*t*.63+vec2(sin(t*.81+p),cos(t*1.09+p))*.51;
    size=vec2(.019,.04)*(.73+.65*seed.w);
    glow=.56+.44*sin(p*17.+3.36*t);
  #else
    at.y+=.33*sin(t*1.3+p)+t*.098;
    at.xz+=drift*t*.2+vec2(sin(t*.96+p),cos(t*.53+p))*.52;
    size=vec2(.014+.029*seed.w);
    glow=.21+.79*pow(.5+.5*sin(2.*t+p*24.),2.);
    #ifdef GLOW
      size*=1.85;
      glow*=.72+night;
    #else
      glow*=.62;
    #endif
  #endif
  vec3 rel=mod(at-cameraPosition+extent*.5,extent)-extent*.5;
  vec3 ratio=abs(rel)/(.5*extent);
  float fade=(1.-smoothstep(.68,1.,max(ratio.y,max(ratio.x,ratio.z))))*smoothstep(.32,1.9,length(rel));
  curve=position.xy;
  vec4 center=viewMatrix*vec4(cameraPosition+rel,1.);
  size=max(size,vec2(-center.z*.00096));
  vec2 corner=curve*size;
  #ifdef RAIN
    vec2 dir=normalize((viewMatrix*vec4(drift.x*1.43,-15.,drift.y*1.43,0.)).xy);
    center.xy+=mat2(dir.y,-dir.x,dir.x,dir.y)*corner;
  #else
    center.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*corner;
  #endif
  phase=seed.w;
  alpha=fade*strength*glow;
  gl_Position=projectionMatrix*center;
}`
const fragment = `
varying vec2 curve;
varying float alpha,phase;
uniform vec3 tint;
uniform float night;
void main(){
 float d=length(curve);
 float mask=1.-smoothstep(.1,1.,d);
 vec3 col=tint;
 #ifdef SNOW
   float rays=abs(cos(3.*atan(curve.y,curve.x)));
   mask=max(mask,(1.-smoothstep(.42,1.,d))*.86*pow(rays,6.));
 #elif defined(BLOSSOM)
   float a=abs(curve.x)+.08*sin(curve.y*5.+phase);
   float w=(.56+.26*curve.y)*sqrt(max(.0,1.-curve.y*curve.y));
   mask=(1.-smoothstep(w-.09,w+.02,a))*(1.-smoothstep(.94,1.,abs(curve.y)));
   col=mix(tint*.52,tint,curve.y*.5+.5)+.19*pow(1.-abs(curve.x),12.);
 #elif defined(GLOW) || defined(CINDER)
   col*=.54+2.4*(1.-smoothstep(.01,.28,d));
   mask=mask*mask;
 #endif
 #if !defined(GLOW) && !defined(CINDER)
   col*=1.-night*.57;
 #endif
 gl_FragColor=vec4(col,alpha*mask);
 #include <colorspace_fragment>
}`

export function weatherVolume(scene: T.Scene, t: Surfaces, sky: Daylight) {
  const rand = seedRandom(11973)
  function layer(mode: string, tint: number, count: number, luminous = false) {
    const plane = new T.PlaneGeometry(2, 2)
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', plane.getAttribute('position'))
    g.setIndex(plane.index)
    g.instanceCount = count
    g.setAttribute(
      'seed',
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: count * 4 }, () => rand()),
        4,
      ),
    )
    const strength = { value: 0 }
    const mat = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      defines: { [mode]: 1 },
      blending: luminous ? T.AdditiveBlending : T.NormalBlending,
      uniforms: {
        seconds: t.time,
        strength,
        breeze: t.wind,
        night: sky.night,
        tint: { value: new T.Color(tint).multiplyScalar(luminous ? 3.1 : 1.39) },
      },
    })
    const field = new T.Mesh(g, mat)
    field.renderOrder = 220
    field.frustumCulled = false
    field.layers.set(1)
    scene.add(field)
    return (amount: number) => {
      strength.value = amount
      field.visible = amount > 0.001
    }
  }
  const rain = layer('RAIN', 0xdbefff, 2640)
  const snow = layer('SNOW', 0xf7fcff, 1536)
  const floating =
    t.region === 'Volcano'
      ? layer('CINDER', 0xff7823, 350, true)
      : t.region === 'Sky'
        ? layer('BLOSSOM', 0xffc6dd, 316)
        : t.region === 'Mushroom'
          ? layer('GLOW', 0x61ffdf, 214, true)
          : t.region === 'Swamp' || t.region === 'Jungle'
            ? layer('GLOW', 0xffed56, 156, true)
            : layer('POLLEN', 0xffecb2, 248, true)
  const seasons = almanac.colors.map(({ tint }, i) =>
    layer(['SNOW', 'BLOSSOM', 'GLOW', 'BLOSSOM'][i], tint, [735, 685, 380, 625][i], i === 0 || i === 2),
  )
  for (const effect of seasons) effect(0)
  let snowfall = 0,
    wind = 1
  return {
    set: (climate: string) => {
      const index = almanac.colors.findIndex((c) => c.climate === climate)
      for (const [i, effect] of seasons.entries())
        effect(i === index ? (i === 0 ? 0.91 : i === 2 ? 0.76 : 1) : 0)
      snowfall = climate === 'Snowfall' ? 1 : 0
      wind = index === 3 ? 2.25 : climate === 'Breezy' ? 1.85 : climate === 'Showers' ? 1.52 : 1
    },
    update: (elevation: number) => {
      const r = sky.uniforms.storm.value
      const frost = t.region === 'Snow'
      const summit = T.MathUtils.smoothstep(elevation, t.palette.snow + 4, t.palette.snow + 48)
      const amount = Math.max(snowfall, frost ? 0.43 : summit * 0.38)
      snow(amount)
      rain(r * (1 - summit))
      floating((1 - amount) * (1 - r) * (t.region === 'Ocean' ? 0.31 : 1))
      t.wind.value = t.palette.wind * wind
    },
  }
}
