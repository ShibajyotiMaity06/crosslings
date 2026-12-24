import { W } from '../../shared/config'
import { act, advance, duel, moves, type Action, type Fighter, type Duel } from '../../shared/duel'
import { endHunt, hunterHP, type Explorer } from '../../shared/step'
import type { Match, Post } from '../../shared/party'
import { $ } from './ui'
import type { View } from './world'

function fighter(
  c: CanvasRenderingContext2D,
  f: Fighter,
  mid: number,
  side: number,
  floor: number,
  girl: boolean,
  hunter: boolean,
  t: number,
) {
  const dir = side ? -1 : 1,
    a = f.act
  const progress = a ? f.age / moves[a].end : 0
  const hit = a ? Math.max(0, 1 - Math.abs(f.age - moves[a].impact) / moves[a].impact) : 0
  const kick = a === 'kick' ? hit : 0,
    block = a === 'block' ? 1 : 0,
    punch = a === 'punch' || a === 'spear' || a === 'counter' ? hit : 0
  const silk = side ? '#fc8464' : '#84e9e4'
  const dark = '#100f1a',
    rim = '#50404a',
    ink = f.hurt > 3 ? '#b04539' : '#211e2a'
  c.save()
  const center = 500 + (f.x - mid) * 1000 * Math.min(1.65, Math.max(1, c.canvas.height / 850))
  c.translate(center, floor)
  const scale = Math.min(1.76, Math.max(0.88, c.canvas.height / 700))
  c.scale(dir * scale, scale)
  c.fillStyle = '#0005'
  c.beginPath()
  c.ellipse(0, 0, 104, 9, 0, 0, 7)
  c.fill()
  if (a === 'roll') {
    c.translate(0, -70)
    c.rotate(-progress * 6.283)
    c.scale(0.72, 0.69)
    c.translate(0, 124)
  }
  c.translate(0, -103 + 4 * Math.sin(t * 4 + side) + 8 * block)
  c.rotate(-f.hurt * 0.035 + kick * -0.27 + 0.09 * punch)
  function path(d: string, color = ink) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function line(points: number[], width: number, color = ink) {
    c.beginPath()
    c.strokeStyle = color
    c.lineWidth = width
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
    c.stroke()
  }
  for (const k of [-1, 1]) {
    const foot = k === 1 ? 62 + kick * 135 : -59
    const y = k === 1 ? 100 - 155 * kick : 100
    const knee = k === 1 ? 49 + kick * 45 : -27
    const shade = k === 1 ? ink : dark
    line([0, 0, knee, 31 - (k === 1 ? kick * 81 : 0), foot, y], hunter ? 20 : 28, shade)
    line([foot - 6, y, foot + 13, y - 2, foot + 20, y + 2], 14, dark)
    if (!hunter) line([foot - 8, y + 6, foot + 21, y + 6], 3, silk)
  }
  line([7, -72, 35, -47, 65 + 74 * punch, -67 - 22 * block], 18, dark)
  path('M-21 10 L-17 -34 Q-44 -93 1 -98 L29 -87 35 -43 23 -5 35 9 0 16Z')
  if (hunter) {
    path('M-28 -15 L26 -15 47 30 28 21 20 38 2 23 -7 39 -16 22 -37 31Z', rim)
    path('M-33 -76 L-25 -107 -18 -100 0 -121 17 -98 24 -104 39 -87 47 -64 8 -70 -18 -56Z', dark)
    line([4, -56, 20, -22], 6, rim)
  } else {
    path('M-28 -84 Q-34 -112 8 -105 L34 -95 18 -77Z', rim)
    path('M-19 -76 Q-59 -95 -97 -54 Q-53 -74 -30 -59Z', silk)
    line([-16, -13, 19, -16], 5, rim)
    line([22, -68, 13, -45], 2, silk)
  }
  path('M-7 -92 Q-12 -116 12 -130 L37 -124 40 -109 46 -101 42 -98 39 -85 23 -83 19 -71Z')
  path(
    'M-10 -95 Q-23 -111 -12 -127 L-19 -133 3 -132 15 -146 19 -139 33 -146 49 -127 42 -113 26 -121 11 -106 4 -99Z',
    dark,
  )
  if (girl && !hunter)
    path('M-1 -125 Q-17 -160 -45 -128 Q-85 -88 -94 -114 Q-68 -80 -40 -106 Q-24 -114 -7 -103Z', dark)
  line([32, -106, 38, -108], 2.6, silk)
  if (hunter) {
    c.save()
    c.translate(punch * 123, -45 - punch * 17)
    c.rotate(-0.29 + 0.23 * punch)
    line([-135, 0, 177, 0], 6, rim)
    path('M174 -10 L217 0 174 11 180 0Z', '#f5c792')
    for (let j = 0; j < 4; j++) line([164 - 6 * j, -4, 166 - 6 * j, 4], 2, silk)
    c.restore()
  }
  const handX = 45 + 116 * punch - 15 * block,
    handY = -74 - 26 * block
  line([-12, -68, 9 + 67 * punch, -29 - 40 * punch, handX, handY], 22, ink)
  line([handX - 5, handY + 6, handX + 3, handY - 4], 21, dark)
  line([handX - 11, handY + 9, handX + 3, handY + 12], 4, silk)
  if (f.hurt >= 4 || a === 'counter') {
    c.globalAlpha = 0.88
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.39,
        x = Math.cos(angle),
        y = Math.sin(angle)
      line(
        [31 + x * 26, -62 + y * 26, 31 + x * (30 + i * 3), -62 + y * (30 + i * 3)],
        2,
        i % 2 ? silk : '#fff0b0',
      )
    }
  }
  c.restore()
}
export function combat(
  p: Explorer,
  view: View,
  send: (m: Post) => void,
  note: (m: string) => void,
  save: () => void,
) {
  let game: Duel | undefined,
    start = 0,
    last = 0,
    names = ['', ''],
    sent = 0,
    previousPhase = p.phase
  function show() {
    $('fight').innerHTML =
      `<canvas id="battle" width="1200" height="800"></canvas><div class="versus"><div></div><div></div></div>
  <div class="combat-note"></div><div class="strikes">${['punch', 'kick', 'roll', 'block', 'counter'].map((m, i) => '<button data-do="act-' + m + '">' + m + '<small>' + (i + 1) + '</small></button>').join('')}</div>`
    previousPhase = p.phase
    p.phase = 'fighting'
    $('ui').style.visibility = 'hidden'
  }
  function hunt() {
    game = duel(p.hp, hunterHP(p.won), true)
    start = Date.now()
    names = [p.name, 'Flint hunter']
    show()
  }
  function finish() {
    if (!game) return
    const win = names[game.winner] === p.name
    if (game.hunt) endHunt(p, game.units[0].hp, win, Date.now())
    else {
      if (win) p.crowns++
      p.phase = 'idle'
      p.stopped = p.updated = Date.now()
    }
    if (previousPhase === 'sleeping' || previousPhase === 'packing') p.phase = previousPhase
    note(
      game.winner === 2
        ? 'Draw'
        : win
          ? game.hunt
            ? 'Hunter defeated · Safe for 24 hours'
            : 'Spar won · Heart badge earned'
          : game.hunt
            ? 'Rest at camp to recover'
            : 'Spar complete · HP unchanged',
    )
    game = undefined
    $('fight').replaceChildren()
    $('ui').style.visibility = ''
    save()
  }
  function sync(m: Match | null) {
    if (!m) {
      if (game && !game.hunt) finish()
      return
    }
    if (!game) {
      names = m.names
      show()
    }
    game = m.state
    start = m.start
    if (game.winner !== -1) finish()
  }
  function action(a: Action) {
    if (!game) return
    if (game.hunt) act(game, 0, a)
    else send({ kind: 'hit', move: a })
  }
  function frame(now: number) {
    if (!game) return
    if (game.hunt) {
      advance(game, Math.floor(((now - start) * W.fightRate) / 1000))
      p.hp = game.units[0].hp
      if (game.winner !== -1) {
        finish()
        return
      }
    } else if (now - sent > 550) {
      send({ kind: 'sync' })
      sent = now
    }
    const render = structuredClone(game)
    if (!game.hunt) advance(render, Math.floor(((now - start) * W.fightRate) / 1000))
    const canvas = $('battle') as HTMLCanvasElement,
      c = canvas.getContext('2d')!
    const height = Math.round((1000 * innerHeight) / innerWidth)
    if (canvas.height !== height || canvas.width !== 1000) {
      canvas.width = 1000
      canvas.height = height
    }
    const floor = height * 0.715
    c.clearRect(0, 0, 1000, height)
    const horizon = c.createLinearGradient(0, 0, 0, height)
    horizon.addColorStop(0, '#19213c')
    horizon.addColorStop(0.3, '#79506bf7')
    horizon.addColorStop(0.57, '#f29d72f8')
    horizon.addColorStop(0.74, '#ffe0a3')
    horizon.addColorStop(1, '#2a2139')
    c.fillStyle = horizon
    c.fillRect(0, 0, 1000, height)

    const size = Math.min(105, height * 0.132)
    c.save()
    c.shadowBlur = 82
    c.shadowColor = '#ffbc7f'
    c.fillStyle = '#fff2bc'
    c.beginPath()
    c.arc(585, floor * 0.63, size, 0, Math.PI * 2)
    c.fill()
    c.restore()
    for (let layer = 0; layer < 4; layer++) {
      c.beginPath()
      c.moveTo(-1, floor)
      for (let x = 0; x < 1005; x += 3) {
        const a = x * 0.009 + layer * 19
        const ridge =
          0.15 +
          0.08 * Math.sin(a) +
          0.027 * Math.sin(3 * a + 0.5) +
          0.012 * Math.cos(8 * a) +
          0.009 * Math.sin(37 * a)
        const y = floor * (0.79 + 0.077 * layer - ridge * (0.5 + 0.46 * Math.cos(x * 0.00628)))
        c.lineTo(x, y)
        if (x % 15 === 0 && layer > 0) {
          const h = (27 + 31 * Math.sin(a * 7) ** 2) * layer * 0.45
          for (let j = 0; j < 3; j++) {
            c.lineTo(x - 9 + j * 2, y - h * j * 0.28)
            c.lineTo(x, y - h * (0.62 + j * 0.27))
            c.lineTo(x + 9 - j * 2, y - h * j * 0.28)
          }
          c.lineTo(x, y)
        }
      }
      c.lineTo(1005, floor)
      c.closePath()
      c.fillStyle = ['#bb70659c', '#86516abf', '#49354ee3', '#281e36'][layer]
      c.fill()
    }
    for (let j = 0; j < 64; j++) {
      const y = floor * (0.37 + ((0.63 * (((j * 0.7412 - now * 0.000028) % 1) + 1)) % 1)),
        x = (j * 873 + now * 0.032) % 1000
      c.fillStyle = 'rgba(255,225,146,' + (0.49 + 0.47 * Math.sin(j + now * 0.002)) + ')'
      c.beginPath()
      c.arc(x, y, (j % 3) + 1, 0, Math.PI * 2)
      c.fill()
    }
    const earth = c.createLinearGradient(0, floor, 0, height)
    earth.addColorStop(0, '#3f2738')
    earth.addColorStop(0.14, '#21182c')
    earth.addColorStop(1, '#100e1b')
    c.fillStyle = earth
    c.fillRect(0, floor, 1000, height - floor)
    c.fillStyle = '#e2a572'
    c.fillRect(0, floor, 1000, 3)
    for (const [i, f] of render.units.entries()) {
      const avatar = names[i] === p.name ? p.avatar : view.peers.find((a) => a.name === names[i])?.avatar
      fighter(
        c,
        f,
        (render.units[0].x + Math.min(0.82, render.units[1].x)) * 0.5,
        i,
        floor,
        avatar === 0,
        game.hunt && i === 1,
        now / 1000,
      )
      const row = $('fight').querySelectorAll('.versus>div')[i]
      const html =
        '<b>' +
        names[i] +
        ' · ' +
        Math.ceil(f.hp) +
        '</b><div><i style="width:' +
        (100 * f.hp) / f.max +
        '%"></i></div>'
      if (row.innerHTML !== html) row.innerHTML = html
    }
    const counter = $('fight').querySelector('[data-do="act-counter"]') as HTMLButtonElement
    const f = render.units[names.indexOf(p.name)]
    counter.disabled = f.charge < 2
    const status = $('fight').querySelector('.combat-note')!
    const text = f.hurt
      ? 'Staggered'
      : f.act
        ? f.act.toUpperCase()
        : counter.disabled
          ? 'Counter · ' + Math.floor(f.charge) + ' / 2'
          : 'Counter ready'
    if (status.textContent !== text) status.textContent = text
    if (now - last > 1000) {
      save()
      last = now
    }
  }
  return {
    hunt,
    sync,
    action,
    frame,
    get active() {
      return !!game
    },
  }
}
