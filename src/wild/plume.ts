import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import type { World } from './world'

// Small volumes of backlit vapour, advected by the same gust as the grass.
// Density fades at the rim, at the source, and at the end of a parcel's life.
export function plume(w: World, at: T.Vector3, kind: 'flue' | 'mist', height: number, width: number) {
  const quad = new T.PlaneGeometry(2, 2)
  const geometry = new T.InstancedBufferGeometry()
  const count = kind === 'flue' ? 48 : 103
  const rand = seedRandom(2364 + Math.round(at.x))
  geometry.setIndex(quad.index)
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute(
    'particle',
    new T.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, rand), 4),
  )
  geometry.instanceCount = count
  const material = new T.ShaderMaterial({
    uniforms: {
      time: w.maps.time,
      wind: w.maps.wind,
      humidity: { value: w.maps.weather },
      night: w.sky.night,
      fog: w.sky.uniforms.horizon,
      solar: { value: w.sky.vector },
      range: { value: new T.Vector2(width, height) },
    },
    defines: kind === 'flue' ? { WARM: 1 } : {},
    transparent: true,
    depthWrite: false,
    vertexShader: `
     attribute vec4 particle;
     uniform float time,wind;
     uniform vec2 range;
     varying vec2 corner,source;
     varying float density,glare;
     uniform vec3 solar;
     void main(){
      float phase=particle.x*6.2832;
      float age=fract(particle.y+time*(.083+.076*particle.z));
      float gust=sin(time*.58+phase+age*1.92);
      #ifdef WARM
        vec3 q=vec3(age*age*(5.4+particle.w)*wind+.38*age*gust,age*range.y,age*age*2.16*wind+.39*age*cos(phase+age*4.));
        float size=(.26+1.68*age)*range.x*(.53+particle.z*.62);
        vec2 radius=vec2(size,size*.79);
        float fade=.179;
      #else
        vec3 q=vec3((particle.w-.5)*range.x+age*9.1*wind,(.29+particle.z)*range.y+gust*.22,7.*sin(phase)+age*1.41);
        vec2 radius=range*vec2(.16,.51)*(.93+particle.z*.51);
        float fade=.089;
      #endif
      corner=position.xy;
      source=particle.zw+corner*.073+vec2(-.005,.013)*time;
      vec4 pos=modelViewMatrix*vec4(q,1.);
      density=fade*pow(max(0.,sin(age*3.14159)),1.4)*smoothstep(.42,4.28,-pos.z);
      glare=pow(max(.0,dot(normalize(pos.xyz),mat3(viewMatrix)*solar)),6.);
      pos.xy+=corner*radius;
      gl_Position=projectionMatrix*pos;
     }`,
    fragmentShader: `
     uniform sampler2D humidity;
     uniform vec3 fog;
     uniform float night;
     varying vec2 corner,source;
     varying float density,glare;
     void main(){
       vec3 n=texture2D(humidity,source).rgb;
       float foglet=(1.-smoothstep(.0,1.,dot(corner,corner)))*smoothstep(.28,.83,n.g+.29*n.b);
       vec3 color=fog*(.64+.49*n.r+.42*glare)+vec3(.18-.136*night);
       gl_FragColor=vec4(color,density*foglet);
     }`,
  })
  const cloud = new T.Mesh(geometry, material)
  cloud.position.copy(at)
  cloud.layers.set(1)
  cloud.frustumCulled = false
  cloud.renderOrder = 364
  w.scene.add(cloud)
  w.detail.push((eye) => {
    cloud.visible = eye.distanceToSquared(at) < 161 ** 2
  })
}
