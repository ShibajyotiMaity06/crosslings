import * as T from 'three'
import { W } from '../../shared/config'
import { mascot } from '../../shared/coat'
import type { Explorer, Point, Print, Mode, Phase } from '../../shared/step'
import { environmentSound } from '../audio'
import { companion } from '../wild/animal'
import { daylight } from '../wild/air'
import { composer } from '../wild/finish'
import { surfaces } from '../wild/terrain'
import { smooth } from '../wild/land'
import { Land, landscape } from './landscape'
import { camp } from './camp'
import { habitat } from './habitat'
export type Walker = Print & { animal: number; name: string; phase: Phase; avatar: number }
export type View = {
  yaw: number
  pitch: number
  zoom: number
  preview: boolean
  mode: Mode
  peers: Walker[]
  ghost?: Point
  prints: Print[]
  emote?: string
  portrait?: boolean
  scenic?: boolean
}
export function darkness(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60
  return Math.max(1 - smooth(5, 7.5, h), smooth(17.25, 19.75, h))
}
export async function world(root: HTMLElement) {
  const renderer = new T.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  const canvas = renderer.domElement
  canvas.id = 'vista'
  root.prepend(canvas)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 1, 0.1, 2700)
  camera.layers.enable(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  let resolution = 1,
    elapsed = 0,
    frames = 0,
    lastShadow = -1
  const compact = matchMedia('(pointer:coarse)').matches || innerWidth < 660
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      resolution *
        Math.min(devicePixelRatio, Math.sqrt((compact ? 990000 : 1950000) / innerWidth / innerHeight)),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  addEventListener('resize', resize)
  resize()
  const t = await surfaces('Sky')
  t.palette = { ...t.palette, azimuth: 21, elevation: 24, turbidity: 2.9, mist: 0xb5d9ee, sun: 0xffd592 }
  const sky = daylight(scene, t, compact),
    finish = composer(renderer, sky, t, camera, compact)
  t.standWidth.value = 8
  const land = new Land(),
    place = await landscape(scene, t, land, compact),
    environment = habitat(scene, t, land, compact)
  const site = camp(scene, land, t)
  const center = new T.Vector3(),
    aim = new T.Vector3()
  const keyLight = new T.DirectionalLight(0xffefde, 1.8)
  keyLight.position.set(-3, 3, 4)
  scene.add(keyLight)
  const animals = new Map<string, ReturnType<typeof companion>>()
  function get(id: string, animal: number, rare = false) {
    const k = id + '-' + animal + '-' + rare
    if (!animals.has(k)) {
      const pet = companion(
        {
          ...mascot,
          coat: rare ? 8 : [4, 5, 0][animal],
          ears: animal ? 2 : 0,
          eyes: animal ? 0 : 2,
          tail: animal === 2 ? 2 : 0,
        },
        t,
        id !== 'player',
        animal,
        land.height,
      )
      pet.solar.value = sky.vector
      if (id === 'ghost') {
        const m = new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.52,
          color: 0x44caff,
          depthWrite: false,
        })
        pet.fox.traverse((o) => {
          if (o instanceof T.Mesh) o.material = m
        })
      }
      animals.set(k, pet)
      scene.add(pet.fox)
    }
    const pet = animals.get(k)!
    pet.fox.visible = true
    return pet
  }
  let replayX = 0,
    replayZ = 0,
    replayYaw = 0
  let lastBiome = -1,
    lastSeed = -1,
    angle = 0,
    oldDark = -1,
    oldPreview = false,
    oldMode = '',
    lastHour = -1
  function draw(p: Explorer, view: View, sec: number, dt: number) {
    land.seed = p.seed
    const x = p.x,
      z = p.z,
      b = land.biome(x, z),
      preview = view.preview
    const force = lastSeed !== p.seed,
      changed = b !== lastBiome
    const dark = preview
      ? [0.045, 1, 0.11, 0, 0, 0.06, 0, 0.36][b]
      : view.mode === 'duo'
        ? Math.max(0.34, darkness())
        : darkness()
    const hour = new Date().getHours()
    if (
      force ||
      changed ||
      oldDark !== dark ||
      preview !== oldPreview ||
      view.mode !== oldMode ||
      lastHour !== hour
    ) {
      lastHour = hour
      oldPreview = preview
      oldMode = view.mode
      t.palette.azimuth = preview ? 10 : 30 * Math.sin((new Date().getHours() / 24) * Math.PI * 2)
      t.palette.elevation = preview
        ? [21, 26, 15, 38, 18, 26, 18, 12][b]
        : Math.max(14, 46 * Math.cos(((new Date().getHours() - 12) * Math.PI) / 13))
      t.palette.sun = b === 7 || view.mode === 'duo' ? 0xffae73 : b === 3 ? 0xfff6dd : 0xffdbac
      sky.light(dark, b === 4 ? 0.49 : 0.035)
      oldDark = dark
      finish.uniforms.humidity.value = b === 4 ? 4.6 : 1.38
      finish.uniforms.haze.value = b === 4 ? 5 : 2.05
      finish.uniforms.mistvale.value.set(1e6, 1e6)
      keyLight.intensity = preview ? 1.16 - dark * 0.81 : 0.88 - dark * 0.37
      keyLight.color.setHex(dark > 0.7 ? 0xaacfff : 0xffefdc)
      lastBiome = b
      lastSeed = p.seed
      environmentSound(
        ['Sky', 'Snow', 'Desert', 'Ocean', 'Jungle', 'Range', 'Range', 'Sky'][b],
        'Clear',
        dark > 0.54,
      )
    }
    const ground = Math.max(0, land.height(x, z))
    center.set(x, ground, z)
    t.eyeTarget.value.copy(center)
    t.eyeTarget.value.y += 0.7
    t.time.value = sec
    t.sunAngle.value = Math.asin(sky.vector.y)
    sky.follow(center, sec)
    place.centers(x, z, force)
    environment(x, z, b, sec, force)
    for (const a of animals.values()) a.fox.visible = false
    const pet = get('player', p.animal, p.visited.length >= W.coat)
    t.paws.value = pet.contacts
    const moving = p.phase === 'walking' || p.phase === 'running'
    const speed = p.phase === 'running' ? 10 : moving ? 3 : 0,
      rest = p.phase === 'sleeping'
    const air = moving && p.animal === 2 ? 0.12 * Math.max(0, Math.sin(sec * 13)) : 0
    angle = preview
      ? 2.51
      : angle + Math.atan2(Math.sin(p.yaw - angle), Math.cos(p.yaw - angle)) * (1 - Math.exp(-dt * 12))
    pet.fox.rotation.y = angle
    pet.place(x, z, air)
    pet.animate(sec, speed, air, rest, 1, 0, p.hp <= W.tired)
    site(p, view, sec, ground, angle)
    if (view.emote === 'Cuddle' && !rest) {
      pet.head.rotation.z = 0.29
      pet.head.rotation.y = -0.28
    }
    if (p.phase === 'packing') {
      pet.body.position.y += 0.068 * Math.sin(sec * 6)
      pet.head.rotation.x -= 0.12 + 0.19 * Math.sin(sec * 3.45)
      pet.head.rotation.y = 0.77 * Math.sin(sec * 1.5)
    }
    if (preview) {
      pet.head.rotation.y = 0.61 + 0.074 * Math.sin(sec * 1.26)
      pet.head.rotation.x = 0.08
    }
    if (p.hp <= W.tired && !rest) pet.head.rotation.x -= 0.24 + 0.13 * Math.sin(sec * 2)
    void pet.wear(view.mode === 'duo' ? 'rose' : p.visited.length >= W.scarf ? 'lunar' : undefined)
    const active = view.peers.slice()
    if (view.ghost) active.push({ ...p, ...view.ghost, name: '@replay', phase: 'running' })
    active.forEach((q, i) => {
      const a = get(q.name === '@replay' ? 'ghost' : 'visitor' + i, q.animal)
      if (q.name === '@replay') {
        if (Math.hypot(q.x - replayX, q.z - replayZ) > 0.015)
          replayYaw = Math.atan2(replayX - q.x, replayZ - q.z)
        replayX = q.x
        replayZ = q.z
        q.yaw = replayYaw
      }
      a.fox.rotation.y = q.yaw
      a.place(q.x, q.z, 0)
      a.animate(
        sec,
        q.phase === 'walking' ? 3 : q.phase === 'running' ? 9 : 0,
        0,
        q.phase === 'sleeping',
      )
      if (view.emote === 'Cuddle') {
        a.head.rotation.z = -0.31
        a.head.rotation.y = 0.28
      }
      if (q.name !== '@replay') void a.wear(view.mode === 'duo' ? 'rose' : undefined)
    })
    const narrow = innerWidth <= 720 && innerHeight > innerWidth
    const pitch = view.scenic ? (b === 1 ? -0.22 : -0.016) : preview ? 0.078 : view.pitch
    const yaw = view.yaw
    let d = preview
      ? narrow
        ? 4.65
        : 3.72
      : view.zoom * (narrow ? (rest ? 1.24 : view.peers.length ? 1.17 : 1) : 1)
    camera.fov = preview ? (narrow ? 51 : 43) : 58
    let h = preview ? 0.86 : 1.18
    if (view.scenic) {
      d = 7
      h = 2.12
      pet.fox.visible = false
    }
    if (view.portrait) {
      d = 2.54
      h = p.animal === 1 ? 0.78 : p.animal === 2 ? 0.96 : 1.16
      camera.fov = 25
    }
    aim.set(x - (view.portrait ? 0.46 : 0), ground + h, z)
    camera.position.set(
      x + Math.sin(yaw) * d * Math.cos(pitch),
      ground + h + Math.sin(pitch) * d,
      z + Math.cos(yaw) * d * Math.cos(pitch),
    )
    camera.position.y = Math.max(
      camera.position.y,
      land.height(camera.position.x, camera.position.z) + 0.45,
    )
    camera.lookAt(aim)
    camera.clearViewOffset()
    if (preview && !view.scenic && !view.portrait)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        narrow ? 0 : -innerWidth * 0.194,
        narrow ? innerHeight * 0.228 : 0,
        innerWidth,
        innerHeight,
      )
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    place.visible(camera, dark)
    if (sec < lastShadow || sec - lastShadow > 1 / 22 || force || changed) {
      lastShadow = sec
      renderer.shadowMap.needsUpdate = true
    }
    finish.render(scene)
    if (dt > 0 && dt < 0.29 && sec > 4 && !view.portrait && !view.scenic) {
      frames++
      elapsed += dt
      if (elapsed > 3.6) {
        const fps = frames / elapsed
        const target =
          fps < 25
            ? Math.max(0.69, resolution - 0.12)
            : fps > 53
              ? Math.min(1, resolution + 0.06)
              : resolution
        if (target !== resolution) {
          resolution = target
          resize()
        }
        elapsed = frames = 0
      }
    }
    return b
  }
  function project(q: Point) {
    const a = new T.Vector3(q.x, land.height(q.x, q.z) + 2, q.z).project(camera)
    return a.z > 1 || a.z < 0
      ? null
      : { x: (a.x * 0.5 + 0.5) * innerWidth, z: (0.5 - a.y * 0.5) * innerHeight }
  }
  return { canvas, draw, land, project }
}
