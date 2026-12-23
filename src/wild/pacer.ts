import * as T from 'three'
import { range as R } from '../../shared/config'
import { companion } from './animal'
import { trace, type TrailRecord } from './pace'
import { clamp, distance } from './land'
import type { World } from './world'
import type { Genes } from '../../shared/genes'

// A previous run is a local animation with its own skeleton and leg IK.
// It has no collisions, footprint emitters, shadows, sounds or game state.
export function pacer(w: World, genes?: Genes) {
  const clock = { value: 0 },
    opacity = { value: 0 }
  const outline = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { clock, opacity },
    vertexShader: `
    #include <morphtarget_pars_vertex>
    varying float rim;
    varying vec3 location;
    void main(){
      #include <begin_vertex>
      #include <morphtarget_vertex>
      vec4 eye=modelViewMatrix*vec4(transformed,1.);
      location=(modelMatrix*vec4(transformed,1.)).xyz;
      rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `
    varying float rim;
    varying vec3 location;
    uniform float clock;
    uniform float opacity;
    void main(){
       float thread=sin(location.y*22.+location.z*1.37-clock*5.3)*.5+.5;
       float sheen=pow(clamp(rim,0.,1.),2.);
       vec3 c=mix(vec3(.022,.35,.56),vec3(.16,1.04,1.13),thread*.26+sheen*.73);
       c+=smoothstep(.57,.93,rim)*vec3(1.08,.92,.39);
       gl_FragColor=vec4(c,(.15+.72*sheen+.083*thread*thread)*opacity);
    }`,
  })
  let actor: ReturnType<typeof companion> | undefined
  function prime() {
    if (actor) return
    actor = companion(genes, undefined, true)
    actor.fox.name = 'Personal best'
    actor.fox.traverse((part) => {
      if (!(part instanceof T.Mesh)) return
      part.visible = !!part.geometry.getAttribute('strand')
      part.material = outline
      part.castShadow = part.receiveShadow = false
      part.layers.set(1)
      part.renderOrder = 4
    })
    actor.fox.visible = false
    w.scene.add(actor.fox)
  }
  function hide() {
    if (actor) actor.fox.visible = false
  }
  function follow(run: TrailRecord, time: number) {
    const q = trace(run, time)
    if (!q || !actor) {
      hide()
      return
    }
    const gap = distance(q.x, q.z, w.player.x, w.player.z)
    const { fadeAt, hiddenAt, clearance } = R.pace
    // Fade out close to the live fox and beyond the detailed terrain.
    opacity.value = clamp((gap - clearance) / 0.87) * clamp((hiddenAt - gap) / (hiddenAt - fadeAt))
    if (opacity.value <= 0) {
      hide()
      return
    }
    clock.value = time
    actor.fox.visible = true
    actor.fox.rotation.y = q.heading
    actor.place(q.x, q.z, q.height)
    actor.animate(time, q.speed, q.height)
  }
  return { prime, follow, hide }
}
