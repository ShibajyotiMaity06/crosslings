import './step/style.css'
import { W } from '../shared/config'
import {
  addMark,
  distance,
  encounter,
  gait,
  hunterHP,
  loop,
  move,
  origin,
  pack,
  replay,
  rest,
  type Trail,
} from '../shared/step'
import { validName } from '../shared/party'
import type { Action } from '../shared/duel'
import { isMuted, mute, unlock, footfall } from './audio'
import { world, darkness, type View } from './step/world'
import { navigation } from './step/navigation'
import { read, save, fresh } from './step/save'
import { party } from './step/party'
import { combat } from './step/combat'
import { $, button, icon, esc, start, hud, sound, distanceText, duration } from './step/ui'

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/reconnect.js').catch(() => {})
const root = $('game')
root.insertAdjacentHTML(
  'beforeend',
  '<div id="ui"></div><div id="overlay"></div><div id="toast" role="status"></div><div id="fight"></div>',
)
const existing = read(),
  data = existing ?? fresh(),
  p = data.p
const view: View = {
  preview: true,
  mode: 'solo',
  peers: [],
  yaw: 0,
  pitch: 0.29,
  zoom: 5.9,
  prints: data.prints,
}
let timer = 0,
  lastSave = 0,
  prev = performance.now(),
  started = 0,
  foot = 0,
  record: Trail | undefined,
  ghost: Trail | undefined
let ghostIndex = 1,
  ghostFinish = 0,
  run = false,
  snapshot = false,
  changed = false,
  ready = false,
  wake = false,
  low = p.hp < W.tired
function note(msg: string) {
  $('toast').textContent = msg
  clearTimeout(timer)
  timer = window.setTimeout(() => ($('toast').textContent = ''), 3200)
}
function persist() {
  if (ready && !view.preview && !save(data))
    note('Browser storage is full or blocked. Progress will only last this session.')
}
function close() {
  $('overlay').className = ''
  $('overlay').replaceChildren()
}
function panel(title: string, body: string) {
  nav.clear()
  $('overlay').className = 'active'
  $('overlay').innerHTML =
    '<article class="panel"><header><h2>' +
    esc(title) +
    '</h2>' +
    button('close', 'X', 'Close', true) +
    '</header>' +
    body +
    '</article>'
}
function preview() {
  $('ui').innerHTML = start(p, !!existing && !changed)
  $('name').oninput = (e) => {
    p.name = (e.target as HTMLInputElement).value
  }
}
preview()
const w = await world(root).catch((error) => {
  $('arrival').textContent = 'Wildstep needs WebGL 2. Enable graphics acceleration and reload.'
  throw error
})
const nav = navigation(note, (zone, first) => {
  if (!zone) {
    if (view.mode === 'nearby') social.leave()
    return
  }
  if (view.mode === 'nearby') {
    p.seed = parseInt(zone, 36) % 32749
    social.connect('nearby', zone)
    return
  }
  if (first && view.mode === 'solo') {
    const seed = parseInt(zone, 36) % 32749
    if (seed !== p.seed) {
      p.seed = seed
      view.prints = data.prints = []
    }
    note('GPS ready · local terrain selected')
  }
})
const fight = combat(p, view, (m) => social.send(m), note, persist)
const social = party(p, view, { panel, close, note, duel: fight.sync, ghost: raceGhost, photo: camera })
let drag: { x: number; y: number } | null = null
w.canvas.onpointerdown = (e) => {
  drag = { x: e.clientX, y: e.clientY }
  w.canvas.setPointerCapture(e.pointerId)
}
w.canvas.onpointermove = (e) => {
  if (!drag) return
  view.yaw -= (e.clientX - drag.x) * 0.006
  if (!view.preview)
    view.pitch = Math.max(-0.16, Math.min(1.18, view.pitch + (e.clientY - drag.y) * 0.004))
  drag = { x: e.clientX, y: e.clientY }
}
w.canvas.onlostpointercapture = () => (drag = null)
w.canvas.onwheel = (e) => {
  if (!view.preview) view.zoom = Math.min(15, Math.max(2.1, view.zoom + e.deltaY * 0.006))
}
function play() {
  if (!validName(p.name)) {
    note('Use 2–16 letters, digits, _ or -. Start with a letter.')
    $('name').focus()
    return
  }
  nav.clear()
  view.preview = false
  view.yaw = 0
  if (!['packing', 'sleeping'].includes(p.phase)) {
    p.stopped = Date.now()
    p.prompted = false
  }
  $('ui').innerHTML = hud(p)
  nav.attach()
  persist()
  note('Drag to look · joystick or WASD to move')
}
function settings() {
  panel(
    'Trail settings',
    `<div class="actions">${sound()}${button('screen', 'Expand', 'Full screen')}${button('profile', 'PawPrint', 'Companion')}</div>
 <p>Drag to look around. Use WASD, arrow keys or the joystick to walk. Hold Shift or tap the footprints to run. Scroll to zoom.</p>
 <p>Solo progress saves on this device. Your phone can stay indoors, or you can enable GPS in the trail bar.</p>
 <div class="actions">${button('home', 'Compass', 'Change starting point')}${button('close', 'Play', 'Resume')}</div>`,
  )
}
function gps() {
  panel(
    'Walking with GPS',
    `<p>GPS uses your movement and area to shape the terrain. One metre on foot moves you about 1.8 metres on the trail. Raw coordinates stay in this tab. Nearby sharing is a separate choice.</p>
 <p>Keep the page open and watch your surroundings. GPS stops when this tab is hidden.</p>
 ${nav.gps ? '<p>' + (nav.zone ? 'Location active' : 'Waiting for a fix') + '</p><div class="actions">' + button('off', 'Pause', 'Stop GPS') + button('motion', 'Footprints', nav.motion ? 'Steps on' : 'Add step assistance') + '</div>' : '<button class="gold" data-do="on">Enable GPS</button>'}`,
  )
}
function profile() {
  panel(
    W.pets[p.animal],
    `<p>${esc(p.name)} · ${W.avatars[p.avatar]} avatar · ${p.won} hunter victories · ${p.crowns} heart badges</p><div class="row">Distance <b>${distanceText(p.distance)}</b></div>` +
      [
        ['Feathered wings', p.distance, W.wings, 'm'],
        ['Lantern glow', p.night, W.light, 'night m'],
        ['Wildflowers', p.nature, W.blooms, 'green seconds'],
        ['Trail scarf', p.visited.length, W.scarf, 'areas'],
        ['Silver coat', p.visited.length, W.coat, 'areas'],
      ]
        .map(
          ([title, a, b, unit]) =>
            '<div class="row">' +
            title +
            '<b>' +
            (a >= b ? 'Unlocked' : Math.floor(+a) + ' / ' + b + ' ' + unit) +
            '</b></div>',
        )
        .join('') +
      `<small>Green time counts travel through groves, forests and meadows. Your avatar steps in for battles.</small>`,
  )
}
function camp() {
  if (p.phase === 'packing') return note('Packing · ' + duration(p.ready - Date.now()))
  if (p.phase === 'sleeping')
    panel(
      'Shall we explore?',
      `<p>Camp restores 2 HP per hour. Packing the tent and satchel takes one minute.</p><div class="actions">${button('pack', 'Backpack', 'Yes, pack up')}${button('stay', 'Moon', 'Keep resting')}</div>`,
    )
  else
    panel(
      'Set up camp and rest?',
      `<p>Recover 2 HP per hour, including while you’re away. You’ll need one minute to pack before setting out again.</p><div class="actions">${button('rest', 'TentTree', 'Set up camp')}${button('stay', 'Footprints', 'Keep exploring')}</div>`,
    )
}
function trails() {
  panel(
    'Trail runs',
    `<p>Record a loop of at least ${W.loop} trail metres. Return within ${W.home} m of where you started to save it.</p>` +
      (record
        ? '<div class="actions">' +
          button('finish', 'Flag', 'Save loop') +
          button('cancel', 'X', 'Discard') +
          '</div>'
        : ghost
          ? button('cancel', 'X', 'Stop replay')
          : button('record', 'Footprints', 'Record a loop')) +
      '<h3>Saved loops</h3>' +
      data.routes
        .map(
          (t, i) =>
            `<div class="row">${distanceText(t.length)} · ${duration(t.points.at(-1)!.ms)}${button('ghost-' + i, 'Play', 'Race')}${view.mode !== 'solo' ? button('share-' + i, 'Send', 'Share', true) : ''}</div>`,
        )
        .join('') +
      (data.routes.length ? '' : '<small>No loops yet</small>'),
  )
}
function raceGhost(t: Trail) {
  if (!t || p.phase === 'packing' || p.phase === 'sleeping') return note('Pack up before racing.')
  record = undefined
  ghost = t
  ghostIndex = 1
  ghostFinish = 0
  started = Date.now()
  p.x = t.points[0].x
  p.z = t.points[0].z
  p.seed = t.seed
  close()
  note('Follow the blue ghost')
}
function camera() {
  close()
  nav.clear()
  snapshot = true
  $('ui').innerHTML = `<section><div class="tools">${button('back', 'X', 'Close', true)}</div>
 <div class="zoom">${button('plus', 'Plus', 'Zoom in', true)}${button('minus', 'Minus', 'Zoom out', true)}</div>
 <div class="shutter">${button('capture', 'Download', 'Save photo')}${['duo', 'group'].includes(view.mode) ? button('polaroid', 'Image', 'Share') : ''}</div></section>`
}
function snap(share: boolean) {
  if (share) {
    const c = document.createElement('canvas'),
      ratio = w.canvas.width / w.canvas.height
    c.width = Math.round(Math.min(550, 550 * ratio))
    c.height = Math.round(c.width / ratio)
    c.getContext('2d')!.drawImage(w.canvas, 0, 0, c.width, c.height)
    let quality = 0.8,
      url = c.toDataURL('image/jpeg', quality)
    while (url.length > 84000 && quality > 0.15) {
      quality -= 0.1
      url = c.toDataURL('image/jpeg', quality)
    }
    social.send({ kind: 'photo', body: url })
    return
  }
  w.canvas.toBlob((blob) => {
    if (!blob) return note('Photo unavailable')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'Wildstep-' + Date.now() + '.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 15000)
  })
}
function action(a: string) {
  unlock()
  const now = Date.now(),
    id = Number(a.split('-')[1])
  if (a === 'sound') {
    mute(!isMuted())
    if ($('sound')) $('sound').innerHTML = sound()
    else settings()
    return
  }
  if (a === 'screen') {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.documentElement.requestFullscreen)
      void document.documentElement.requestFullscreen().catch(() => note('Full screen unavailable'))
    else note('Use Add to Home Screen for full screen.')
    return
  }
  if (view.preview) {
    if (a === 'enter') {
      play()
      return
    }
    if (a.startsWith('spawn-')) {
      if (p.phase === 'sleeping' || p.phase === 'packing')
        return note('Resume your journey and pack camp before changing trails.')
      Object.assign(p, origin(id), { spawn: id, seed: 0 })
      view.yaw = 0
      changed = true
    }
    if (a.startsWith('pet-')) p.animal = id
    if (a.startsWith('avatar-')) p.avatar = id
    preview()
    return
  }
  if (a.startsWith('act-')) return fight.action(a.slice(4) as Action)
  if (a === 'close') {
    close()
    return
  }
  if (a === 'options') settings()
  else if (a === 'profile') profile()
  else if (a === 'home') {
    if (p.phase === 'packing' || p.phase === 'sleeping') return note('Pack up before changing location.')
    nav.stop()
    social.leave()
    close()
    persist()
    view.preview = true
    view.ghost = ghost = record = undefined
    view.yaw = 0
    preview()
  } else if (a === 'photo') camera()
  else if (a === 'plus' || a === 'minus')
    view.zoom = Math.max(2, Math.min(16, view.zoom + (a === 'plus' ? -1 : 1)))
  else if (a === 'back') {
    snapshot = false
    $('ui').innerHTML = hud(p)
    nav.attach()
  } else if (a === 'capture' || a === 'polaroid') snap(a === 'polaroid')
  else if (a === 'run') {
    run = !run
    $('ui').querySelector('.run button')?.classList.toggle('activeBtn', run)
    note(run ? 'Running' : 'Walking')
  } else if (a === 'gps') gps()
  else if (a === 'on') {
    close()
    nav.start()
  } else if (a === 'off') {
    if (view.mode === 'nearby') social.leave()
    nav.stop()
    close()
  } else if (a === 'motion') {
    void nav.pedometer()
    close()
  } else if (a === 'nearby') {
    if (!nav.zone) return gps()
    social.connect('nearby', nav.zone)
  } else if (a === 'camp') camp()
  else if (a === 'rest' || a === 'pack' || a === 'stay') {
    if (a === 'rest') {
      rest(p, now)
      p.yaw = 2.39
      view.yaw = 0
      wake = false
    }
    if (a === 'pack') {
      pack(p, now)
      wake = false
    }
    p.prompted = true
    close()
    persist()
  } else if (a === 'trails') trails()
  else if (a === 'record') {
    if (p.phase === 'sleeping' || p.phase === 'packing') return note('Pack before setting out.')
    started = now
    record = { by: p.name, points: [], length: 0, seed: p.seed }
    addMark(record, p, 0)
    close()
  } else if (a === 'finish' && record) {
    if (!loop(record, p)) return note('Keep walking and return to the start of the loop.')
    data.routes = [record, ...data.routes].slice(0, W.maxRoutes)
    record = undefined
    persist()
    trails()
  } else if (a === 'cancel') {
    view.ghost = record = ghost = undefined
    close()
  } else if (a.startsWith('ghost-')) raceGhost(data.routes[id])
  else if (a.startsWith('share-') && a !== 'share-photo')
    social.send({ kind: 'route', trail: data.routes[id] })
  else if (a === 'monster' && encounter(p, view.mode, now))
    panel(
      'Call your Friend',
      `<p>A spear hunter has found the trail. Your ${W.avatars[p.avatar].toLowerCase()} avatar will fight with your current HP against ${hunterHP(p.won)} HP. Damage carries over. Block twice to charge a counter.</p><button class="gold" data-do="summon">Call your Friend</button>`,
    )
  else if (a === 'summon' && encounter(p, view.mode, now)) {
    close()
    fight.hunt()
  } else social.action(a)
}
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement
  if (el === $('overlay')) return close()
  const a = el.closest<HTMLElement>('[data-do]')?.dataset.do
  if (a) action(a)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (snapshot) action('back')
    else close()
  }
  if (fight.active && /^[1-5]$/.test(e.key))
    fight.action((['punch', 'kick', 'roll', 'block', 'counter'] as const)[Number(e.key) - 1])
})
function safePause() {
  nav.clear()
  nav.stop()
  if (view.mode === 'nearby') social.leave()
  persist()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) safePause()
  prev = performance.now()
})
addEventListener('pagehide', safePause)
function html(id: string, markup: string) {
  const el = $(id)
  if (el.dataset.val === markup) return
  el.dataset.val = markup
  el.innerHTML = markup
}
function refresh(now: number, b: number, race: string) {
  const ctx: string[] = []
  if (p.phase === 'sleeping')
    ctx.push('<div>Sleeping · +2 HP / hour <button data-do="camp">Pack up</button></div>')
  else if (p.phase === 'packing') ctx.push('<div>Packing camp · ' + duration(p.ready - now) + '</div>')
  else if (p.phase === 'idle' && !p.prompted && now - p.stopped > W.idle)
    ctx.push(
      '<div>Set up camp and rest? <button data-do="rest">Yes</button> <button data-do="stay">No</button></div>',
    )
  if (encounter(p, view.mode, now)) ctx.push(button('monster', 'Swords', 'Fight Monster'))
  if (social.invite)
    ctx.push(
      '<div>' +
        esc(social.invite) +
        ' · Spar? <button data-do="accept">Yes</button><button data-do="decline">No</button></div>',
    )
  html('context', ctx.join(''))
  html('place', icon(darkness() > 0.5 ? 'Moon' : 'Sun') + W.names[b])
  html('value', String(Math.ceil(p.hp)))
  ;($('hp') as HTMLMeterElement).value = p.hp
  html('state', p.phase)
  html(
    'info',
    race ||
      (record
        ? 'Loop · ' +
          duration(now - started) +
          ' · ' +
          distanceText(distance(record.points[0], p)) +
          ' to start'
        : ghost
          ? 'Ghost · ' +
            duration(now - started) +
            ' / ' +
            duration(ghost.points.at(-1)!.ms) +
            ' · ' +
            Math.floor((100 * ghostIndex) / ghost.points.length) +
            '%'
          : (nav.gps ? 'GPS · ' : '') + distanceText(p.distance) + ' · ' + view.mode),
  )
  html(
    'labels',
    view.peers
      .map((q) => {
        const pos = w.project(q)
        return pos
          ? '<button class="label" data-do="hello-' +
              q.name +
              '" style="left:' +
              Math.round(pos.x) +
              'px;top:' +
              Math.round(pos.z) +
              'px">' +
              q.name +
              ' <span>' +
              q.phase +
              '</span></button>'
          : ''
      })
      .join(''),
  )
}
function frame(stamp: number) {
  requestAnimationFrame(frame)
  if (document.hidden) return
  const now = Date.now(),
    dt = Math.min(0.35, Math.max(0, (stamp - prev) / 1000))
  prev = stamp
  const sec = stamp * 0.001
  if (view.preview) {
    w.draw(p, view, sec, dt)
    return
  }
  const race = social.frame(now, dt)
  if (fight.active) {
    fight.frame(now)
    return
  }
  if (snapshot) {
    w.draw(p, view, sec, dt)
    return
  }
  const input = nav.input(view.yaw, run, now, dt),
    biome = w.land.biome(p.x, p.z)
  if (p.phase === 'sleeping') {
    if (gait(input.speed) !== 'idle' && !wake && !$('overlay').className) {
      camp()
      wake = true
    }
    if (gait(input.speed) === 'idle') wake = false
  }
  if ($('overlay').className) input.speed = 0
  const d = move(
    p,
    input,
    input.speed,
    input.seconds ?? dt,
    now,
    darkness() > 0.55,
    [0, 4, 5, 6, 7].includes(biome),
  )
  if (p.hp <= W.tired && !low) note('Your companion is tired. Rest at camp.')
  low = p.hp <= W.tired
  if (d > 0) {
    foot += d
    if (foot >= W.step) {
      foot = 0
      footfall(w.land.height(p.x, p.z) < 0.05)
      data.prints.push({ x: p.x, z: p.z, yaw: p.yaw })
      if (data.prints.length > W.prints) data.prints.shift()
    }
    if (record) addMark(record, p, now - started)
  }
  if (ghost) {
    view.ghost = replay(ghost, now - started)
    const target = ghost.points[ghostIndex],
      finishTime = ghost.points.at(-1)!.ms
    if (target && distance(p, target) < (ghostIndex === ghost.points.length - 1 ? 1.95 : 3.45)) {
      ghostIndex++
      if (ghostIndex === ghost.points.length) ghostFinish = now - started
    }
    if (ghostFinish) {
      const delta = (ghostFinish - finishTime) / 1000
      note(
        'Loop ' +
          duration(ghostFinish) +
          ' · ' +
          Math.abs(delta).toFixed(1) +
          ' s ' +
          (delta <= 0 ? 'ahead' : 'behind'),
      )
      ghost = undefined
      view.ghost = undefined
    }
  }
  view.prints = social.prints.length ? data.prints.concat(social.prints) : data.prints
  const b = w.draw(p, view, sec, dt)
  refresh(now, b, race)
  if (now - lastSave > 3500) {
    lastSave = now
    persist()
  }
}
w.draw(p, view, 0, 0)
ready = true
$('arrival').remove()
requestAnimationFrame(frame)
if (import.meta.env.DEV && new URLSearchParams(location.search).has('studio')) {
  Object.assign(window, { w, p, view, draw: () => w.draw(p, view, 2, 0.2) })
  $('ui').style.display = 'none'
}
