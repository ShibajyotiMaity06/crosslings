import { lostButton, rescue } from './rescue'
import { lessons } from './lessons'
import { seek } from './seek'
import { race } from './race'
import { football } from './football'
import type { Island } from './isle'
import { underway, lineups, type Party, type Kind } from '../shared/games'
import { festival as F } from '../shared/config'
import { weekend, nextHollow } from '../shared/hollow'
import { modal, byId, close, tapLink, art, toast, escapeText } from './ui'
import { now } from './store'
import { icon } from './icons'
import { Arena } from './arena'
import { battle } from './hollow'
import { note } from './audio'
import './games.css'

const titles: Record<Kind, string> = {
  hollow: 'The Hollow',
  football: 'Table football',
  race: 'Windrush sprint',
  hide: 'Hide and seek',
  rescue: 'The lost egg',
}
export class Games {
  arena?: Arena
  private last = ''
  constructor(readonly game: Island) {
    this.attach()
  }
  get id() {
    return this.game.save.id
  }
  get visits() {
    return this.game.visits
  }
  get party() {
    const p = this.visits.room?.party
    return p?.seats.includes(this.id) ? p : undefined
  }
  attach() {
    if (!byId('activities')) {
      byId('side').insertAdjacentHTML(
        'beforeend',
        '<button aria-label="Island games" title="Island games" class="round tile" id="activities">' +
          icon('Sparkles') +
          '</button>',
      )
      tapLink(byId('activities'), () => this.open())
    }
    byId('activities').classList.toggle(
      'invited',
      underway(this.party) ||
        !!this.visits.room?.strays?.some((e) => e.a === this.id || e.b === this.id),
    )
  }
  hub() {
    this.game.guide?.games()
    const live = weekend(now())
    const d = modal(
      'Island games',
      `
      <button class="festivalPoster" id="hollowGame"><span><small>${live ? 'Weekend challenge' : 'Practice available'}</small><b>The Hollow</b>Solo or 3–4 screens</span>${art('hollow')}</button>
      <div id="activitiesMenu" class="stack">
      ${lostButton(this.game)}
      <button class="soft gameTile" id="footballGame">${icon('Flag')} <span>Table football<small>Two screens · First to ${F.football.goals}</small></span>${icon('ChevronRight', 17)}</button>
      <button class="soft gameTile" id="raceGame">${icon('Footprints')} <span>Windrush sprint<small>2–5 screens · Race across the table</small></span>${icon('ChevronRight', 17)}</button>
      <button class="soft gameTile" id="hideGame">${icon('Search')} <span>Hide and seek<small>2–5 screens · Follow the trail</small></span>${icon('ChevronRight', 17)}</button>
      <button class="soft gameTile" id="tricksGame">${icon('Wind')} <span>Teach tricks<small>Solo · Spin and come</small></span>${icon('ChevronRight', 17)}</button>
      </div>
      <small class="relicLine">${art('moonstone')} ${this.game.save.relics || 0} moonstone relics</small>`,
      'activitiesDialog',
    )
    tapLink(byId('hollowGame'), () => this.detail('hollow'))
    tapLink(byId('footballGame'), () => this.detail('football'))
    tapLink(byId('raceGame'), () => this.detail('race'))
    tapLink(byId('hideGame'), () => this.detail('hide'))
    tapLink(byId('tricksGame'), () => lessons(this.game))
    tapLink(byId('rescueGame'), () => this.detail('rescue'))
    return d
  }
  teamLabel(seats: string[]) {
    return seats
      .map((id) => escapeText(this.visits.room?.members.find((v) => v.id === id)?.nick || 'Friend'))
      .join(' · ')
  }
  detail(k: Kind) {
    const lines = this.visits.room ? lineups(this.visits.room, this.id, k) : []
    const hollow = k === 'hollow'
    const [min, max]: readonly [number, number] = F.teams[k]
    const team = min === max ? String(min) : min + '–' + max
    const solo = hollow && !this.game.save.meeting
    const next = new Date(nextHollow(now())).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })
    const d = modal(
      titles[k],
      `
      ${
        hollow
          ? `<div class="hollowArt">${art('hollow')}</div>
      <p>Tap the moonstone when it turns gold. Match all three pulses. On a bridge, hit every screen within two seconds.</p>
      <p>${weekend(now()) ? 'Win a moonstone this weekend. Losing costs nothing.' : 'Practice now. Relics return ' + next + ' at midnight UTC.'}</p>`
          : ''
      }
      ${k === 'rescue' ? '<p>A lost egg washes ashore on a new bridge. Both players tap to warm it. Keep it warm together for ' + F.rescue.warm / 1000 + ' seconds to release the hatchling and record its portrait.</p>' : ''}
      ${k === 'hide' ? '<p>The host hides on one of the islands. Everyone else works together. Choose an island, then check a hiding place. Each clue brings you closer.</p>' : ''}
      ${k === 'race' ? '<p>Line up the phones. All creatures run automatically. Tap Stride as the marker crosses gold to pull ahead. First across the last screen wins.</p>' : ''}
      ${k === 'football' ? '<p>Place two phones end to end. Choose a numbered lane to serve. Tap the incoming lane as it flashes gold to block and return the ball.</p>' : ''}
      <div class="stack">
      ${solo ? '<button class="gold" id="soloHollow">' + (weekend(now()) ? 'Face the Hollow' : 'Practice solo') + '</button>' : ''}
      ${lines.map((s, i) => `<button class="soft tableInvite" data-line="${i}">Invite ${s.length} players <small>${this.teamLabel(s)}</small></button>`).join('')}
      ${lines.length ? '' : `<button class="soft" id="findTable">${icon('Smartphone', 19)} Bridge ${team} screens</button>`}
      </div><div id="error" role="alert"></div>`,
      'gamesDialog',
    )
    if (solo)
      tapLink(byId('soloHollow'), async () => {
        if (await this.game.do({ type: 'awaken' })) this.arena = battle(this.game, true)
        else if (byId('error'))
          byId('error').textContent = byId('toast')?.textContent || 'Check your connection.'
      })
    if (!lines.length) tapLink(byId('findTable'), () => this.visits.open())
    d.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((b, i) =>
      tapLink(b, () => {
        this.visits.send({ type: 'inviteGame', kind: k, seats: lines[i] })
      }),
    )
  }
  open() {
    const p = this.party
    if (!p || !underway(p)) {
      this.hub()
      return
    }
    if (p.phase === 'waiting') this.lobby(p)
    else this.start(p)
  }
  lobby(p: Party) {
    const ready = p.ready.includes(this.id)
    const who = escapeText(this.visits.room?.members.find((v) => v.id === p.host)?.nick || 'A friend')
    modal(
      titles[p.kind],
      `<p>${ready ? 'Waiting for friends' : who + ' invited you to play'} · ${p.ready.length} / ${p.seats.length}</p>
       <div class="tableSeats">${p.seats.map((s, i) => '<span>' + icon(p.ready.includes(s) ? 'Check' : 'Clock3', 17) + (i + 1) + ' · ' + this.teamLabel([s]) + '</span>').join('')}</div>
       <div class="stack">
       ${ready ? '' : '<button class="gold" id="joinGame">Ready to play</button>'}
       <button id="skipGame" class="soft">${ready ? 'Cancel game' : 'Decline'}</button></div><div id="error" role="alert"></div>`,
      'gamesDialog gamesLobby',
    )
    if (!ready) tapLink(byId('joinGame'), () => this.visits.send({ type: 'joinGame', match: p.id }))
    tapLink(byId('skipGame'), () => this.visits.send({ type: 'quitGame', match: p.id }))
  }
  start(p: Party) {
    if (this.arena?.match === p.id && this.arena.playing) return
    if (p.kind === 'rescue') this.arena = rescue(this.game, p)
    if (p.kind === 'hide') this.arena = seek(this.game, p)
    if (p.kind === 'race') this.arena = race(this.game, p)
    if (p.kind === 'football') this.arena = football(this.game, p)
    if (p.kind === 'hollow') this.arena = battle(this.game, false)
  }
  sync() {
    this.attach()
    const p = this.party
    const key = p ? [p.id, p.phase, p.ready.length].join('/') : ''
    if (key === this.last) return
    this.last = key
    const dialog = byId('dialog')
    if (p?.phase === 'waiting') {
      if (
        !dialog ||
        dialog.classList.contains('gamesDialog') ||
        dialog.classList.contains('meetDialog')
      ) {
        if (!p.ready.includes(this.id)) note(528, 793)
        this.lobby(p)
      } else toast('A friend invited you. Tap the sparkling star.')
    } else if (p?.phase === 'playing') this.start(p)
    else if (dialog?.classList.contains('gamesLobby')) {
      close()
      toast('The invitation closed.')
    }
  }
}
