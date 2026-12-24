import { W } from '../../shared/config'
import { grid, displacement, type Fix } from '../../shared/step'
import { $ } from './ui'
export function navigation(note: (s: string) => void, onZone: (id: string, first: boolean) => void) {
  let watch: number | undefined,
    last: Fix | undefined,
    vector = { x: 0, z: -1 },
    pace = 0,
    lastStep = 0,
    travel = 0,
    stepSpeed = 0,
    measuring = false
  let stick = { x: 0, z: 0 },
    zone = '',
    motion = false
  const keys = new Set<string>()
  const onKey = (e: KeyboardEvent) => {
    if (!(e.target instanceof HTMLInputElement)) keys.add(e.code)
  }
  addEventListener('keydown', onKey)
  addEventListener('keyup', (e) => keys.delete(e.code))
  const clear = () => {
    keys.clear()
    stick = { x: 0, z: 0 }
    const knob = $('stick')?.firstElementChild as HTMLElement
    if (knob) knob.style.transform = ''
  }
  addEventListener('blur', clear)
  function attach() {
    const pad = $('stick')
    function drag(e: PointerEvent) {
      const r = pad.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5,
        z = (e.clientY - r.top) / r.height - 0.5
      const m = Math.max(0.35, Math.hypot(x, z))
      stick = { x: x / m, z: z / m }
      ;(pad.firstElementChild as HTMLElement).style.transform =
        'translate(' + stick.x * 33 + 'px,' + stick.z * 33 + 'px)'
    }
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId)
      drag(e)
    }
    pad.onpointermove = (e) => {
      if (pad.hasPointerCapture(e.pointerId)) drag(e)
    }
    pad.onlostpointercapture = clear
    pad.onpointercancel = clear
  }
  function steps(e: DeviceMotionEvent) {
    const a = e.accelerationIncludingGravity
    if (!a) return
    const m = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0),
      now = Date.now()
    if (m < 10.2) measuring = false
    if (!measuring && m > 11.7 && now - lastStep > 260) {
      const elapsed = now - lastStep
      lastStep = now
      measuring = true
      stepSpeed = elapsed < 1500 ? Math.min(W.sprint, (3600 * W.stride) / elapsed) : 0
    }
  }
  function stop() {
    if (watch !== undefined) navigator.geolocation.clearWatch(watch)
    removeEventListener('devicemotion', steps)
    last = watch = undefined
    zone = ''
    pace = travel = lastStep = stepSpeed = 0
    motion = false
  }
  function start() {
    if (!navigator.geolocation || !isSecureContext) {
      note('GPS needs HTTPS or localhost. Indoor controls are ready.')
      return
    }
    stop()
    watch = navigator.geolocation.watchPosition(
      ({ coords: c, timestamp: time }) => {
        if (watch === undefined) return
        if (c.accuracy > W.maxAccuracy) {
          note('Waiting for a clearer signal. Indoor controls are available.')
          return
        }
        const fix: Fix = {
          latitude: c.latitude,
          longitude: c.longitude,
          accuracy: c.accuracy,
          speed: c.speed,
          time,
        }
        const cell = grid(fix).cell.toUpperCase()
        if (cell !== zone) {
          const first = !zone
          zone = cell
          onZone(cell, first)
        }
        if (last) {
          const change = displacement(last, fix)
          if (change?.speed) {
            const meters =
              ((fix.time - last.time) * Math.hypot(change.x, change.z) * change.speed) / 3600
            vector = change
            pace = change.speed
            travel = Math.min(travel + meters, Math.max(meters, (pace * W.stale) / 3600))
          } else {
            pace = 0
            travel = 0
          }
          if (change && change.speed === 0 && c.speed === null && time - last.time < 3500) return
        }
        last = fix
      },
      (err) => {
        if (err.code === 1) {
          stop()
          onZone('', false)
        }
        note('GPS unavailable. Use the joystick or WASD.')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 16000 },
    )
  }
  async function pedometer() {
    if (!window.DeviceMotionEvent || watch === undefined)
      return note('Turn on GPS on a phone with motion sensors first.')
    try {
      const device = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>
      }
      if (device.requestPermission && (await device.requestPermission()) !== 'granted')
        return note('Motion denied. GPS and indoor controls still work.')
      addEventListener('devicemotion', steps)
      motion = true
      note('Step assistance on')
    } catch {
      note('Motion unavailable. Indoor controls still work.')
    }
  }
  function input(yaw: number, sprint: boolean, now: number, dt: number) {
    const x =
      stick.x +
      Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const z =
      stick.z +
      Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp'))
    if (Math.hypot(x, z) > 0.12)
      return {
        seconds: dt,
        x: x * Math.cos(yaw) + z * Math.sin(yaw),
        z: -x * Math.sin(yaw) + z * Math.cos(yaw),
        speed: sprint || keys.has('ShiftLeft') ? W.sprint : W.stroll,
      }
    const active = travel > 0 && last && now - last.time < W.stale
    const assisted = motion && now - lastStep < 900 && stepSpeed > 0
    const speed = assisted
      ? active && pace
        ? 0.55 * pace + 0.45 * stepSpeed
        : stepSpeed
      : active
        ? pace
        : 0
    const seconds = assisted || !speed ? dt : Math.min(dt, (travel * 3.6) / speed)
    travel = Math.max(0, travel - (seconds * speed) / 3.6)
    return { ...vector, speed, seconds }
  }
  return {
    attach,
    stop,
    start,
    input,
    pedometer,
    clear,
    get zone() {
      return zone
    },
    get gps() {
      return watch !== undefined
    },
    get motion() {
      return motion
    },
  }
}
