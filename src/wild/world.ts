import { Barriers } from './barriers'
import { saving, onPowerChange } from '../power'
import * as T from 'three'
import { headlands } from './horizon'
import { sightLine, frameSummit, boomLength } from './sight'
import type { Genes } from '../../shared/genes'
import { companion } from './animal'
import { ground, clamp } from './land'
import { pawTracks } from './paw-tracks'
import { surfaces, terrain } from './terrain'
import { water } from './sky'
import { birds } from './flock'
import { weatherVolume } from './weather'
import { daylight } from './air'
import { composer } from './finish'
import type { Region } from './palette'
import { forest } from './forest'
import { meadow } from './meadow'
import { range as R } from '../../shared/config'
export async function landscape(root: HTMLElement, genes?: Genes, biome: Region = 'Range') {
  const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  r.domElement.id = 'range'
  r.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block'
  root.prepend(r.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.08, 3840)
  camera.layers.enable(1)
  r.info.autoReset = false
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  const compact = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 650
  // Track sustained pressure only. Initial texture uploads, a tab switch and a
  // single landscape cache miss should never lower image resolution.
  let scale = 1,
    auto = true,
    frames = 0,
    cost = 0,
    cooldown = 2.5
  function adjust(raw: number) {
    if (!auto || raw > 0.3 || raw <= 0) return
    if (cooldown > 0) {
      cooldown -= raw
      return
    }
    frames++
    cost += raw
    if (cost < 2.4) return
    const ms = (1000 * cost) / frames
    frames = cost = 0
    const target =
      ms > 36
        ? Math.max(0.68, scale - (ms > 48 ? 0.19 : 0.1))
        : ms < 23
          ? Math.min(1, scale + 0.05)
          : scale
    if (target !== scale) {
      scale = target
      cooldown = ms > 36 ? 1.1 : 4
      resize()
    }
  }
  const resize = () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    r.setPixelRatio(
      Math.min(devicePixelRatio, Math.sqrt((compact ? 910000 : 1900000) / innerWidth / innerHeight)) *
        scale *
        (saving() ? 0.78 : 1),
    )
    r.setSize(innerWidth, innerHeight, false)
  }
  onPowerChange(() => {
    if (auto) scale = 1
    cooldown = 1
    frames = cost = 0
    resize()
  })
  window.addEventListener('resize', resize)
  resize()
  const maps = await surfaces(biome)
  const grass = meadow(scene, maps)
  const sky = daylight(scene, maps, compact),
    airborne = weatherVolume(scene, maps, sky),
    mountains = terrain(scene, maps),
    woods = forest(scene, maps),
    lake = water(scene, sky, maps),
    finish = composer(r, sky, maps, camera, compact),
    flock = birds(scene, biome)
  headlands(scene, maps, sky, compact)
  const player = new T.Vector3(R.spawn[0], ground(...R.spawn), R.spawn[1])
  const pet = companion(genes, maps)
  maps.paws.value = pet.contacts
  const prints = pawTracks(scene, maps)
  pet.solar.value = sky.vector
  scene.add(pet.fox)
  const barriers = new Barriers()
  const structures: T.Object3D[] = [],
    detail: Array<(eye: T.Vector3) => void> = []
  const clear = sightLine(structures)
  const aim = new T.Vector3()
  let tx = -10000,
    tz = -10000
  let treeX = -1e4,
    treeZ = -1e4
  function refresh() {
    if ((player.x - treeX) ** 2 + (player.z - treeZ) ** 2 > 4.65 ** 2) {
      treeX = player.x
      treeZ = player.z
      woods.canopy(treeX, treeZ)
    }
    if (Math.hypot(player.x - tx, player.z - tz) > 9) {
      tx = player.x
      tz = player.z
      mountains.update(tx, tz)
      woods.update(tx, tz)
    }
  }
  // Ease from the portrait lens to the following camera without rendering
  // another scene. Use offsets from the fox so movement works at once.
  const eyeOffset = new T.Vector3(),
    lookOffset = new T.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let transition = 1,
    titleFov = 48
  let lastShadow = -1
  r.shadowMap.autoUpdate = false
  let elapsed = 0,
    previous = 0
  const state = {
    title: true,
    yaw: 0,
    pitch: 0.21,
    zoom: 4.4,
    speed: 0,
    air: 0,
    rest: false,
    lens: 1,
    shift: 0,
    rise: 0,
  }
  let onFrame = (_dt: number) => {}
  let snap: ((frame: HTMLCanvasElement) => void) | undefined
  let highResolution = false,
    restoreSize = false
  // A shutter press can briefly render at a higher resolution. The long
  // edge and pixel budget are bounded independently. Restore normal
  // resolution on the next draw to avoid presenting an empty WebGL frame.
  function prepareFrame() {
    if (restoreSize) {
      restoreSize = false
      resize()
    }
    if (!snap || !highResolution) return
    const limit = saving() ? R.photo.lowPixels : compact ? R.photo.mobilePixels : R.photo.desktopPixels
    const ratio = Math.min(
      Math.sqrt(limit / innerWidth / innerHeight),
      R.photo.longEdge / Math.max(innerWidth, innerHeight),
      3.5,
    )
    if (ratio > r.getPixelRatio() * 1.025) {
      r.setPixelRatio(ratio)
      restoreSize = true
      r.shadowMap.needsUpdate = true
    }
  }
  function tick(now: number) {
    if (document.hidden) return
    const covered = !!document.getElementById('dialog')
    const interval = covered ? 1000 / 12 : saving() ? 1000 / 30 : 0
    if (!snap && now - previous < interval - 1) return
    const raw = (now - previous) * 0.001
    const dt = clamp(raw, 0, 0.1)
    previous = now
    if (!covered && !snap && !restoreSize) adjust(raw)
    prepareFrame()
    r.info.reset()
    elapsed += dt
    onFrame(dt)
    refresh()
    sky.follow(player, elapsed)
    airborne.update(player.y)
    maps.time.value = elapsed
    // The broad crossfade is useful in motion. Resolve the last pixels of
    // intermediate tree silhouettes once the player stops to look around.
    const band = state.title ? 0.19 : state.speed > 0.12 ? 8.6 : 0.64
    maps.standWidth.value += (band - maps.standWidth.value) * (1 - Math.exp(-dt * 3.95))
    maps.sunAngle.value = Math.asin(sky.vector.y)
    maps.wetness.value = sky.uniforms.storm.value
    flock(elapsed, player.x, player.y, player.z)
    const { x, y, z } = player
    maps.eyeTarget.value.set(x, y + 0.65, z)

    if (state.title) {
      pet.fox.rotation.y = 0.62
      const portrait = camera.aspect < 0.94
      camera.fov = portrait ? 56 : 48
      const lift = clamp((800 - innerHeight) / 240)
      // Keep the raised brush inside the opening frame on tablets and
      // narrow phones. Wide desktop views leave room for the crest at left.
      const tight = portrait
        ? clamp((0.491 - camera.aspect) / 0.13)
        : clamp((1.62 - camera.aspect) / 0.68)
      const distance = portrait ? 5.73 + 0.56 * lift + 1.21 * tight : 4.83 + 0.94 * tight
      const inset = portrait ? 1.15 + 0.198 * tight : -2.02 + 2.09 * tight
      camera.position.set(x - 0.77, y + 1.19, z + distance)
      aim.set(x + inset, y + (portrait ? 1.38 - 1.22 * lift : 2.04), z - 8)
      transition = reduced.matches ? 1 : 0
      titleFov = camera.fov
      eyeOffset.copy(camera.position).sub(player)
      lookOffset.copy(aim).sub(player)
    } else {
      const normalFov = camera.aspect < 0.94 ? 67 : 59
      camera.fov =
        state.lens === 1
          ? normalFov
          : T.MathUtils.radToDeg(
              2 * Math.atan(Math.tan(T.MathUtils.degToRad(normalFov) * 0.5) / state.lens),
            )
      const length = boomLength(state.zoom, state.pitch, state.yaw + pet.fox.rotation.y)
      const d = length * Math.cos(state.pitch)
      aim.set(x, y + 0.91, z)
      const cx = x - Math.sin(state.yaw) * d,
        cz = z + Math.cos(state.yaw) * d
      camera.position.set(
        cx,
        Math.max(0.58, ground(cx, cz) + 0.54, y + 0.91 + length * Math.sin(state.pitch)),
        cz,
      )
      clear(camera.position, aim, dt)
      frameSummit(camera.position, aim, state.pitch, camera.fov)
      if (state.rise || state.shift) {
        aim.y += state.rise
        const side = state.shift * length
        aim.x += Math.cos(state.yaw) * side
        aim.z += Math.sin(state.yaw) * side
      }
      if (transition < 1) {
        transition = Math.min(1, transition + dt / 0.79)
        const f = 1 - T.MathUtils.smootherstep(transition, 0, 1)
        camera.fov += (titleFov - camera.fov) * f
        camera.position.sub(player).lerp(eyeOffset, f).add(player)
        aim.sub(player).lerp(lookOffset, f).add(player)
      }
    }
    pet.place(x, z, state.air)
    pet.animate(elapsed, state.speed, state.air, state.rest, maps.wind.value, maps.wetness.value)
    prints(pet.fox.position, pet.fox.rotation.y, pet.planted, state.speed, state.air, state.rest)
    if (state.title) {
      pet.head.rotation.y = 1.659 + 0.165 * Math.sin(elapsed * 0.74)
      pet.head.rotation.x += 0.081
      pet.tail.rotation.y = 0.305 + 0.15 * Math.sin(elapsed * 1.56)
    }
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    grass.update(x, z, camera, state.title)
    woods.visible(camera)
    mountains.visible(camera)
    for (const update of detail) update(camera.position)
    const lightMode = saving() || scale < 0.85
    lake(r, camera, elapsed, lightMode, player, state.speed)
    if (
      elapsed - lastShadow >
      (state.speed > 0 ? (lightMode ? 0.042 : 0.022) : lightMode ? 0.14 : 0.084)
    ) {
      r.shadowMap.needsUpdate = true
      lastShadow = elapsed
    }
    finish.render(scene)
    if (snap) {
      // Read synchronously after the final pass without keeping the
      // drawing buffer alive during ordinary play.
      const frame = document.createElement('canvas')
      frame.width = r.domElement.width
      frame.height = r.domElement.height
      frame.getContext('2d')!.drawImage(r.domElement, 0, 0)
      snap(frame)
      snap = undefined
    }
  }
  refresh()
  r.setAnimationLoop(tick)
  return {
    structures,
    barriers,
    detail,
    renderer: r,
    capture: (detailed = false) =>
      new Promise<HTMLCanvasElement>((resolve) => {
        snap = resolve
        highResolution = detailed
      }),
    biome,
    pet,
    airborne,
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
      auto = false
      scale = value
      resize()
    },
  }
}
export type World = Awaited<ReturnType<typeof landscape>>
