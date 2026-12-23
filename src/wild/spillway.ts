import * as T from 'three'
import { seedRandom } from '../../shared/genes'
import { tau } from './artisan'
import type { World } from './world'

// The stream coordinate measures seconds since the water passed the lip.
// Advecting small features along it makes them stretch with the accelerating
// flow. A second, finer stream fans out behind the main body.
export const impact = new T.Vector2(-78.6, -66.7)
export function streams() {
  const pos: number[] = [],
    coords: number[] = [],
    params: number[] = [],
    indices: number[] = []
  for (let stream = 0; stream < 3; stream++) {
    const src = stream === 0 ? -90.24 : stream === 1 ? -67.85 : -90.58
    const direction = stream === 1 ? -1 : 1
    const vx = stream === 0 ? 2.88 : stream === 1 ? -1.95 : 1.57
    const vz = stream === 0 ? 3.06 : stream === 1 ? 1.94 : 3.66
    const rx = stream === 0 ? 2.04 : stream === 1 ? 0.73 : 0.29
    const rz = stream === 0 ? 2.65 : stream === 1 ? 1.91 : 0.49
    const steps = 52,
      sides = stream === 2 ? 7 : 14
    for (let j = 0; j <= steps; j++) {
      const time = (j / steps) * 3.89 - 0.28,
        t = Math.max(0, time),
        f = t / 3.54
      const width = 1 - 0.32 * Math.sin(3.5 * f) + f * f * 1.18
      const dx = src + time * vx,
        dy = 61.04 - 4.905 * t * t,
        dz = -77.1 + vz * t + (stream === 2 ? 2.92 : 0)
      for (let k = 0; k <= sides; k++) {
        const u = k / sides,
          angle = tau * u
        const sx = Math.cos(angle),
          sz = Math.sin(angle)
        const corrugation =
          width *
          (1 +
            0.13 * Math.sin(5 * angle + 0.66 * stream + t * 1.8) +
            0.07 * Math.cos(3 * angle + stream + t * 0.72))
        const x = dx + sx * rx * corrugation * (0.22 + 0.78 * Math.min(1, t * 2.1))
        const y = dy - (0.28 * direction * sx) / (1 + t * 9)
        const z = dz + sz * rz * corrugation
        pos.push(x, y, z)
        coords.push(u, time)
        params.push(sx, sz, f, stream)
        const a = pos.length / 3 - 1
        if (j && k) indices.push(a - sides - 2, a - sides - 1, a, a - sides - 2, a, a - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  g.setAttribute('stream', new T.Float32BufferAttribute(params, 4))
  g.setIndex(indices)
  return g
}
export function spillway(w: World) {
  const env = w.maps
  const volcanic = env.region === 'Volcano'
  const uniforms = {
    weather: { value: env.weather },
    time: env.time,
    wind: env.wind,
    night: w.sky.night,
    spray: { value: new T.Color(env.palette.shallow) },
    solar: { value: w.sky.vector },
    hot: { value: volcanic ? 1 : 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    uniform float time,wind;
    attribute vec4 stream;
    varying vec2 flow;
    varying vec3 edge;
    varying vec3 eye;
    void main(){
      vec3 p=position;
      flow=uv;
      float t=uv.y;
      float f=stream.z;
      edge=vec3(stream.xy,stream.w);
      float twist=sin((time-t)*1.76+stream.w*4.);
      float weight=f*f*(1.+wind*.46);
      p.x+=weight*(.52*twist+.38*sin((time-t)*5.8+stream.w*6.4));
      p.z+=weight*(.45*cos((time-t)*4.9+stream.w*3.1)+.62*twist);
      p.xz+=stream.xy*max(0.,f)*(.32*cos((time-t)*9.+stream.w*1.12+dot(stream.xy,vec2(1.7,2.8))));
      eye=cameraPosition-p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    uniform sampler2D weather;
    uniform float time,night,hot;
    uniform vec3 solar,spray;
    varying vec2 flow;
    varying vec3 edge;
    varying vec3 eye;
    void main(){
      vec2 dir=normalize(edge.xy);
      float u=flow.x;
      float v=flow.y;
      float speed=mix(1.,.65,hot);
      vec2 coord=vec2(u,(v-speed*time)*.067+edge.z*.27);
      vec3 ribbon=texture2D(weather,coord*vec2(1.,.82)).rgb;
      vec3 thread=texture2D(weather,vec2(u*3.,(v-speed*time*1.038)*.069)+ribbon.rg*.049).rgb;
      vec3 fine=texture2D(weather,vec2(u*5.,(v-speed*time*1.056)*.43)+thread.gb*.092).rgb;
      float fall=smoothstep(.0,3.58,v);
      float facing=abs(dot(normalize(eye),normalize(vec3(dir.x,.16,dir.y))));
      float foam=smoothstep(.31,.84,ribbon.g*.83+thread.b*.23+fine.b*.28);
      float water=clamp(.42+.39*foam+.34*thread.r+.19*fine.g,.2,1.5);
      vec3 tint=mix(vec3(.015,.37,.51)+spray*.225,vec3(.83,1.07,1.21),foam);
      vec3 light=mix(vec3(1.26,1.19,1.04),vec3(.15,.23,.42),night);
      float sun=dot(solar.xz,dir);
      vec3 col=tint*water*light*(.87+.34*sun+.16*thread.b);
      col+=vec3(.27,.32,.38)*pow(1.-facing,2.)*(1.-night*.71);
      col=mix(col,vec3(2.86,.58,.071)*(.23+1.42*foam*foam)*(.72+thread.g*.69),hot);
      float fringe=smoothstep(.21,.71,facing*.44+.52*thread.g+.25*ribbon.g+.15*fine.g);
      float opacity=fringe*(.74+.24*foam)*(1.-fall*.2);
      gl_FragColor=vec4(col,opacity);
      #include <colorspace_fragment>
    }`,
  })
  const fall = new T.Mesh(streams(), material)
  fall.name = 'High channel spill'
  fall.renderOrder = 326
  w.scene.add(fall)
  // Backlit spray breaks into separate wisps rising out of the impact pool.
  const q = new T.PlaneGeometry(2, 2)
  const g = new T.InstancedBufferGeometry(),
    rand = seedRandom(690)
  g.setAttribute('position', q.getAttribute('position'))
  g.setIndex(q.index)
  g.instanceCount = 177
  g.setAttribute(
    'seed',
    new T.InstancedBufferAttribute(Float32Array.from({ length: g.instanceCount * 4 }, rand), 4),
  )
  const mist = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
    attribute vec4 seed;
    uniform float time,wind;
    varying vec2 corner,drift;
    varying float alpha;
    void main(){
      float t=fract(seed.x+time*(.26+.49*seed.w));
      float a=seed.y*6.2831;
      float radius=(1.+t*9.9)*(.45+seed.z);
      vec3 p=vec3(cos(a)*radius+t*t*wind*5.4,(.38+seed.z)*sin(t*2.74)*(2.04+seed.w*4.5),sin(a)*radius-1.7);
      p.x+=sin(seed.x*412.17)*2.6;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      corner=position.xy;
      drift=seed.zw+corner*.12-vec2(.026,.031)*time;
      alpha=(1.-t*t)*(.051+.128*seed.z);
      mv.xy+=corner*vec2(1.13,1.)*(.74+seed.y+.77*t)*(1.18+seed.w*1.61);
      gl_Position=projectionMatrix*mv;
    }`,
      fragmentShader: `
    uniform sampler2D weather;
    uniform float night,hot;
    varying vec2 corner,drift;
    varying float alpha;
    void main(){
      vec3 n=texture2D(weather,drift).rgb;
      float mist=(1.-smoothstep(.0,1.,dot(corner,corner)))*smoothstep(.22,.75,n.g+.3*n.r);
      vec3 color=mix(vec3(.87,1.12,1.24),vec3(.11,.22,.36),night)*(.68+.59*n.g);
      color=mix(color,vec3(1.27,.34,.097),hot);
      gl_FragColor=vec4(color,mist*alpha);
    }`,
    }),
  )
  mist.position.set(impact.x, 0.15, impact.y)
  mist.name = 'High channel spray'
  mist.renderOrder = 342
  mist.frustumCulled = false
  mist.layers.set(1)
  w.scene.add(mist)
  w.detail.push((eye) => {
    mist.visible = eye.distanceToSquared(mist.position) < 601 ** 2
  })
}
