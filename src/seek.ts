import type { Party } from '../shared/games'
import type { Hint } from '../shared/seek'
import { festival } from '../shared/config'
import type { Island } from './isle'
import { Arena, picture } from './arena'
import { glow, oval, gradient } from './paint'
import { portrait } from './creature'
import { icon } from './icons'
import { art } from './ui'
import { note } from './audio'
const F = festival.hide
const hints: Record<Hint, string> = {
  far: 'Cold · More than one island away',
  near: 'Warm · One island away',
  here: 'Hot · On this island!',
  found: 'Found!',
}
function label(spot: number) {
  const id = F.spots[spot]
  return id[0].toUpperCase() + id.slice(1)
}
export function seek(game: Island, p: Party) {
  const room = game.visits.room!,
    host = p.host === game.save.id
  const match = p.id,
    stage = new Arena(game, match, host ? 'Choose a hiding place' : 'Find the trail')
  const c = stage.ctx
  const islands = p.seats.map((id) => room.members.find((m) => m.id === id)!)
  const hider = islands.find((q) => q.id === p.host)!.pet
  const pet = portrait(hider.genes, 250, { time: 0.1, native: hider.native, thread: hider.thread })
  const team = document.createElement('nav')
  team.ariaLabel = 'Choose an island'
  const name = document.createElement('h2'),
    hint = document.createElement('p')
  hint.setAttribute('role', 'status')
  const buttons = document.createElement('div')
  buttons.className = 'hidingPlaces'
  stage.node.classList.add('seek')
  stage.controls.append(team, name, buttons, hint)
  let chosen = p.seats.indexOf(stage.id),
    terrain: HTMLImageElement
  const tabs = islands.map((member, i) => {
    const tab = document.createElement('button')
    tab.setAttribute('aria-label', 'Island ' + (i + 1) + ' · ' + member.nick + ' · ' + member.biome)
    tab.textContent = String(i + 1)
    tab.dataset.island = String(i)
    tab.onclick = () => {
      select(i)
      note(340, 420)
    }
    team.appendChild(tab)
    return tab
  })
  function select(i: number) {
    chosen = i
    const island = islands[i]
    name.textContent = island.nick + ' · ' + island.biome
    for (const [j, tab] of tabs.entries()) tab.setAttribute('aria-pressed', String(i === j))
    terrain = picture(island.biome.toLowerCase())
  }
  select(chosen)
  let known = '',
    pause = 0
  const homes = F.spots.map((item, j) => {
    const b = document.createElement('button')
    b.dataset.place = String(j)
    b.setAttribute('aria-label', label(j))
    b.innerHTML = art(item) + '<span>' + label(j) + '</span><i></i>'
    b.onclick = () => {
      if (b.disabled || !stage.playing) return
      pause = stage.time + F.pauseMs
      game.visits.send({ type: host ? 'hide' : 'search', match, island: chosen, spot: j })
      note(204, 480)
    }
    buttons.appendChild(b)
    return b
  })
  stage.animate((t) => {
    const state = stage.party,
      s = state?.hide
    if (!s || state?.id !== match || state.phase === 'cancelled') {
      stage.finish('Trail closed', 'Everyone is safe at home.')
      return
    }
    const w = stage.width,
      h = stage.height
    const dx = Math.min(w * 1.36, h * 1.32, 945)
    const y = h * 0.49
    const phase = stage.reduced ? 0 : t / 1300
    c.fillStyle = gradient(c, 0, 0, 0, h, '#041824af', '#147b8377', '#137b8756', '#08172a8f')
    c.fillRect(0, 0, w, h)
    glow(c, w * 0.49, y, dx * 0.59, dx * 0.31, '#4cdacc8f')
    for (let k = 0; k < 92; k++) {
      const x = (((k * 431) % 97) / 97) * w
      const wave = y + dx * (((k * 181) % 117) / 340 - 0.16) + 3 * Math.cos(phase * 2 + k)
      oval(c, x, wave, 1 + 4 * Math.abs(Math.sin(phase + k)), 0.74, '#ebfffd77')
    }
    if (terrain.naturalWidth) c.drawImage(terrain, (w - dx) * 0.5, y - dx * 0.43, dx, dx * 0.75)
    const last = s.clues.at(-1)
    const waiting = s.stage === 'hiding'
    const can = (waiting ? host : !host) && t < s.end && state.phase === 'playing'
    const quiet = t < pause || (!host && s.clues.some((x) => x.by === stage.id && t - x.at < F.pauseMs))
    const preview = host && s.answer?.island === chosen ? s.answer.spot : -1
    if (preview >= 0) {
      const size = Math.min(w * 0.195, h * 0.15)
      const x = w * 0.5 + (preview - 1) * Math.min(w * 0.29, h * 0.34, 152)
      const bob = stage.reduced ? 0 : Math.sin(t * 0.003) * 3
      c.drawImage(pet, x - size * 0.5, y - size * 0.86 + bob, size, size)
    }
    const key = [s.stage, chosen, s.clues.length, quiet, can].join(':')
    if (key !== known) {
      known = key
      stage.title.textContent = waiting
        ? host
          ? 'Choose a hiding place'
          : hider.name + ' is hiding'
        : host
          ? 'Stay very still…'
          : 'Find ' + hider.name
      stage.controls.dataset.turn = String(can)
      for (const [j, b] of homes.entries()) {
        const clue = s.clues.find((c) => c.island === chosen && c.spot === j)
        b.disabled = !can || quiet || !!clue
        b.dataset.result = clue ? 'empty' : j === preview ? 'mine' : ''
        b.querySelector('i')!.innerHTML = clue ? icon('X', 24) : j === preview ? icon('Heart', 21) : ''
      }
      for (const [i, b] of tabs.entries()) {
        const hint = s.clues.find((c) => c.island === i)?.hint
        b.dataset.hint = hint || ''
      }
      hint.textContent = last
        ? 'Island ' + (last.island + 1) + ' · ' + hints[last.hint]
        : waiting
          ? host
            ? 'Pick an island, then a shelter'
            : 'Look away while your friend hides'
          : host
            ? 'Hidden on island ' + (s.answer!.island + 1) + ' · ' + label(s.answer!.spot)
            : 'Choose an island and check a shelter'
    }
    const left = Math.max(0, Math.ceil((s.end - t) / 1000))
    stage.caption(
      waiting ? 'Hide and seek' : s.attempts - s.clues.length + ' searches left',
      (host ? 'Hider' : 'Seeker') + '  ·  ' + left + 's',
      (s.end - t) / (s.end - s.start),
    )
    if (s.stage === 'late') {
      stage.finish('Time is up', 'No hiding place was chosen.')
      return
    }
    if (s.stage === 'found' || s.stage === 'escaped') {
      const found = s.stage === 'found'
      const answer = s.answer!
      const site = islands[answer.island]
      stage.finish(
        found ? hider.name + ' found!' : hider.name + ' got away',
        'Island ' + (answer.island + 1) + ' · ' + site.nick + ' · ' + label(answer.spot),
        found !== host,
        F.spots[answer.spot],
      )
    }
  })
  return stage
}
