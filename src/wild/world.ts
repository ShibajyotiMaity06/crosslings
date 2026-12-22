import * as T from 'three'
import type { Genes } from '../../shared/genes'
import { companion } from './animal'
import { ground, clamp } from './land'
import { surfaces, terrain } from './terrain'
import { atmosphere, water, birds } from './sky'
import { forest, meadow } from './forest'
import { range as R } from '../../shared/config'
export async function landscape(root: HTMLElement, genes?: Genes) {
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  r.domElement.id = 'range'
  r.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block'
  root.prepend(r.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.08, 2400)
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  let scale = 1
  const resize = () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    r.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt(1900000 / innerWidth / innerHeight)) * scale)
    r.setSize(innerWidth, innerHeight, false)
  }
  window.addEventListener('resize', resize)
  resize()
  const maps = await surfaces()
  const grass = meadow(scene)
  const sky = atmosphere(scene, maps),
    mountains = terrain(scene, maps),
    woods = forest(scene, maps),
    lake = water(scene, sky),
    flock = birds(scene)
  const player = new T.Vector3(R.spawn[0], ground(...R.spawn), R.spawn[1])
  const pet = companion(genes)
  scene.add(pet.fox)
  const aim = new T.Vector3()
  let tx = -10000,
    tz = -10000
  function refresh() {
    if (Math.hypot(player.x - tx, player.z - tz) > 14) {
      tx = player.x
      tz = player.z
      mountains.update(tx, tz)
      woods.update(tx, tz)
    }
  }
  let elapsed = 0,
    previous = 0
  const state = { title: true, yaw: 0, pitch: 0.21, zoom: 4.4, speed: 0, air: 0, rest: false }
  let onFrame = (_dt: number) => {}
  function tick(now: number) {
    const dt = clamp((now - previous) * 0.001, 0, 0.1)
    previous = now
    if (document.hidden) return
    elapsed += dt
    onFrame(dt)
    refresh()
    grass.wind.value = elapsed
    grass.update(player.x, player.z)
    sky.follow(player)
    flock(elapsed, player.x, player.y, player.z)
    const { x, y, z } = player
    pet.fox.position.copy(player)
    pet.animate(elapsed, state.speed, state.air, state.rest)
    if (state.title) {
      pet.fox.rotation.y = 0.54
      pet.head.rotation.y = 0.79 + 0.09 * Math.sin(elapsed)
      pet.tail.rotation.y = 0.24
      const portrait = camera.aspect < 0.94
      camera.fov = portrait ? 57 : 48
      camera.position.set(x - 1.12, y + 1.28, z + (portrait ? 5.45 : 4.56))
      aim.set(x - (portrait ? -1.13 : 2.03), y + 1.83, z - 8)
    } else {
      camera.fov = camera.aspect < 0.94 ? 67 : 59
      const d = state.zoom * Math.cos(state.pitch)
      aim.set(x, y + 0.91, z)
      const cx = x - Math.sin(state.yaw) * d,
        cz = z + Math.cos(state.yaw) * d
      camera.position.set(
        cx,
        Math.max(0.58, ground(cx, cz) + 0.54, y + 0.91 + state.zoom * Math.sin(state.pitch)),
        cz,
      )
    }
    const face = pet.fox.rotation.y,
      dx = Math.sin(face) * 0.48,
      dz = Math.cos(face) * 0.48
    pet.fox.rotation.order = 'YXZ'
    pet.fox.position.y -= 0.032
    pet.fox.rotation.x = clamp(
      Math.atan2(ground(x - dx, z - dz) - ground(x + dx, z + dz), 0.96),
      -0.6,
      0.6,
    )
    pet.fox.rotation.z = clamp(
      Math.atan2(ground(x + dz, z - dx) - ground(x - dz, z + dx), 0.96),
      -0.38,
      0.38,
    )
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    lake(r, camera, elapsed)
    r.render(scene, camera)
  }
  refresh()
  r.setAnimationLoop(tick)
  return {
    pet,
    grass,
    state,
    scene,
    player,
    woods,
    camera,
    canvas: r.domElement,
    sky,
    mountains,
    maps,
    update: (f: typeof onFrame) => {
      onFrame = f
    },
    quality: (value: number) => {
      scale = value
      resize()
    },
  }
}
export type World = Awaited<ReturnType<typeof landscape>>
