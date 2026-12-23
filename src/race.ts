import { type Edge } from '../shared/bridge'
import { festival, strideLength } from '../shared/config'
import { seedRandom } from '../shared/genes'
import type { Party } from '../shared/games'
import { progress, podium, rhythm } from '../shared/race'
import { adjoining, Arena } from './arena'
import { portrait } from './creature'
import type { Island } from './isle'
import { type Ctx, canvas, gradient, line, oval, clamp, TAU, glow } from './paint'
import { note } from './audio'
import { icon } from './icons'
const F = festival.race
const silks = ['#ffdb71', '#63eddb', '#fb8b76', '#abc5ff', '#efb5fd']
const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const
function course(w: number, h: number, first: Edge, last: Edge, number: number) {
  const span = Math.min(w, h) * Math.min(0.72, 0.34 + number * 0.124)
  const x = (side: Edge) => (side === 'right' ? w : side === 'left' ? 0 : w * 0.5)
  const y = (side: Edge) => (side === 'bottom' ? h : side === 'top' ? 0 : h * 0.5)
  const ax = x(first),
    ay = y(first),
    bx = x(last),
    by = y(last)
  const straight = first === opposite[last]
  function mark(f: number, d = 0) {
    const a = 1 - f
    const dx = straight ? bx - ax : a * (w * 0.5 - ax) + f * (bx - w * 0.5)
    const dy = straight ? by - ay : a * (h * 0.5 - ay) + f * (by - h * 0.5)
    const l = Math.hypot(dx, dy)
    const cx = straight ? ax + dx * f : a * a * ax + a * f * w + f * f * bx
    const cy = straight ? ay + dy * f : a * a * ay + a * f * h + f * f * by
    return { x: cx - (dy / l) * d * span, y: cy + (dx / l) * d * span, angle: Math.atan2(dy, dx) }
  }
  return { mark, span, w, h }
}
function pitch(
  c: Ctx,
  g: ReturnType<typeof course>,
  turf: HTMLImageElement,
  soil: HTMLImageElement,
  seats: number,
  me: number,
) {
  const { w, h, mark, span } = g
  c.fillStyle = '#437046'
  c.fillRect(0, 0, w, h)
  if (turf.naturalWidth) c.drawImage(turf, 0, 0, w, h)
  c.fillStyle = '#1d544578'
  c.fillRect(0, 0, w, h)
  const path = (d: number, back = false) => {
    for (let j = 0; j <= 55; j++) {
      const p = mark((back ? 1 - j / 55 : j / 55) * 1.06 - 0.03, d)
      c.lineTo(p.x, p.y)
    }
  }
  c.save()
  c.beginPath()
  path(-0.5)
  path(0.5, true)
  c.closePath()
  c.shadowColor = '#0f1c22'
  c.shadowBlur = 17
  c.fillStyle = '#bf844d'
  c.fill()
  c.clip()
  c.shadowBlur = 0
  c.globalAlpha = 0.71
  if (soil.naturalWidth) c.drawImage(soil, 0, 0, w, h)
  c.restore()
  for (let i = 0; i <= seats; i++) {
    const d = i / seats - 0.5
    c.beginPath()
    path(d)
    c.lineWidth = i === 0 || i === seats ? 4 : 1.7
    c.strokeStyle = '#fff3ceba'
    c.stroke()
    if (i === me) {
      path(d + 1 / seats, true)
      c.fillStyle = silks[i] + '43'
      c.fill()
    }
  }
  if (me === 0 || me === seats - 1) {
    const end = me > 0,
      p = mark(end ? 1 - F.margin : F.margin)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.angle)
    const tile = span / 26
    for (let i = 0; i < 26; i++)
      for (let k = -1; k < 1; k++) {
        c.fillStyle = (i + k) % 2 === 0 || !end ? '#fff4d6' : '#192430'
        c.fillRect(tile * k, i * tile - span * 0.5, tile + 0.4, tile + 0.4)
      }
    c.restore()
  }
  const rng = seedRandom(982 + me)
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? 1 : -1
    for (let i = 0; i < 102; i++) {
      const p = mark(rng(), side * (0.54 + rng() * 0.48))
      const radius = rng() * 8 + 1
      for (let l = 0; l < 5; l++) {
        const a = (TAU * l) / 5
        oval(
          c,
          p.x + radius * 0.6 * Math.cos(a),
          p.y + radius * 0.6 * Math.sin(a),
          radius * 0.63,
          radius * 0.38,
          i % 7 === 0 ? '#ffd67ea1' : l % 2 ? '#74a5469e' : '#284f30a8',
          a,
        )
      }
      oval(c, p.x, p.y, radius * 0.24, radius * 0.24, i % 7 === 0 ? '#ffbe62' : '#e7ef9363')
    }
    for (let i = 0; i < 16; i++) {
      const p = mark(i / 15, side * 0.549)
      const r = mark((i + 1) / 15, side * 0.549)
      line(c, 2, '#fce7adc4', [p.x, p.y, r.x, r.y])
      if (i % 3 === 0) {
        oval(c, p.x + 3, p.y + 6, 6, 4, '#0b1a226b')
        oval(c, p.x, p.y, 4, 4, '#a46439')
        oval(c, p.x, p.y - 2, 3.5, 3.5, '#e0b877')
      }
      const b = mark((i + 0.5) / 15, side * 0.618)
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(b.x, b.y)
      c.lineTo(r.x, r.y)
      c.closePath()
      c.fillStyle = i % 2 ? '#f1b051' : '#b13b35'
      c.fill()
    }
  }
  c.fillStyle = gradient(c, 0, 0, 0, h, '#081427de', '#07162618', '#07162600', '#07162616', '#07142bf2')
  c.fillRect(0, 0, w, h)
}
export function race(game: Island, p: Party) {
  const room = game.visits.room!,
    match = p.id
  const stage = new Arena(game, match, 'Windrush sprint')
  const { seat, previous, next } = adjoining(room, p, stage.id)
  const count = p.seats.length,
    c = stage.ctx
  const start = previous || opposite[next!],
    end = next || opposite[previous!]
  stage.node.classList.add('track')
  const boost = document.createElement('button')
  boost.innerHTML = icon('Footprints', 21) + '<span>Stride</span>'
  boost.id = 'stride'
  stage.controls.appendChild(boost)
  const runners = p.seats.map((id) => {
    const pet = room.members.find((m) => m.id === id)!.pet
    const frames = Array.from({ length: stage.reduced ? 1 : 8 }, (_, i) =>
      portrait(pet.genes, 178, {
        time: i / 8,
        step: (i / 8) * strideLength,
        dx: 1,
        dy: 0,
        native: pet.native,
        thread: pet.thread,
      }),
    )
    return { name: pet.name, frames }
  })
  const turf = new Image(),
    soil = new Image()
  turf.src = '/wild/pbr/grass_ground.webp'
  soil.src = '/wild/pbr/red_sand.webp'
  let sent = -1,
    heard = -1,
    known = '',
    base = canvas(1)
  const stride = () => {
    const r = stage.party?.race
    if (!r || !stage.playing) return
    const { beat, open } = rhythm(r, stage.time)
    if (!open || sent === beat || beat <= r.runners[seat].beat) return
    sent = beat
    game.visits.send({ type: 'boost', match, beat })
  }
  boost.onpointerdown = (e) => {
    e.preventDefault()
    stride()
  }
  boost.onclick = stride
  stage.animate((t) => {
    const state = stage.party,
      r = state?.race
    if (!r || state?.id !== match || state.phase === 'cancelled') {
      stage.finish('Run ended', 'The bridge closed. Everyone is home.')
      return
    }
    const w = stage.width,
      h = stage.height,
      short = Math.min(w, h)
    const g = course(w, h, start, end, count)
    const key = [w, h, turf.naturalWidth, soil.naturalWidth].join('-')
    if (known !== key) {
      known = key
      base = canvas(stage.canvas.width, stage.canvas.height)
      base.scale(base.canvas.width / w, base.canvas.height / h)
      pitch(base, g, turf, soil, count, seat)
    }
    c.drawImage(base.canvas, 0, 0, w, h)
    const { beat, phase, open } = rhythm(r, t)
    const mine = r.runners[seat],
      ready = mine.beat < beat && sent < beat
    if (heard < mine.beat) {
      heard = mine.beat
      note(318, 644, 0, 0.17)
    }
    boost.disabled = !open || !ready
    boost.dataset.ready = String(open && ready)
    const miniW = Math.min(w * 0.78, 420)
    const miniX = (w - miniW) * 0.5,
      miniY = Math.min(h * 0.225, 111)
    const step = Math.min(8, h * 0.014)
    c.fillStyle = '#081b26df'
    c.beginPath()
    c.roundRect(miniX - 12, miniY - 12, miniW + 24, step * (count - 1) + 24, 8)
    c.fill()
    for (let i = 0; i <= count; i++) {
      const x = miniX + (miniW * i) / count
      line(c, 1, i === seat || i === seat + 1 ? '#ffe7a4' : '#989886', [
        x,
        miniY - 8,
        x,
        miniY + step * (count - 1) + 8,
      ])
    }
    for (const [i, runner] of r.runners.entries()) {
      const f = progress(r, runner, t),
        u = F.margin + f * (count - F.margin * 2),
        local = u - seat
      const y = miniY + step * i,
        marker = miniX + (miniW * u) / count
      line(c, 1, '#f4e0b436', [miniX, y, miniX + miniW, y])
      line(c, i === seat ? 3 : 1.6, silks[i], [miniX, y, marker, y])
      oval(c, marker, y, i === seat ? 5 : 3, i === seat ? 5 : 3, silks[i])
      if (local < -0.24 || local > 1.24) continue
      const row = (i + 0.5) / count - 0.5,
        { x, y: py, angle } = g.mark(local, row)
      const size = Math.min(156, (g.span / count) * 1.13)
      const burst = clamp(1 - (t - runner.last) / F.burstMs)
      if (burst && runner.extra > 0 && !stage.reduced) {
        for (let k = 12; k > 0; k--) {
          const dot = g.mark(local - k * 0.013, row + (Math.sin(t * 0.047 + k * 1.3) * 0.21) / count)
          glow(c, dot.x, dot.y, 12, 10, silks[i] + '99')
        }
      }
      c.save()
      c.translate(x, py)
      if (Math.cos(angle) < -0.01) c.scale(-1, 1)
      oval(c, 0, size * 0.28, size * 0.36, size * 0.104, '#141d2468')
      const images = runners[i].frames
      c.drawImage(
        images[t < r.start ? 0 : Math.floor(t / (burst ? 39 : 68)) % images.length],
        -size * 0.5,
        -size * 0.65,
        size,
        size,
      )
      c.restore()
      c.fillStyle = silks[i]
      c.strokeStyle = '#251e2e'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(x - 5, py - size * 0.49)
      c.lineTo(x + 5, py - size * 0.49)
      c.lineTo(x, py - size * 0.41)
      c.closePath()
      c.stroke()
      c.fill()
    }
    const pad = boost.offsetTop - boost.offsetHeight * 0.5 - 16
    const edge = miniW * F.window
    line(c, 8, '#112339e9', [miniX, pad, miniX + miniW, pad])
    line(c, 6, '#f9c563', [w * 0.5 - edge, pad, w * 0.5 + edge, pad])
    if (t >= r.start) oval(c, miniX + miniW * phase, pad, 6, 9, '#fff7d4')
    const caption =
      t < r.start
        ? 'Ready in ' + Math.ceil((r.start - t) / 1000)
        : !ready
          ? mine.beat === beat
            ? 'Burst!'
            : 'Stride sent'
          : open
            ? 'Tap now!'
            : 'Tap when the marker hits gold'
    const home = progress(r, mine, t)
    stage.caption(caption, 'Screen ' + (seat + 1) + ' / ' + count + '  ·  Lane ' + (seat + 1), home)
    if (state.phase === 'won') {
      const places = podium(r),
        leaders = places.filter((v) => v.finish === r.end)
      const won = mine.finish === r.end
      stage.finish(
        leaders.length > 1 ? 'Photo finish!' : won ? 'You win!' : runners[leaders[0].i].name + ' wins',
        leaders.map((v) => runners[v.i].name).join(' & ') +
          ' · ' +
          ((r.end - r.start) / 1000).toFixed(2) +
          ' s · ' +
          count +
          ' islands',
        won,
      )
    }
  })
  return stage
}
