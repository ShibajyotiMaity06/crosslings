import { strideLength } from './config'

// Center the support foot in its planted interval at the exact handoff.
export const bridgeStride = (distance: number, size: number) => distance / size + strideLength / 4

// Each phone knows only its local bridge vector. Measure gait phase relative
// to the seam, in signed world distance. Both halves have phase zero there.
export function projectStep(
  origin: { x: number; y: number },
  seam: { x: number; y: number },
  fraction: number,
  outgoing: boolean,
) {
  const dx = seam.x - origin.x,
    dy = seam.y - origin.y
  const length = Math.max(1, Math.hypot(dx, dy))
  const sign = outgoing ? 1 : -1
  const local = (outgoing ? fraction : 1 - fraction) * 2
  const distance = (local - 1) * length * sign
  const blend = Math.min(1, Math.max(0, local * 1.6 - 0.25))
  return {
    x: origin.x + local * dx,
    y: origin.y + local * dy,
    dx: (sign * dx) / length,
    dy: (sign * dy) / length,
    step: distance,
    blend: blend * blend * (3 - 2 * blend),
    visible: (local - 1) * length < 205,
  }
}
