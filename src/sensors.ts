import { bridge as B } from '../shared/config'
export function wakeDuringVisit() {
  let lock: WakeLockSentinel | undefined
  const wake = async () => {
    if (document.hidden || (lock && !lock.released)) return
    try {
      lock = await navigator.wakeLock?.request('screen')
    } catch {
      /* Optional. */
    }
  }
  void wake()
  document.addEventListener('visibilitychange', wake)
  return () => {
    document.removeEventListener('visibilitychange', wake)
    void lock?.release()
  }
}
export async function watchMotion(onChange: (raised: boolean) => void) {
  const sensor = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
    requestPermission?: () => Promise<string>
  }
  if (!sensor || !window.isSecureContext) throw Error('Motion unavailable')
  if (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted')
    throw Error('Motion refused')
  let lifted = false,
    stillFrom = 0,
    hits = 0
  const motion = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity,
      a = e.acceleration
    if (!g || g.z == null) return
    const flat = Math.abs(g.z) / Math.max(1, Math.hypot(g.x || 0, g.y || 0, g.z)) > B.gravityAngle
    const speed = Math.hypot(a?.x || 0, a?.y || 0, a?.z || 0)
    if (!flat || speed > B.motionThreshold) {
      stillFrom = 0
      if (++hits >= 2 && !lifted) {
        lifted = true
        onChange(true)
      }
    } else {
      hits = 0
      stillFrom ||= performance.now()
      if (lifted && performance.now() - stillFrom > B.stillMs) {
        lifted = false
        onChange(false)
      }
    }
  }
  window.addEventListener('devicemotion', motion)
  return () => window.removeEventListener('devicemotion', motion)
}
