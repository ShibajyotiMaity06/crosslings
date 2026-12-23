import type { Edge } from '../shared/bridge'
import { festival as F } from '../shared/config'
import type { Hollow } from '../shared/hollow'
import { adjoining, Arena, picture } from './arena'
import type { Island } from './isle'
import { note } from './audio'

type Point = { x: number; y: number }
function span(edge: Edge, w: number, h: number): Point {
  if (edge === 'left' || edge === 'right') return { x: edge === 'left' ? 0 : w, y: h * 0.5 }
  return { x: w * 0.5, y: edge === 'top' ? 0 : h }
}
function across(a: Point, b: Point, u: number) {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
}
export function battle(game: Island, solo: boolean) {
  const party = game.visits.room?.party
  const current = () => (solo ? game.save.hollow : game.visits.room?.party?.hollow)
  const first = current()
  if (!first) return
  const match = first.id
  const stage = new Arena(game, match, first.practice ? 'Echo of the Hollow' : 'The Hollow', solo)
  const id = stage.id,
    count = solo ? 1 : party!.seats.length
  const { seat, previous, next } = solo
    ? { seat: 0, previous: undefined, next: undefined }
    : adjoining(game.visits.room!, party!, id)
  const mask = picture('hollow'),
    plate = picture('scale')
  const c = stage.ctx
  const focus = document.createElement('button')
  focus.id = 'weakSpot'
  focus.setAttribute('aria-label', 'Strike the moonstone')
  focus.innerHTML = '<img src="/art/moonstone.webp" alt="">'
  stage.controls.appendChild(focus)
  let previousHit = -1,
    previousOpen = -1,
    waiting = 0,
    blocked = '',
    result = false
  const act = async () => {
    const s = current()
    if (!s || s.id !== match || focus.disabled || result || stage.time < waiting) return
    waiting = stage.time + 550
    focus.disabled = true
    note(285, 760)
    const a = { type: 'strike' as const, match, pulse: s.count }
    if (solo) {
      if (!(await game.do(a))) blocked = 'Try again while the light is gold'
    } else game.visits.send(a)
  }
  focus.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    void act()
  })
  focus.onclick = () => void act()
  const draw = (s: Hollow, time: number) => {
    const w = stage.width,
      h = stage.height,
      short = Math.min(w, h)
    const clock = stage.reduced ? 0 : time * 0.001
    const center = { x: w * 0.5, y: h * 0.5 }
    const input = previous
      ? span(previous, w, h)
      : next
        ? across(center, span(next, w, h), -0.27)
        : center
    const output = next
      ? span(next, w, h)
      : previous
        ? across(center, span(previous, w, h), -0.59)
        : center
    const tip = next ? 0 : 1,
      head = previous ? 0 : 1
    const wave = (u: number) => {
      if (solo) {
        const a = 0.73 + u * 4.63
        return { x: center.x + short * 0.297 * Math.cos(a), y: center.y + short * 0.251 * Math.sin(a) }
      }
      const bend = previous && next && (input.x === center.x) !== (output.x === center.x)
      const pt = bend
        ? across(across(input, center, u), across(center, output, u), u)
        : across(input, output, u)
      const edgeWeight = Math.sin(u * Math.PI) ** 2
      const offset =
        short *
        (0.076 * Math.sin(clock * 1.23 + seat + u * 3.31) + 0.03 * Math.sin(clock * 1.75 + u * 8.71)) *
        edgeWeight
      if ((previous ?? next) === 'top' || (previous ?? next) === 'bottom') pt.x += offset
      else pt.y += offset
      return pt
    }
    const halo = (x: number, y: number, size: number, high: string, low: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, size)
      g.addColorStop(0, high)
      g.addColorStop(1, low)
      c.fillStyle = g
      c.fillRect(x - size, y - size, size * 2, size * 2)
    }
    halo(w * 0.5, h * 0.48, short * 0.87, '#2ccaca52', '#0a283100')
    for (let i = 1; i <= 69; i++) {
      const x = (((i * 714.13) % 37) / 37) * w
      const y = (((i * 913.41) % 127) / 127) * h
      c.fillStyle = i % 5 === 0 ? '#fbe8a2' : '#72dacf'
      c.globalAlpha = 0.47 + 0.36 * Math.sin(i + clock)
      const r = 0.5 + (i % 4) * 0.38
      c.beginPath()
      c.arc(x, y + Math.sin(3 * i + clock) * 9, r, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
    // Draw polished vertebrae from tail to neck over a darker core.
    const length = solo
      ? short * 1.36
      : Math.hypot(center.x - input.x, center.y - input.y) +
        Math.hypot(center.x - output.x, center.y - output.y)
    const size = Math.min(short * (solo ? 0.369 : 0.596), 345)
    const n = Math.ceil(length / (size * 0.129))
    c.lineCap = 'round'
    c.strokeStyle = '#051121'
    for (let j = 1; j <= n; j++) {
      const a = wave((j - 1) / n),
        p = wave(j / n)
      c.lineWidth = size * 0.226 * (1 - tip * (j / n) ** 3 * 0.985)
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(p.x, p.y)
      c.stroke()
    }
    if (plate.naturalWidth)
      for (let j = n; j >= 0; j--) {
        const f = j / n,
          p = wave(f),
          u = wave(Math.max(0, f - 0.01)),
          v = wave(Math.min(1, f + 0.01))
        const width = size * (0.88 + 0.12 * Math.sin(f * 3.14)) * (1 - 0.84 * tip * f ** 4)
        c.save()
        c.translate(p.x, p.y)
        c.rotate(Math.atan2(v.y - u.y, v.x - u.x) + Math.PI / 2)
        c.drawImage(plate, -width * 0.5, -width * 0.31, width, width * 0.63)
        c.restore()
      }
    if (head && mask.naturalWidth) {
      const start = solo ? center : wave(0.046)
      const wide = solo ? Math.min(short * 0.65, 480) : Math.min(short * 0.69, 442)
      c.save()
      c.translate(start.x, start.y + Math.sin(clock * 1.23) * 6)
      c.rotate(Math.sin(clock * 0.71) * 0.04)
      c.drawImage(mask, -wide * 0.5, -wide * 0.47, wide, wide * 0.967)
      c.restore()
    }
    const window = s.count + seat
    const pos = solo
      ? wave([0.27, 0.91, 0.48][s.count % F.pulses])
      : wave(
          (head ? [0.12, 0.55, 0.32] : tip ? [0.72, 0.4, 0.57] : [0.5, 0.72, 0.32])[window % F.pulses],
        )
    const target = { x: Math.max(47, Math.min(w - 47, pos.x)), y: Math.max(85, Math.min(h - 76, pos.y)) }
    const open = time >= s.opens && time < s.until && !s.hits.includes(id) && s.phase === 'playing'
    const hit = s.hits.includes(id)
    if (open && previousOpen !== s.count) {
      previousOpen = s.count
      note(660, 880)
      blocked = ''
    }
    if (previousHit !== s.count) {
      if (previousHit >= 0) note(523, 980, 0.04, 0.39)
      previousHit = s.count
      waiting = 0
    }
    focus.disabled = !open || time < waiting
    focus.dataset.glow = hit ? 'hit' : open ? 'open' : 'fading'
    focus.style.left = target.x + 'px'
    focus.style.top = target.y + 'px'
    const sizeRing = Math.min(68, short * 0.135)
    if (open) halo(target.x, target.y, 132, '#ffe69cbd', '#ffa43100')
    const duration =
      time < s.opens
        ? s.count === 0
          ? F.introMs
          : F.nextPulseMs
        : solo || s.hits.length
          ? F.weakSpotMs
          : F.openMs
    const fraction = Math.min(1, Math.max(0, ((time < s.opens ? s.opens : s.until) - time) / duration))
    c.lineCap = 'round'
    c.beginPath()
    c.arc(target.x, target.y, sizeRing, -Math.PI * 0.5, -Math.PI * 0.5 + fraction * Math.PI * 2)
    c.strokeStyle = open ? '#ffec92' : '#adfaff'
    c.lineWidth = 3.5
    c.stroke()
    const text =
      blocked ||
      (hit ? 'Waiting for the other lights' : time < s.opens ? 'Get ready…' : 'Tap the glowing stone')
    stage.caption(
      text,
      (first.practice ? 'Practice' : 'Weekend') +
        '  ·  ' +
        Math.min(s.count + 1, F.pulses) +
        ' / ' +
        F.pulses +
        (solo ? '' : '  ·  ' + s.hits.length + ' of ' + count + ' hit'),
      fraction,
    )
  }
  stage.animate((time) => {
    const s = current()
    if (!s || s.id !== match || (!solo && stage.party?.phase === 'cancelled')) {
      stage.finish('The islands parted', 'Your companions and supplies are safe.')
      return
    }
    draw(s, time)
    if (s.phase === 'won') {
      result = true
      stage.finish(
        s.practice ? 'In harmony' : 'The Hollow rests',
        s.practice
          ? 'Practice complete. Return on Saturday or Sunday UTC to earn a relic.'
          : 'A moonstone shines on your island.',
        true,
        s.practice ? 'hollow' : 'moonstone',
      )
    } else if (s.phase === 'lost' || (time >= s.until + 900 && !game.busy)) {
      result = true
      stage.finish('The light faded', 'Your supplies are safe. Try for three lights in a row.')
    }
  })
  return stage
}
