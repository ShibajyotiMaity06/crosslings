import { footfall as soundPaw } from '../audio'
import * as T from 'three'
import type { Surfaces } from './terrain'
import { groundSampler, path, smooth, clamp } from './land'

// A print is clipped to the exact metre triangles used by the near terrain.
// A quad over the centre of the paw would cut into one side of a steep hill.
// Even the worst four-cell overlap needs at most 16 triangles.
export const patchSize = 48
type Sample = (x: number, z: number) => number
type Corner = [number, number]
const reach = 0.179
export function impression(
  sample: Sample,
  x: number,
  z: number,
  angle: number,
  weight: number,
  time: number,
  vertices: Float32Array,
  start: number,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  let index = start
  const emit = ([u, v]: Corner) => {
    const dx = u - x,
      dz = v - z
    vertices[index++] = u
    vertices[index++] = sample(u, v) + 0.0017
    vertices[index++] = v
    vertices[index++] = c * dx - s * dz
    vertices[index++] = s * dx + c * dz
    vertices[index++] = weight
    vertices[index++] = time
  }
  for (let i = Math.floor(x - reach); i <= Math.floor(x + reach); i++) {
    for (let j = Math.floor(z - reach); j <= Math.floor(z + reach); j++) {
      const a = Math.max(x - reach, i),
        b = Math.min(x + reach, i + 1)
      const d = Math.max(z - reach, j),
        e = Math.min(z + reach, j + 1)
      if (b <= a || e <= d) continue
      const r: Corner[] = [
        [a, d],
        [a, e],
        [b, e],
        [b, d],
      ]
      // The diagonal runs from the northwest to southeast corner in
      // tile space. Share the crossing point between the two polygons.
      const low: Corner[] = [],
        high: Corner[] = []
      for (let k = 0; k < 4; k++) {
        const p = r[k],
          q = r[(k + 1) % 4]
        const f = p[0] + p[1] - i - j - 1,
          g = q[0] + q[1] - i - j - 1
        if (f <= 0) low.push(p)
        if (f >= 0) high.push(p)
        if (f * g < 0) {
          const t = f / (f - g)
          const edge: Corner = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
          high.push(edge)
          low.push(edge)
        }
      }
      for (const poly of [low, high]) {
        for (let k = 2; k < poly.length; k++) {
          emit(poly[0])
          emit(poly[k - 1])
          emit(poly[k])
        }
      }
    }
  }
  vertices.fill(0, index, start + patchSize * 7)
  return (index - start) / 7
}

// One signed distance field combines the metacarpal pad, four toe pads and
// small claw tips. Make the leading edge of the cavity darker than the lip.
const trackFragment = `
  varying vec2 vPad;
  varying float opacity;
  uniform vec3 rim,clay;
  uniform float night;
  float ellipse(vec2 p,vec2 radius) {
    return (length(p/radius)-1.)*min(radius.x,radius.y);
  }
  void main(){
    vec2 p=vPad;
    if(dot(p,p)>.0295)discard;
    float grit=fract(dot(fract(vPad*vec2(568.9,667.8)),vec2(3.307,5.572)));
    p.x=abs(p.x)+.0028*(grit-.5);
    float pad=ellipse(p-vec2(.0,.051),vec2(.047,.041));
    pad=min(pad,ellipse(p-vec2(.032,.073),vec2(.027,.026)));
    pad=min(pad,ellipse(p-vec2(.0,.021),vec2(.025,.026)));
    vec2 a=p-vec2(.024,-.056);
    vec2 b=p-vec2(.072,-.022);
    float toe=ellipse(a+vec2(.14*a.y,0.),vec2(.021,.036));
    toe=min(toe,ellipse(b+vec2(-.25*b.y,0.),vec2(.021,.029)));
    float claw=ellipse(p-vec2(.022,-.108),vec2(.005,.012));
    claw=min(claw,ellipse(p-vec2(.084,-.065),vec2(.005,.011)));
    float d=min(pad,min(toe,claw));
    float w=clamp(fwidth(d),.0015,.012);
    float crush=1.-smoothstep(-w-.004,w+.002,d);
    float wall=1.-smoothstep(.0,.017+w,abs(d-.006));
    float shadow=1.-smoothstep(.0,.032+w,abs(d+.009));
    vec3 pigment=mix(rim,clay,crush);
    pigment*=mix(1.,.34,night);
    gl_FragColor=vec4(pigment,opacity*min(.96,(.52*crush+.135*wall+.069*shadow)*(.86+.24*grit)));
  }
`
const trackVertex = `
  attribute vec4 pad;
  varying vec2 vPad;
  varying float opacity;
  uniform float tick;
  void main(){
    vPad=pad.xy*1.205;
    opacity=pad.z*(1.-smoothstep(12.,29.,tick-pad.w))*
          (1.-smoothstep(6.,11.,distance(position,cameraPosition)));
    gl_Position=opacity<.003?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.);
  }
`

// After take-off the clumps follow shallow ballistic arcs while the finer
// suspended fraction drifts downwind. Dead instances are clipped on the GPU.
const dustVertex = `
  attribute vec4 start, heading;
  uniform float tick, breeze;
  varying float alpha,seed;
  varying vec2 q;
  varying float foggy;
  void main(){
    q=uv;
    seed=heading.z;
    float age=tick-start.w;
    float fine=step(.58,seed);
    foggy=fine;
    float s=fract(seed*31.57);
    float duration=mix(.15+.16*s,.46+.31*s,fine);
    float f=age/duration;
    alpha=heading.w*mix(.54,.21,fine)*(1.-smoothstep(.12,.99,f));
    vec2 side=vec2(-heading.y,heading.x);
    vec3 p=start.xyz;
    p.xz+=(heading.xy*(.23+s*.9)+side*(fract(seed*13.)-.5)*1.68)*age;
    p.xz+=vec2(.47,.13)*age*age*breeze*fine;
    p.y+=.038+age*(duration-age)*mix(6.,1.84,fine)*(.56+.83*fract(seed*23.));
    float size=mix(.006+.019*s,.09+.26*f+.11*s,fine);
    vec4 mv=viewMatrix*vec4(p,1.);
    mv.xy+=position.xy*size;
    gl_Position=f<0.||f>=1.||heading.w==0.?vec4(2.,2.,2.,1.):projectionMatrix*mv;
  }
`
const dustFragment = `
  uniform vec3 dustTint;
  uniform float night;
  uniform sampler2D weather;
  varying vec2 q;
  varying float alpha,seed,foggy;
  void main(){
    vec2 pt=q*2.-1.;
    vec3 tex=texture2D(weather,q*.127+seed).rgb;
    float grain=smoothstep(.28,.78,tex.r+.33*tex.g*.8);
    float coverage=1.-smoothstep(.0,1.,dot(pt,pt)+.42*(tex.b-.5));
    float soft=mix(1.,grain,foggy);
    gl_FragColor=vec4(dustTint*(.8+tex.g*.4)*mix(1.,.26,night),alpha*coverage*soft);
  }
`
export function pawTracks(scene: T.Scene, maps: Surfaces) {
  const snow = maps.region === 'Snow',
    sand = maps.region === 'Desert'
  const bed = maps.region === 'Ocean' || maps.region === 'Swamp'
  const sample = groundSampler()
  const count = 52,
    bursts = 16,
    grains = 14
  const verts = new Float32Array(count * patchSize * 7)
  const data = new T.InterleavedBuffer(verts, 7).setUsage(T.DynamicDrawUsage)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0))
  g.setAttribute('pad', new T.InterleavedBufferAttribute(data, 4, 3))
  const uniforms = { tick: maps.time, night: maps.dusk }
  const tracks = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        clay: { value: new T.Color(snow ? 0x28425e : sand ? 0x64301c : 0x32221e) },
        rim: { value: new T.Color(snow ? 0xdeeaf0 : sand ? 0xffd598 : 0xd7ae81) },
      },
      polygonOffset: true,
      polygonOffsetFactor: -0.26,
      polygonOffsetUnits: -1,
      depthWrite: false,
      transparent: true,
      vertexShader: trackVertex,
      fragmentShader: trackFragment,
    }),
  )
  tracks.frustumCulled = false
  tracks.renderOrder = 84
  tracks.name = 'Pressed tracks'
  const particles = new T.InstancedBufferGeometry()
  const base = new T.PlaneGeometry(1, 1)
  particles.setIndex(base.index)
  for (const key of ['position', 'uv']) particles.setAttribute(key, base.getAttribute(key))
  const spawn = new T.InstancedBufferAttribute(new Float32Array(bursts * grains * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const axis = new T.InstancedBufferAttribute(new Float32Array(bursts * grains * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  particles.setAttribute('start', spawn)
  particles.setAttribute('heading', axis)
  particles.instanceCount = bursts * grains
  const powder = new T.Mesh(
    particles,
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        weather: { value: maps.weather },
        breeze: maps.wind,
        dustTint: { value: new T.Color(snow ? 0xe0f0ff : sand ? 0xf5a85c : bed ? 0xdbb57d : 0xa7956b) },
      },
      depthWrite: false,
      transparent: true,
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
    }),
  )
  powder.frustumCulled = false
  powder.name = 'Footfall spray'
  powder.renderOrder = 85
  tracks.visible = powder.visible = false
  scene.add(tracks, powder)
  const held = [false, false, false, false]
  let stamp = 0,
    plumes = 0,
    lastPrint = -40,
    lastDust = -40
  const previous = new T.Vector3()
  function update(
    position: T.Vector3,
    angle: number,
    planted: boolean[],
    speed: number,
    air: number,
    rest: boolean,
  ) {
    const time = maps.time.value
    const jumped = previous.distanceToSquared(position) > 9
    previous.copy(position)
    if (jumped) {
      verts.fill(0)
      axis.array.fill(0)
      lastPrint = lastDust = -40
      held.fill(false)
    }
    // Swimming paws never touch the terrain. Trigger a softer, slower
    // splash from the paddle stroke instead.
    if (position.y < -0.12 && !jumped && !rest && speed > 0.48 && air < 0.032) soundPaw(true)
    for (let i = 0; i < planted.length; i++) {
      const set = planted[i] && !rest && speed > 0.48 && air < 0.032 && !jumped
      const footfall = set && !held[i]
      held[i] = set
      if (!footfall) continue
      const paw = maps.paws.value[i]
      const x = paw.x - 0.034 * Math.sin(angle),
        z = paw.z - 0.034 * Math.cos(angle)
      const y = sample(x, z)
      soundPaw(y < 0.095)
      if (y < 0.095 || Math.abs(y + 0.039 - paw.y) > 0.132) continue
      const beach = 1 - smooth(1.85, 3.64, y)
      const road = 1 - smooth(1.14, 2.05, path(x, z))
      const compression = snow
        ? 0.96
        : sand
          ? 0.79 * (1 - 0.93 * road)
          : Math.max(0.81 * beach, bed ? 0.29 : 0.09)
      if (compression > 0.15) {
        const offset = (stamp++ % count) * patchSize * 7
        impression(sample, x, z, angle, compression, time, verts, offset)
        data.needsUpdate = true
        lastPrint = time
      }
      const strength =
        (snow ? 0.9 : sand ? 0.98 : bed ? 0.51 : 0.32) *
        (1 - maps.wetness.value * 0.83) *
        (0.5 + clamp(speed * 0.068)) *
        (snow ? 1 : 1 - 0.69 * road)
      if (strength > 0.071) {
        const start = plumes++ % bursts
        for (let j = 0; j < grains; j++) {
          const k = start * grains + j
          const seed = (k * 0.6180339887 + plumes * 0.31691) % 1
          spawn.setXYZW(k, x, y, z, time)
          axis.setXYZW(k, Math.sin(angle), Math.cos(angle), seed, strength)
        }
        spawn.needsUpdate = axis.needsUpdate = true
        lastDust = time
      }
    }
    tracks.visible = time - lastPrint < 29
    powder.visible = time - lastDust < 0.79
    return stamp
  }
  return update
}
