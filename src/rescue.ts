import { festival } from '../shared/config'
import type { Party } from '../shared/games'
import { heatAt } from '../shared/rescue'
import { type Save } from '../shared/life'
import { portrait } from './creature'
import { adjoining, Arena, picture } from './arena'
import type { Island } from './isle'
import { icon } from './icons'
import { chirp, note } from './audio'
import { TAU, clamp, glow, gradient, oval } from './paint'
import { art } from './ui'
const F = festival.rescue

export function rescues(s: Save) {
  if (!s.rescues) return ''
  return (
    '<h3>Wild hatchlings <small>' +
    s.rescues.total +
    ' released</small></h3>' +
    '<div id="rescues">' +
    s.rescues.recent
      .map(
        (e) =>
          '<div><b>' +
          e.name +
          '</b><small>' +
          new Date(e.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
          '</small></div>',
      )
      .join('') +
    '</div>'
  )
}
export function drawRescues(s: Save, box: HTMLElement) {
  box.querySelectorAll('#rescues div').forEach((e, i) => {
    const log = s.rescues?.recent[i]
    if (log) e.prepend(portrait(log.genes, 192, { time: 0.4 }))
  })
}
export function lostButton(game: Island) {
  const egg = game.visits.room?.strays?.find((e) => e.a === game.save.id || e.b === game.save.id)
  return (
    '<button id="rescueGame" class="soft gameTile">' +
    art('egg' + (egg?.egg || 0)) +
    '<span>Lost egg<small>' +
    (egg ? 'A wild egg has washed ashore' : 'Two screens · Warm an egg together') +
    '</small></span>' +
    icon('ChevronRight', 17) +
    '</button>'
  )
}

export function rescue(game: Island, p: Party) {
  const match = p.id,
    room = game.visits.room!
  const stage = new Arena(game, match, 'The lost egg')
  const { seat, previous, next } = adjoining(room, p, stage.id),
    edge = previous || next
  const other = room.members.find((m) => m.id === p.seats[1 - seat])!.nick
  const { animal } = p.rescue!
  const c = stage.ctx
  stage.node.classList.add('rescue')
  const tray = document.createElement('div')
  const warmth = document.createElement('button')
  const subtitle = document.createElement('p')
  warmth.id = 'warmEgg'
  const touch = icon('Hand', 23)
  const egg = picture('egg' + animal.egg),
    nest = picture('nest'),
    sky = picture('twilight')
  tray.append(subtitle, warmth)
  stage.controls.appendChild(tray)
  let pause = 0,
    started = 0,
    lastHeat = -1
  warmth.onclick = () => {
    const s = stage.party?.rescue
    if (!s || stage.time < pause || !stage.playing) return
    pause = stage.time + 410
    game.visits.send({ type: 'warm', match, on: s.touch[seat] <= stage.time })
  }
  stage.animate((t) => {
    const party = stage.party,
      r = party?.rescue
    if (!r || party?.id !== match || party.phase === 'cancelled') {
      stage.finish('Tide turned', 'The bridge closed. The egg drifted back to shore.')
      return
    }
    const w = stage.width,
      h = stage.height
    const f = clamp(heatAt(r, t) / F.warm)
    const active = r.touch[seat] > t,
      friend = r.touch[1 - seat] > t,
      both = active && friend
    const tick = stage.reduced ? 0 : t * 0.001
    const x = w * 0.5,
      y = h * 0.417 + Math.sin(tick * 1.94) * 4
    const size = Math.min(w * 0.77, h * 0.422, 370)
    if (sky.naturalWidth) c.drawImage(sky, 0, 0, w, h)
    c.fillStyle = gradient(c, 0, 0, 0, h, '#08172ef3', '#132d48b8', '#19576c81', '#062937dd', '#041122')
    c.fillRect(0, 0, w, h)
    const horizon = h * 0.418
    c.fillStyle = gradient(c, 0, horizon, 0, h, '#15708291', '#052442f0', '#030e24')
    c.fillRect(0, horizon, w, h - horizon)
    if (active || friend) {
      const from = (s: boolean) => {
        const direction = s ? 1 : -1
        const ax = edge === 'right' ? 1 : edge === 'left' ? -1 : 0,
          ay = edge === 'bottom' ? 1 : edge === 'top' ? -1 : 0
        glow(
          c,
          x + ax * w * 0.46 * direction,
          h * 0.5 + ay * h * 0.44 * direction,
          w * 0.74,
          h * 0.64,
          s ? '#79f6ef82' : '#ffc45987',
        )
      }
      if (friend) from(true)
      if (active) from(false)
    }
    for (let j = 0; j < 140; j++) {
      const freq = j * 4.629
      const u = (Math.cos(freq * 0.618) * 0.5 + 0.5) * w
      const v = horizon + Math.pow(j / 140, 1.8) * h * 0.58
      const twinkle = 0.55 + 0.45 * Math.sin(freq + tick * 2)
      const radius = (1 + j * 0.071) * twinkle
      oval(
        c,
        u + Math.sin(tick * 0.43 + freq) * 12,
        v,
        radius,
        0.74 + twinkle * 0.52,
        j % 7 === 0 ? '#f4dca178' : '#a8e5f050',
      )
    }
    glow(c, x, y, size * 0.68, size * 0.62, both ? '#fff48aaf' : '#61f4fa61')
    oval(c, x, y + size * 0.276, size * 0.399, size * 0.099, '#06182a6e')
    if (nest.naturalWidth) c.drawImage(nest, x - size * 0.45, y - size * 0.323, size * 0.9, size * 0.9)
    if (egg.naturalWidth) {
      c.save()
      c.translate(x, y)
      c.rotate(Math.sin(tick * 2.67) * 0.023 + Math.sin(tick * 39) * f ** 4 * 0.036)
      c.drawImage(egg, -size * 0.352, -size * 0.516, size * 0.704, size * 0.704)
      c.restore()
    }
    c.save()
    c.translate(x, y)
    for (let i = 0; i < 30; i++) {
      const u = (tick * 0.18 + 0.56 * i) % 1
      const a = i * 3.487 + 0.4 * u
      const radius = size * (0.277 + u * 0.238)
      c.globalAlpha = (0.98 - Math.abs(0.5 - u) * 1.94) * (0.31 + 0.69 * f)
      glow(c, radius * Math.cos(a), radius * Math.sin(a) - size * 0.1 * u, 5, 5, '#ffefab')
    }
    c.restore()
    const level = Number(active) + 2 * Number(friend)
    if (level !== lastHeat) {
      if (level > lastHeat && lastHeat >= 0) note(338, both ? 790 : 445)
      lastHeat = level
      warmth.innerHTML = touch + (active ? 'Warming · Let go' : 'Warm the egg')
      warmth.setAttribute('aria-pressed', String(active))
      subtitle.textContent = both
        ? 'Two hands · Keep it warm'
        : friend
          ? other + ' is warming the egg'
          : active
            ? 'Waiting for ' + other
            : 'Tap on both phones'
    }
    const until = Math.max(0, Math.ceil((r.end - t) / 1000))
    stage.caption('Warmth · ' + Math.round(f * 100) + '%', 'High tide in ' + until + 's', f)
    if (party.phase === 'lost') {
      stage.finish('Time is up', 'The egg floated away with the tide.')
      return
    }
    if (party.phase === 'won') {
      if (!started) {
        started = t
        chirp(animal.genes)
        tray.hidden = true
      }
      const z = stage.reduced ? 1 : clamp((t - started) / 1120)
      glow(c, x, y, size * (0.4 + z), size * (0.4 + z), '#fffcce')
      if (z === 1) {
        stage.finish(
          animal.name + ' hatched!',
          'You and ' + other + ' released a wild friend. Find your portrait in the Field Journal.',
          true,
        )
        stage.node.querySelector('.afterGame')?.prepend(portrait(animal.genes, 316, { time: 0.4 }))
      }
    }
  })
  return stage
}
