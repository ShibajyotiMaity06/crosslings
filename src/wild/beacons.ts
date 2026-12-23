import * as T from 'three'

export type Lantern = { position: T.Vector3; size: number }

// Draw the corona for every visible lantern in one batch. It follows the
// depth of its glass housing, so an opaque wall hides the glow too.
export function lanterns(
  scene: T.Scene,
  entries: Lantern[],
  night: { value: number },
  clock: { value: number },
) {
  const lamps = [new T.Vector4(), new T.Vector4(), new T.Vector4()]
  const quad = new T.PlaneGeometry(2, 2)
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setIndex(quad.index)
  const instance = new T.InstancedBufferAttribute(new Float32Array(entries.length * 4), 4)
  geometry.setAttribute('glass', instance)
  geometry.instanceCount = entries.length
  for (const [i, v] of entries.entries())
    instance.setXYZW(i, v.position.x, v.position.y, v.position.z, v.size)
  const mat = new T.ShaderMaterial({
    uniforms: { night, clock },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    uniform float night,clock;
    attribute vec4 glass;
    varying float fade;
    varying vec2 disk;
    void main(){
      vec4 c=viewMatrix*vec4(glass.xyz,1.);
      disk=position.xy;
      float md=max(0.,-c.z);
      float flicker=.93+.05*sin(6.3*clock+glass.y)+.028*cos(9.2*clock-glass.x);
      fade=(.18+night)*flicker*(1.-smoothstep(173.,540.,md))*smoothstep(.12,1.,md);
      c.xy+=position.xy*max(glass.w*2.18,md*.014);
      c.z+=glass.w*.53;
      gl_Position=projectionMatrix*c;
    }`,
    fragmentShader: `
    varying float fade;
    varying vec2 disk;
    void main(){
     float d=length(disk);
     float halo=max(0.,exp(-d*4.61)-.011);
     vec3 hue=mix(vec3(1.,.16,.035),vec3(1.,.56,.14),1.-smoothstep(.0,.34,d));
     gl_FragColor=vec4(hue*1.74,fade*halo);
    }`,
  })
  const glow = new T.Mesh(geometry, mat)
  glow.frustumCulled = false
  glow.renderOrder = 270
  glow.layers.set(1)
  scene.add(glow)
  const nearby: number[] = []
  const dist = new Float32Array(entries.length)
  function follow(p: T.Vector3, t: number) {
    nearby.length = 0
    for (let j = 0; j < entries.length; j++) {
      const d = entries[j].position.distanceToSquared(p)
      if (d > 20 * 20) continue
      dist[j] = d
      nearby.push(j)
    }
    nearby.sort((a, b) => dist[a] - dist[b])
    for (let i = 0; i < lamps.length; i++) {
      const key = nearby[i],
        entry = entries[key]
      if (!entry) {
        lamps[i].w = 0
        continue
      }
      const { x, y, z } = entry.position
      const fade = 1 - T.MathUtils.smoothstep(dist[key], 11 * 11, 20 * 20)
      const pulse = 0.94 + 0.06 * Math.sin(t * 6.3 + y) + 0.03 * Math.cos(t * 9.2 - x)
      lamps[i].set(x, y, z, fade * entry.size * entry.size * pulse)
    }
  }
  return { lamps, follow }
}

export const spill = `
uniform vec4 lantern[3];
vec3 lanternLight(vec3 rgb,vec3 point,vec3 normal){
 vec3 fire=vec3(.0);
 for(int j=0;j<3;j++){
   vec4 src=lantern[j];
   vec3 toLamp=src.xyz-point;
   float d2=dot(toLamp,toLamp);
   float light=src.w*(1.-smoothstep(1.,17.,d2))/(d2+.21);
   float ndl=dot(toLamp,normal)*inversesqrt(.001+d2);
   fire+=vec3(1.16,.49,.118)*light*(.12+.88*max(ndl,0.));
 }
 return rgb+fire*(.18+night*.55)*(.51+.81*sqrt(max(rgb,vec3(.0))));
}`
