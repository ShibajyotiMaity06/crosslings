import { day, almanac as A } from '../shared/config'
import { season, fruitLeft } from '../shared/seasons'
import { type Save } from '../shared/life'
import type { Island } from './isle'
import { art, modal, byId, tapLink, close, scene, toast } from './ui'
import { icon } from './icons'
import { now } from './store'
import { note } from './audio'
import './almanac.css'

export function pageButton(s: Save) {
  const current = season(now())
  const count = Object.keys(s.yearbook?.pages || {}).length
  return (
    '<button class="soft full" id="yearbook">' +
    icon('Leaf', 17) +
    ' Seasonal pages · ' +
    count +
    ' / ' +
    A.colors.length +
    '<span>' +
    current.name +
    '</span>' +
    icon('ChevronRight', 16) +
    '</button>'
  )
}
export function almanac(game: Island, selected = season(now()).index) {
  const t = now(),
    s = game.save,
    current = season(t)
  const seasonInfo = A.colors[selected],
    live = current.index === selected
  const page = s.yearbook?.pages[selected]
  const fruit = fruitLeft(s, t)
  const free = s.yearbook?.last !== Math.floor(t / day)
  const end = new Date(current.end).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  const d = modal(
    'Island almanac',
    `
   <div class="seasonTabs" role="group" aria-label="Seasonal pages">${A.colors
     .map(
       (v, i) =>
         '<button data-page="' +
         i +
         '" aria-label="' +
         v.name +
         '" aria-pressed="' +
         (i === selected) +
         '">' +
         icon((['Snowflake', 'Flower2', 'Sun', 'Leaf'] as const)[i], 20) +
         (i === current.index ? '<span>Now</span>' : '') +
         '</button>',
     )
     .join('')}</div>
   <div class="seasonArt c${selected}">
    <div><small>${live ? 'Day ' + current.number + ' of ' + A.length / day : page ? 'Field notes' : 'To discover'}</small>
      <h3>${seasonInfo.name}</h3><b>${seasonInfo.crop}</b></div>
    ${art(seasonInfo.asset, seasonInfo.crop)}
   </div>
   <div class="fieldNotes">
    ${live ? '<p>' + game.field.weather + ' · ' + (scene.dark > 0.7 ? 'Night' : 'Day') + ' on ' + s.biome + ' island</p>' : ''}
    <p>${seasonInfo.text}</p>
    <small>${seasonInfo.climate}${page?.weather !== undefined ? ' · Observed' : ''} · Picked ${page?.picked || 0} · Fed ${page?.shared || 0}</small>
   </div>
   ${
     live
       ? `<div class="stack">
    <button id="pickFruit" class="${free ? 'gold' : 'soft'}" ${free ? '' : 'disabled'}>${icon('Sprout', 19)} ${free ? 'Pick ' + current.crop.toLowerCase() : 'Picked today'}</button>
    ${fruit ? '<button id="giveFruit" class="soft">' + icon('Utensils', 18) + ' Feed ' + game.petData.name + ' · ' + fruit + ' left</button>' : ''}
    <small>New fruit daily at midnight UTC. The next season starts ${end}. Use fresh fruit before then.</small></div>`
       : '<button class="soft full" id="today">' +
         icon('CloudSun') +
         ' Return to ' +
         current.name +
         '</button>'
   }
   <div id="error" role="alert"></div>`,
    'almanac',
  )
  d.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((b, i) =>
    tapLink(b, () => almanac(game, i)),
  )
  if (!live) {
    tapLink(byId('today'), () => almanac(game))
    return
  }
  const collect = async (type: 'pickFruit' | 'giveFruit') => {
    const b = byId<HTMLButtonElement>(type)
    b.disabled = true
    const ok = await game.do({ type, cycle: current.cycle })
    if (!ok) {
      if (d.open) {
        byId('error').textContent = byId('toast')?.textContent || 'Wait a moment before trying again.'
        b.disabled = false
      }
      return
    }
    if (type === 'pickFruit') {
      note(492, 763, 0, 0.24)
      if (d.open) almanac(game)
    } else {
      if (d.open) close()
      game.field.feed(current.asset)
      toast(current.crop + ' · Food +' + A.feeds + ' · Friendship +' + A.friendship)
    }
  }
  if (free) tapLink(byId('pickFruit'), () => void collect('pickFruit'))
  if (fruit) tapLink(byId('giveFruit'), () => void collect('giveFruit'))
}
