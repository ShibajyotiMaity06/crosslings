import { adjoining, Arena } from './arena'
import { design } from '../shared/membership'
import { now as serverTime } from './store'
import { note } from './audio'
import { canvas, oval, radial, TAU, clamp } from './paint'
import { portrait } from './creature'
import type { Island } from './isle'
import type { Edge } from '../shared/bridge'
import { festival, strideLength } from '../shared/config'
import { ballPosition, canKick, laneX, tackleOpens } from '../shared/football'
const F = festival.football
function leather() {
  const c = canvas(150)
  const pent = (x: number, y: number, r: number, ang: number) => {
    c.beginPath()
    for (let j = 0; j <= 5; j++) {
      const a = (j * TAU) / 5 + ang
      c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a))
    }
    c.fillStyle = '#192e40'
    c.fill()
  }
  c.translate(75, 75)
  oval(c, 0, 0, 71, 71, '#fff1ce')
  c.clip()
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    pent(66 * Math.cos(a), 66 * Math.sin(a), 24, a + Math.PI)
    c.strokeStyle = '#282434'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(64 * Math.cos(a), 64 * Math.sin(a))
    c.stroke()
  }
  pent(0, 0, 28, 0)
  oval(c, 0, 0, 72, 72, radial(c, -23, -31, 100, '#fffee97d', '#fff8ed00', '#71402e4f', '#111829cf'))
  return c.canvas
}

// Use goal-to-seam coordinates on each half. Reverse transverse direction
// on the second screen so banked shots cross the same part of the edge.
export function pitchAxes(side: Edge, second: boolean, w: number, h: number) {
  const horizontal = side === 'right' || side === 'left'
  const across = horizontal ? h : w,
    along = horizontal ? w : h
  const flip = (side === 'left' || side === 'bottom') !== second
  function pt(u: number, v: number) {
    const x = (flip ? 1 - u : u) * across
    const y = (side === 'top' || side === 'left' ? 1 - v : v) * along
    return horizontal ? { x: y, y: x } : { x, y }
  }
  return { across, along, pt, horizontal }
}
type Turf = ReturnType<typeof pitchAxes>
function ground(c: CanvasRenderingContext2D, g: Turf, grass: HTMLImageElement, second: boolean) {
  const { pt, along, across } = g,
    a = pt(0, 0),
    b = pt(1, 0),
    d = pt(0, 1)
  c.save()
  c.transform(
    (b.x - a.x) / across,
    (b.y - a.y) / across,
    (d.x - a.x) / along,
    (d.y - a.y) / along,
    a.x,
    a.y,
  )
  c.scale(across, along)
  c.fillStyle = '#286950'
  c.fillRect(0, 0, 1, 1)
  if (grass.naturalWidth) {
    c.globalAlpha = 0.42
    c.drawImage(grass, 0, 0, 1, 1)
    c.globalAlpha = 1
  }
  for (let j = 0; j < 10; j++) {
    c.fillStyle = j % 2 ? '#0e342735' : '#9cf7ae0f'
    c.fillRect(0, 0.1 * j, 1, 0.1)
  }
  const top = c.createLinearGradient(0, 0, 0, 1)
  top.addColorStop(0, second ? '#7f39258a' : '#164c729c')
  top.addColorStop(0.72, '#0727232a')
  top.addColorStop(1, '#0d382e4a')
  c.fillStyle = top
  c.fillRect(0, 0, 1, 1)
  c.strokeStyle = '#f9fad5b0'
  c.lineWidth = 1.7 / Math.min(along, across)
  c.strokeRect(0.05, 0.145, 0.9, 0.855)
  c.strokeRect(0.106, 0.145, 0.788, 0.304)
  c.strokeRect(0.269, 0.145, 0.462, 0.15)
  c.beginPath()
  c.ellipse(0.5, 1, 0.197, (0.197 * across) / along, 0, Math.PI, TAU)
  c.stroke()
  c.beginPath()
  c.ellipse(0.5, 0.449, 0.122, (0.122 * across) / along, 0, 0, Math.PI)
  c.stroke()
  c.fillStyle = '#071a2988'
  c.fillRect(0.125, 0.048, 0.75, 0.097)
  c.beginPath()
  c.lineWidth = 0.0013
  for (let i = 0; i <= 42; i++) {
    const x = 0.125 + (i * 0.75) / 42
    c.moveTo(x, 0.048)
    c.lineTo(x, 0.145)
  }
  for (let j = 0; j < 6; j++) {
    const y = 0.048 + (0.097 * j) / 6
    c.moveTo(0.125, y)
    c.lineTo(0.875, y)
  }
  c.strokeStyle = '#fcf8d98c'
  c.stroke()
  c.lineWidth = 0.008
  c.strokeStyle = '#f7ebca'
  c.strokeRect(0.125, 0.048, 0.75, 0.097)
  c.lineWidth = 0.004
  c.strokeStyle = second ? '#f49a5c' : '#60f4f2'
  c.strokeRect(0.124, 0.13, 0.75, 0.014)
  c.restore()
}
export function football(game: Island, p: import('../shared/games').Party) {
  if (!p) return
  const match = p.id
  const stage = new Arena(game, match, 'Table football')
  stage.node.classList.add('football')
  const { seat, previous, next } = adjoining(game.visits.room!, p, stage.id)
  const second = seat === 1,
    side = (previous || next)!
  const c = stage.ctx,
    ball = leather()
  const grass = new Image()
  grass.src = '/wild/pbr/grass_ground.webp'
  const name = game.petData.name
  const runner = Array.from({ length: 8 }, (_, i) =>
    portrait(game.petData.genes, 218, {
      time: i / 8,
      step: (i / 8) * strideLength,
      dx: 1,
      dy: 0,
      native: game.petData.native,
      thread: design(game.save, serverTime()),
    }),
  )
  const stand = portrait(game.petData.genes, 218, {
    time: -1,
    native: game.petData.native,
    thread: design(game.save, serverTime()),
  })
  const waiting = (k: number) => {
    const btn = document.createElement('button')
    btn.className = 'lane'
    btn.dataset.lane = String(k)
    btn.ariaLabel = 'Lane ' + (k + 1)
    btn.innerHTML = '<span>' + (k + 1) + '</span>'
    stage.controls.appendChild(btn)
    return btn
  }
  const lanes = Array.from({ length: F.lanes }, (_, i) => waiting(i))
  let sent = -1,
    last = -1,
    current = laneX(p.football!.lanes[seat]),
    move = 0,
    retry = 0
  let staticField = '',
    base = canvas(1)
  for (const [i, btn] of lanes.entries()) {
    const touch = () => {
      const s = stage.party?.football
      if (!s || !canKick(s, seat, stage.time) || sent === s.turn || !stage.playing) return
      sent = s.turn
      retry = stage.time + 700
      const aim = Math.floor((stage.time - s.start) / 305) % F.lanes
      game.visits.send({ type: 'kick', match, turn: s.turn, lane: i, aim })
      note(161, 80, 0, 0.16)
    }
    btn.onpointerdown = (e) => {
      e.preventDefault()
      touch()
    }
    btn.onclick = touch
  }
  stage.animate((time) => {
    const state = stage.party,
      s = state?.football
    if (!s || state?.id !== match || state.phase === 'cancelled') {
      stage.finish('Match ended', 'The bridge closed. Everyone is safe.')
      return
    }
    const w = stage.width,
      h = stage.height
    const g = pitchAxes(side, second, w, h)
    const { pt, horizontal, across, along } = g
    const key = [w, h, grass.naturalWidth].join('-')
    if (key !== staticField) {
      staticField = key
      base = canvas(stage.canvas.width, stage.canvas.height)
      base.scale(base.canvas.width / w, base.canvas.height / h)
      ground(base, g, grass, second)
    }
    c.drawImage(base.canvas, 0, 0, w, h)
    if (time > retry) sent = -1
    const ready = s.player === seat
    const can = canKick(s, seat, time) && sent !== s.turn
    const serve = s.stage === 'serve',
      scored = s.stage === 'goal' || s.stage === 'full'
    if (last !== s.turn) {
      if (last >= 0) note(scored ? 205 : 349, scored ? 616 : 204, 0, 0.21)
      last = s.turn
    }
    const blink = stage.reduced ? 1 : 0.57 + 0.38 * Math.cos(time * 0.013)
    for (const [i, btn] of lanes.entries()) {
      const target = pt(laneX(i), 0.402)
      btn.disabled = !can
      const good = ready && !scored && (serve || i === s.target)
      btn.dataset.active = good ? (can ? 'now' : 'soon') : 'idle'
      btn.style.left = target.x + 'px'
      btn.style.top = target.y + 'px'
      btn.style.width = (horizontal ? 0.53 * along : 0.319 * across) + 'px'
      btn.style.height = (horizontal ? 0.319 * across : 0.53 * along) + 'px'
      if (good) {
        const a = pt(laneX(i), 0.223),
          b = pt(laneX(i), 0.79)
        c.strokeStyle = can ? 'rgba(255,228,154,' + (0.22 + 0.11 * blink) + ')' : '#fff9c81f'
        c.lineWidth = 0.258 * across
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.stroke()
      }
    }
    const dx = laneX(s.lanes[seat]) - current
    current += dx * (stage.reduced ? 1 : 0.382)
    const pet = pt(current, 0.214)
    const running = Math.abs(dx) > 0.012 && !stage.reduced
    const size = Math.min(across * 0.264, along * 0.31, 192)
    const image = running ? runner[move++ % runner.length] : stand
    c.save()
    c.translate(pet.x, pet.y)
    if (running && dx < 0) c.scale(-1, 1)
    oval(c, 0, size * 0.32, size * 0.46, size * 0.093, '#10182560')
    c.drawImage(image, -size * 0.5, -size * 0.55, size, size)
    c.restore()
    const drawBall = (x: number, v: number, lift = 0) => {
      const p = pt(x, v),
        size = Math.min(75, across * 0.133, along * 0.143) * (1 + 0.37 * lift)
      oval(c, p.x, p.y + size * 0.16, size * 0.44, size * 0.31, '#0b142870')
      c.save()
      c.translate(p.x, p.y)
      c.rotate(lift * TAU * 1.8)
      c.drawImage(ball, -size * 0.5, -size * 0.5, size, size)
      c.restore()
    }
    if (s.stage === 'flight') {
      const b = ballPosition(s, time)
      if (!stage.reduced && time < tackleOpens(s))
        for (let i = 8; i >= 1; i--) {
          const trail = ballPosition(s, time - i * 19)
          const q = pt(trail.x, 2 * (second ? 1 - trail.y : trail.y))
          oval(c, q.x, q.y, 15 - i, 15 - i, '#ffffb731')
        }
      drawBall(b.x, 2 * (second ? 1 - b.y : b.y), b.lift)
    } else if (ready) drawBall(scored ? laneX(s.target) : current, scored ? 0.11 : 0.316)
    const score = s.score[seat] + ' – ' + s.score[1 - seat]
    let status = 'Watch for the return'
    if (scored) status = ready ? 'Goal to your rival' : 'You scored!'
    else if (ready) {
      if (serve) status = time < s.start ? 'Get ready to serve' : 'Choose a lane to serve'
      else status = can ? 'Block lane ' + (s.target + 1) + ' now!' : 'Watch lane ' + (s.target + 1)
    } else if (serve) status = 'Waiting for the serve'
    stage.title.textContent = name + '   ' + score
    stage.caption(
      status,
      'First to ' + F.goals + '  ·  ' + (second ? 'Amber' : 'Teal'),
      clamp((s.end - time) / (s.end - (can ? tackleOpens(s) : s.start))),
    )
    if (s.stage === 'full') {
      const won = s.score[seat] >= F.goals
      stage.finish(
        won ? 'You win!' : 'Full time',
        score + ' · ' + name + ' played for ' + (second ? 'Amber' : 'Teal'),
        won,
      )
    }
  })
  return stage
}
