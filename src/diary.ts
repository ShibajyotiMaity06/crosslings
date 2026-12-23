import { disposition, growth, dreams } from '../shared/memory'
import { personalities } from '../shared/genes'
import { memories } from '../shared/config'
import type { Pet } from '../shared/life'
import { portrait } from './creature'
import { modal, scene, byId, ui, escapeText } from './ui'
import { now } from './store'
import { icon } from './icons'
import './diary.css'

export function diary(p: Pet, thread?: import('../shared/config').Thread) {
  const diary = p.memory
  const habits = Object.entries(growth(diary)).filter(([, n]) => n > 0)
  const upset = Object.values(diary?.grudges || {}).filter((g) => g.until > now())
  modal(
    p.name + '’s diary',
    `<div class="petBio"><div id="diaryFace"></div><div><b>${personalities[disposition(p)]}</b><small>${habits.length ? 'Growing ' + habits.map(([k]) => k).join(', ') : 'My habits shape how I grow.'}</small></div></div>
 ${upset.map((g) => `<p>I’m still upset with ${escapeText(g.name)}. Sharing a berry would help.</p>`).join('')}
 <div class="messages">${diary?.events.map((e) => `<article><small>${new Date(e.at).toLocaleString()}</small><p>${escapeText(e.text)}</p></article>`).join('') || '<p>My first memories begin when we play together.</p>'}</div>`,
  )
  byId('diaryFace').append(
    portrait(p.genes, 250, { time: -1, native: p.native, thread, changes: growth(diary) }),
  )
}
let key = ''
export function nightReplay(p: Pet) {
  const t = now(),
    events = scene.dark > 0.72 && p.sleeping && !p.hidden ? dreams(p, t) : []
  if (!events.length) {
    byId('dream')?.remove()
    key = ''
    return
  }
  const event = events[Math.floor(t / memories.nightCycleMs) % events.length]
  const id = p.id + event.at + event.kind
  if (key === id && byId('dream')) return
  key = id
  byId('dream')?.remove()
  const cue =
    event.kind === 'feed' || event.kind === 'help'
      ? 'Utensils'
      : event.kind === 'play'
        ? 'Gamepad2'
        : event.kind === 'nap'
          ? 'Moon'
          : event.kind === 'raid' || event.kind === 'defend'
            ? 'ShieldCheck'
            : 'Heart'
  ui.insertAdjacentHTML(
    'beforeend',
    `<aside id="dream"><span></span>${icon(cue, 24)}<b>${escapeText(event.text)}</b></aside>`,
  )
  byId('dream')
    .querySelector('span')!
    .append(
      portrait(p.genes, 140, {
        time: -1,
        native: p.native,
        mood: event.kind === 'nap' ? 'sleep' : event.kind === 'robbed' ? 'sulk' : 'happy',
      }),
    )
}
