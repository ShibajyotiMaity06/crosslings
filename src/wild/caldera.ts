import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { vec, tau } from './artisan'
import { ground } from './land'
import type { World } from './world'

// Each plume has a finite volume, aligned to gravity. March its entry-to-exit
// segment in source space. The high frequency flow moves faster than the
// broad roll. It can be viewed from the lake, across the saddle or from above.
const smokeVertex = `
varying vec3 at;
void main(){
  at=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
}`
const smokeFragment = `
uniform highp sampler3D ash;
uniform float clock,wind,dusk,height,offset;
uniform vec3 origin,mist,light,solar;
varying vec3 at;
void main(){
  vec3 ray=normalize(at-cameraPosition);
  vec3 p=(at-origin)/height;
  vec3 box=vec3(.56,.5,.43);
  vec3 mid=vec3(.127,.5,.048);
  vec3 d=(mid+box*sign(ray)-p)/(ray+vec3(.0000001));
  float span=max(.0,min(d.x,min(d.y,d.z)));
  float drift=clock*.073+offset;
  float rise=clock*.122+offset;
  float strength=.77+.23*sin(1.86*clock+offset);
  float dist=distance(origin,cameraPosition);
  float ds=span/float(STEPS);
  float jitter=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
  vec3 integrated=vec3(0.);
  float transmission=1.;
  for(int i=0;i<STEPS;i++){
    vec3 v=p+ray*ds*(.34+.32*jitter+float(i));
    float h=v.y;
    float wobble=.028*sin(h*13.13-clock*.58)*min(1.,h*8.);
    vec2 axis=vec2(.268,.126)*wind*h*h*.72+vec2(wobble,.5*wobble);
    float radius=.037+.259*h+.044*sin(h*2.91)+.039*sin(17.1*h-1.62*clock)*h;
    float r=length(v.xz-axis)/radius;
    if(r>1.38)continue;
    vec3 uvw=(v-vec3(axis.x,0.,axis.y))*vec3(1.63,.83,1.63);
    vec3 base=texture(ash,uvw+vec3(.17,-drift,.197)).rgb;
    vec3 curl=texture(ash,2.67*uvw+vec3(-.17*drift,-rise,.31*drift)+base.bgr*.105).rgb;
    float roll=base.r+.51*curl.r-.717;
    float opacity=smoothstep(.0,.21,.82-r+roll*1.34);
    opacity*=smoothstep(.0,.081,h)*(1.-smoothstep(.58,1.,h));
    float a=1.-exp(-28.1*ds*opacity);
    vec3 core=vec3(.013,.012,.024);
    float shading=smoothstep(.15,.76,.9*base.g+.59*curl.g+.4*r-.41-.41*roll);
    vec3 ashColor=mix(core,vec3(.293,.221,.198),shading);
    ashColor+=light*.066*pow(clamp(dot(solar,ray),0.,1.),5.);
    ashColor*=1.-.78*dusk;
    float fume=exp(-9.95*max(0.,h-.21*roll))*strength;
    float flame=smoothstep(.39,.81,base.b*.49+.65*curl.r);
    vec3 ember=vec3(4.21,.396,.041)*fume*(.18+flame*1.63);
    integrated+=transmission*a*(ashColor+ember);
    transmission*=1.-a;
    if(transmission<.022)break;
  }
  float alpha=1.-transmission;
  if(alpha<.004)discard;
  float blend=smoothstep(.244,.64,dist/height);
  vec3 haze=mix(integrated/max(.001,alpha),mist*.61,.17*smoothstep(74.,1110.,dist));
  gl_FragColor=vec4(haze,alpha*blend);
}`

// Incandescent fragments have independent ballistic arcs. Streaks point
// down the projected velocity of the fragment, even on the return flight.
function ejecta(w: World, center: T.Vector3, h: number, seed: number) {
  const rng = seedRandom(243 + seed)
  const count = 321,
    base = new T.PlaneGeometry(1, 1)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', base.getAttribute('position'))
  g.setIndex(base.index)
  const list = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  for (let i = 0; i < count; i++) list.setXYZW(i, tau * rng(), rng(), rng(), rng())
  g.setAttribute('stone', list)
  g.instanceCount = count
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: w.maps.time, height: { value: h }, source: { value: center } },
    vertexShader: `
      attribute vec4 stone;
      uniform float clock,height;
      uniform vec3 source;
      varying vec2 quad;
      varying float energy;
      void main(){
        float t=fract(clock*(.12+.14*stone.y)+stone.w);
        float v=.12+.229*stone.y;
        vec2 outward=vec2(cos(stone.x),sin(stone.x));
        vec2 plane=outward*(.03+.37*stone.z)*t;
        vec3 pos=source+height*vec3(plane.x,.031+v*3.51*t*(1.-t),plane.y);
        vec3 velocity=vec3(outward.x*.34,v*3.51*(1.-2.*t),outward.y*.34);
        vec3 view=(viewMatrix*vec4(pos,1.)).xyz;
        vec2 tangent=normalize((mat3(viewMatrix)*velocity).xy+vec2(.0001));
        vec2 across=vec2(tangent.y,-tangent.x);
        float size=max(.0028*height,-view.z*.0015);
        view.xy+=size*(tangent*(1.+stone.z*4.41)*position.y+across*position.x);
        quad=position.xy*2.;
        gl_Position=projectionMatrix*vec4(view,1.);
        energy=(1.-smoothstep(.43,.995,t))*(.46+.54*stone.z);
      }`,
    fragmentShader: `
      varying vec2 quad;
      varying float energy;
      void main(){
        float weight=exp(-3.83*dot(quad,quad))*energy;
        gl_FragColor=vec4(vec3(6.,1.76,.21),weight);
      }`,
  })
  const jets = new T.Mesh(g, m)
  jets.frustumCulled = false
  jets.renderOrder = 343
  w.scene.add(jets)
}

export const vents = [
  [-124, -434, 243],
  [148, -491, 203],
  [-297, -426, 127],
  [531, -372, 142],
]
export function caldera(w: World) {
  if (!w.maps.ash) return
  const compact = matchMedia('(pointer:coarse)').matches
  for (const [id, [x, z, h]] of vents.entries()) {
    const center = vec(x, ground(x, z) - 0.079 * h, z)
    const g = new T.BoxGeometry(1.12 * h, h, 0.86 * h)
    const m = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      defines: { STEPS: compact ? 19 : 32 },
      uniforms: {
        height: { value: h },
        origin: { value: center },
        offset: { value: id * 5.816 },
        ash: { value: w.maps.ash },
        clock: w.maps.time,
        wind: w.maps.wind,
        dusk: w.sky.night,
        mist: w.sky.uniforms.horizon,
        light: w.sky.uniforms.sunTint,
        solar: { value: w.sky.vector },
      },
      vertexShader: smokeVertex,
      fragmentShader: smokeFragment,
    })
    const volume = new T.Mesh(g, m)
    volume.name = 'Volcanic ash'
    volume.position.copy(center).add(vec(0.127 * h, 0.5 * h, 0.048 * h))
    volume.renderOrder = 337
    w.scene.add(volume)
    ejecta(w, center, h, id)
  }
}
