import type { Point } from './scene'
import { scene, byId, tapLink } from './ui'
import { icon } from './icons'
import { clamp } from './paint'

type Sample = { x: number; y: number }
const distance = (a: Sample, b: Sample) => Math.hypot(a.x - b.x, a.y - b.y)
const middle = (a: Sample, b: Sample) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const position = (e: PointerEvent | WheelEvent) => ({ x: e.clientX, y: e.clientY })

// A camera affects only the local view. During a bridge it stays at the original
// framing so changing zoom cannot move the physical seam out of alignment.
export class Camera {
  private zoom = 1
  private target = { x: 0, y: 0 }
  private pressed = new Map<number, Sample>()
  private moved = false
  private start = { x: 0, y: 0 }
  private disabled = false
  constructor(
    tap: (p: Point) => void,
    private focus: () => Point,
  ) {
    const surface = scene.app.canvas
    surface.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      if (!this.pressed.size) {
        this.start = position(e)
        this.moved = false
      } else this.moved = true
      this.pressed.set(e.pointerId, position(e))
      surface.setPointerCapture(e.pointerId)
    })
    surface.addEventListener('pointermove', (e) => {
      const before = this.pressed.get(e.pointerId)
      if (!before) return
      const next = position(e)
      const other = [...this.pressed].find(([id]) => id !== e.pointerId)?.[1]
      if (distance(this.start, next) > 7) this.moved = true
      if (!this.moved) return
      this.pressed.set(e.pointerId, next)
      if (this.disabled) return
      if (other) {
        const factor = distance(next, other) / Math.max(6, distance(before, other))
        this.adjust(middle(before, other), middle(next, other), this.zoom * factor)
      } else if (this.zoom > 1) this.adjust(before, next, this.zoom)
    })
    surface.addEventListener('pointerup', (e) => {
      const held = this.pressed.delete(e.pointerId)
      if (held && !this.moved && distance(this.start, position(e)) < 12) tap(scene.coords(e))
      if (!this.pressed.size && this.zoom < 1.06) this.reset()
    })
    surface.addEventListener('lostpointercapture', (e) => this.pressed.delete(e.pointerId))
    surface.addEventListener('pointercancel', (e) => this.pressed.delete(e.pointerId))
    surface.addEventListener(
      'wheel',
      (e) => {
        if (this.disabled || e.ctrlKey || e.metaKey) return
        e.preventDefault()
        const focus = position(e)
        this.adjust(focus, focus, this.zoom * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0026))
      },
      { passive: false },
    )
    window.addEventListener('resize', () => this.reset())
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !byId('dialog')) this.reset()
    })
  }
  private adjust(oldPoint: Sample, next: Sample, nextZoom: number) {
    const z = clamp(nextZoom, 1, 2.65)
    const cx = scene.cx - scene.offset.x,
      cy = scene.cy - scene.offset.y
    const ratio = z / this.zoom
    this.target.x = next.x - cx - (oldPoint.x - cx - this.target.x) * ratio
    this.target.y = next.y - cy - (oldPoint.y - cy - this.target.y) * ratio
    this.zoom = z
    this.bound()
    this.label()
  }
  private bound() {
    const span = ((this.zoom - 1) * scene.scale) / scene.zoom
    this.target.x = clamp(this.target.x, -span * 458, span * 458)
    this.target.y = clamp(this.target.y, -span * 352, span * 442)
  }
  private label() {
    const b = byId('focusView')
    if (!b) return
    b.hidden = this.disabled
    const closer = this.zoom > 1.01
    const label = closer ? 'Show whole island' : 'Look closer'
    if (b.title === label) return
    b.title = label
    b.setAttribute('aria-label', label)
    b.innerHTML = icon(closer ? 'Minimize' : 'ZoomIn', 23)
  }
  attach() {
    const side = byId('side')
    if (!byId('focusView')) {
      side.insertAdjacentHTML(
        'afterend',
        '<div class="side lens"><button id="focusView" class="round tile"></button></div>',
      )
      tapLink(byId('focusView'), () => {
        if (this.zoom > 1.01) return this.reset()
        const p = this.focus()
        this.zoom = 2
        this.target.x = -p.x * scene.scale * 1.7
        this.target.y = (-p.y + 78) * scene.scale * 1.7
        this.bound()
        this.label()
      })
    }
    this.label()
  }
  bridge(active: boolean) {
    this.disabled = active
    this.reset()
    if (active) {
      scene.zoom = 1
      scene.offset = { x: 0, y: 0 }
    }
  }
  reset() {
    this.zoom = 1
    this.target = { x: 0, y: 0 }
    this.label()
  }
  frame(dt: number) {
    const f = scene.reduced ? 1 : 1 - Math.exp(-dt * (this.pressed.size ? 38 : 15))
    const move = (v: number, end: number) => (Math.abs(end - v) < 0.001 ? end : v + (end - v) * f)
    scene.zoom = move(scene.zoom, this.zoom)
    scene.offset.x = move(scene.offset.x, this.target.x)
    scene.offset.y = move(scene.offset.y, this.target.y)
  }
}
