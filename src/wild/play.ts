import '@fontsource/marcellus/latin-400.css'
import '@fontsource-variable/manrope/index.css'
import '../game.css'
import '../story.css'
import './style.css'
import { landscape, type World } from './world'
import { clamp, ground, distance, places } from './land'
import { range as R } from '../../shared/config'
import { active, lighting, weather, type Save } from '../../shared/life'
import { root, ui, byId, toast, modal, close, fail } from '../ui'
import { resume, now, send } from '../store'
import { icon } from '../icons'
import { note, unlock } from '../audio'
import { sites, arrivalYaw } from './sites'
import { crest } from '../logo'

// The engraved marks stay on the fixed bezel while the thumbpiece moves.
function bezel() {
  const ticks = Array.from({ length: 40 }, (_, i) => {
    const major = i % 10 === 0
    const path = major ? 'M0-39l3-7h-6Z' : i % 5 === 0 ? 'M0-46v5' : 'M0-46v2'
    return `<path transform="rotate(${9 * i})" d="${path}" fill="${major ? 'currentColor' : 'none'}"/>`
  }).join('')
  return `<svg aria-hidden="true" class="bezel" viewBox="-50 -50 100 100" stroke="currentColor" fill="none">
    <circle r="48.5" opacity=".63"/><circle r="36" opacity=".18"/>${ticks}
 </svg>`
}

export async function start() {
  root.classList.add('wild')
  ui.id = 'ui'
  root.append(ui)
  ui.innerHTML = '<div class="loading">C R O S S L I N G S</div>'
  const save = await resume().catch((e) => {
    fail(e)
    return undefined
  })
  const pet = save && active(save)
  if (save && (!pet || save.meeting || save.travelling || pet.location !== save.id)) {
    location.replace('/?view=camp')
    return
  }
  const world = await landscape(root, pet?.genes, save?.biome)
  const ring = sites(world)
  ring.visible = false
  if (save) {
    play(world, ring, save)
    return
  }
  ui.innerHTML = `<section class="wIntro">
  <div class="wHeading">
    <div class="wTag">${crest('range-gold')} Pinewatch &nbsp; / &nbsp; The northern range</div>
    <h1>Crosslings</h1>
    <button id="explore">Explore now ${icon('ArrowRight')}</button>
    <a href="/?view=camp&entry=create">Start a new island</a>
    <a href="/?view=camp&entry=recover">Recover island</a>
  </div>
  <div class="wTag wBottom">${icon('Footprints', 17)} Free roam &nbsp; · &nbsp; No account needed</div>
 </section>`
  byId('explore').onclick = () => {
    unlock()
    play(world, ring)
  }
}
function play(w: World, ring: ReturnType<typeof sites>, save?: Save) {
  const { state, player: p, canvas, pet } = w
  const key = 'crosslings-range-1-' + (save?.id || 'roam')
  let found = new Set<number>([0]),
    best = 0
  try {
    const record = JSON.parse(localStorage.getItem(key) || '{}')
    if (Array.isArray(record.found))
      found = new Set([0, ...record.found.filter((n: number) => !!places[n])])
    best = Number(record.best) || 0
  } catch {
    /* Missing local trail records do not affect the island. */
  }
  function persist() {
    localStorage.setItem(key, JSON.stringify({ found: [...found], best }))
  }
  let target = places.find((a) => !found.has(a.id)) || places[0]
  const companion = save && active(save)
  state.title = false
  state.yaw = arrivalYaw[0]
  state.pitch = 0.17
  pet.fox.rotation.y = -state.yaw
  function light() {
    if (!save) return
    const dark = lighting(new Date())
    const climate = weather(save, now())
    w.sky.light(dark, climate === 'Showers' ? 0.73 : climate === 'Snowfall' ? 0.32 : 0)
    w.airborne.set(climate)
    w.woods.light(dark)
  }
  light()
  window.setInterval(light, 60000)
  ui.innerHTML = `<div class="wHud">
 <button id="wMap" aria-label="Trail map">${icon('Map', 24)}<span><b id="wArea">Pinewatch</b><small id="wCount"></small></span></button>
 <button id="wMenu" aria-label="Field guide">${icon('BookOpen', 21)} <span>Field guide</span></button>
 <div id="bearing"><i>◆</i> <span></span></div>
 <div id="wControls">WASD &nbsp; Move &nbsp; / &nbsp; Drag &nbsp; Look &nbsp; / &nbsp; Shift &nbsp; Sprint &nbsp; / &nbsp; Space &nbsp; Jump &nbsp; / &nbsp; M &nbsp; Map</div>
 <button id="wRun"></button>
 <div id="stick">${bezel()}<i></i></div><button id="leap" aria-label="Jump">${icon('ArrowUpFromLine')}</button>
 <div id="wDiscover"></div></div>`
  const held = new Set<string>()
  let dx = 0,
    dz = 0,
    look = -1,
    stick = -1,
    ox = 0,
    oy = 0,
    velocity = 0,
    clock = 0,
    check = -1,
    started = 0,
    notice = 0
  const run = byId('wRun'),
    bearing = byId('bearing'),
    area = byId('wArea'),
    joy = byId('stick')
  function reset() {
    held.clear()
    dx = dz = 0
    look = stick = -1
    joy.querySelector('i')!.style.transform = ''
  }
  function jump() {
    if (!state.air && p.y > 0.05 && !state.rest) {
      velocity = R.jump
      state.air = 0.02
    }
  }
  function moveTo(id: number) {
    const place = places[id]
    p.set(place.x, ground(place.x, place.z), place.z)
    state.yaw = arrivalYaw[id] ?? 0
    state.air = velocity = 0
    check = -1
    close()
  }
  function map() {
    reset()
    modal(
      'Northern range',
      `<div id="atlas"><img src="/wild/${w.biome === 'Range' ? 'atlas' : 'charts/' + w.biome.toLowerCase()}.webp" width="1280" height="1280" alt="" draggable="false">
  ${places.map((q) => `<button class="${found.has(q.id) ? 'seen' : ''}" title="${q.name}" aria-label="${q.name}" data-site="${q.id}" style="left:${50 + q.x / 20.48}%;top:${50 + q.z / 20.48}%">${q.id + 1}</button>`).join('')}
  <i style="left:${50 + p.x / 20.48}%;top:${50 + p.z / 20.48}%"></i></div>
  <div id="place"></div>`,
      'wAtlas',
    )
    function select(id: number) {
      const atlas = byId('atlas')
      atlas.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false')
      atlas.querySelector('[data-site="' + id + '"]')?.setAttribute('aria-pressed', 'true')
      const q = places[id]
      byId('place').innerHTML =
        `<b>${id + 1}. ${q.name}</b> &nbsp; ${Math.round(distance(p.x, p.z, q.x, q.z))} m<p>${q.story}</p>
    <button id="track">Set waypoint</button>${found.has(id) ? '<button id="travel">Travel here</button>' : ''}`
      byId('track').onclick = () => {
        target = q
        check = -1
        close()
      }
      if (found.has(id)) byId('travel').onclick = () => moveTo(id)
    }
    select(target.id)
    document
      .querySelectorAll<HTMLButtonElement>('[data-site]')
      .forEach((b) => (b.onclick = () => select(Number(b.dataset.site))))
  }
  function guide() {
    reset()
    modal(
      companion ? companion.name + ' · ' + save!.biome : 'Field guide',
      `
   <p>Find all ${places.length} landmarks. Follow the diamond or choose a destination on the map. Discovered places unlock fast travel.</p>
   <p>Walk with WASD or the left stick. Drag the view to turn. Hold Shift or push the stick to the edge to sprint. Press Space to jump. Swim across the lake to reach the keep.</p>
   <p>Race through the six gold rings from Pinewatch to Stag Point. ${best ? 'Best time ' + best.toFixed(1) + ' s.' : ''}</p>
   <div class="wLinks"><button id="home">Return to Pinewatch</button>
   <button id="race">Start trail run</button>
   ${save ? `<a href="/?view=camp">Camp · Care, build & bridge</a>` : '<a href="/?view=camp&entry=create">Start an island</a><a href="/">Main menu</a>'}
   </div>`,
    )
    byId('home').onclick = () => moveTo(0)
    byId('race').onclick = startRun
  }
  function startRun() {
    moveTo(0)
    check = 0
    started = performance.now()
    toast('Pass through all six gold rings')
  }
  byId('wMenu').onclick = guide
  byId('wMap').onclick = map
  run.onclick = () => {
    if (check < 0) startRun()
    else check = -1
  }
  window.addEventListener('keydown', (e) => {
    if (byId('dialog')) return
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'Space') {
      e.preventDefault()
      jump()
    }
    if (e.code === 'KeyM') map()
    if (e.code === 'Escape') guide()
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  window.addEventListener('blur', reset)
  canvas.onpointerdown = (e) => {
    if (look !== -1) return
    look = e.pointerId
    ox = e.clientX
    oy = e.clientY
    canvas.setPointerCapture(look)
    unlock()
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== look) return
    state.yaw += (e.clientX - ox) * 0.005
    state.pitch = clamp(state.pitch + (e.clientY - oy) * 0.004, -0.44, 0.92)
    ox = e.clientX
    oy = e.clientY
  }
  canvas.onlostpointercapture = () => (look = -1)
  canvas.onwheel = (e) => {
    state.zoom = clamp(state.zoom + e.deltaY * 0.004, 2.3, 9)
  }
  const steer = (e: PointerEvent) => {
    if (e.pointerId !== stick) return
    const box = joy.getBoundingClientRect()
    dx = (e.clientX - box.left - box.width * 0.5) / 40
    dz = (box.top + box.height * 0.5 - e.clientY) / 40
    const l = Math.max(1, Math.hypot(dx, dz))
    dx /= l
    dz /= l
    joy.querySelector('i')!.style.transform = 'translate(' + dx * 37 + 'px,' + -dz * 37 + 'px)'
  }
  joy.onpointerdown = (e) => {
    stick = e.pointerId
    joy.setPointerCapture(stick)
    steer(e)
    unlock()
  }
  joy.onpointermove = steer
  joy.onlostpointercapture = () => {
    stick = -1
    dx = dz = 0
    joy.querySelector('i')!.style.transform = ''
  }
  byId('leap').onpointerdown = jump
  const down = (k: string) => Number(held.has(k))
  w.update((dt) => {
    if (byId('dialog')) return
    clock += dt
    state.yaw += (down('ArrowRight') - down('ArrowLeft')) * dt * 1.84
    const a = dx + down('KeyD') - down('KeyA'),
      b = dz + down('KeyW') - down('KeyS') + down('ArrowUp') - down('ArrowDown')
    const len = Math.hypot(a, b),
      water = ground(p.x, p.z) < -0.54
    state.speed =
      len < 0.08
        ? 0
        : Math.min(1, len) *
          (water
            ? R.swim
            : down('ShiftLeft') || down('ShiftRight') || Math.hypot(dx, dz) > 0.86
              ? R.sprint
              : R.walk)
    if (state.speed > 0) {
      const yaw = state.yaw + Math.atan2(a, b)
      const delta = -yaw - pet.fox.rotation.y
      pet.fox.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 12)
      const step = dt * state.speed
      p.x = clamp(p.x + Math.sin(yaw) * step, -R.edge + 3, R.edge - 3)
      p.z = clamp(p.z - Math.cos(yaw) * step, -R.edge + 3, R.edge - 3)
      if (state.air < 0.43) w.woods.collide(p)
    }
    velocity -= R.gravity * dt
    state.air = Math.max(0, state.air + velocity * dt)
    if (!state.air) velocity = 0
    p.y = Math.max(-0.51, ground(p.x, p.z)) + state.air
    let nearest = places[0],
      near = Infinity
    for (const q of places) {
      const d = distance(p.x, p.z, q.x, q.z)
      if (d < near) {
        nearest = q
        near = d
      }
      if (d < R.discover && !found.has(q.id)) {
        found.add(q.id)
        persist()
        notice = clock + 3.5
        byId('wDiscover').textContent = q.name
        note(392, 440)
        note(659, 659, 0.12, 0.67)
        if (target === q) target = places.find((v) => !found.has(v.id)) || places[0]
      }
    }
    byId('wDiscover').hidden = clock > notice
    area.textContent = nearest.name
    byId('wCount').textContent = found.size + ' / ' + places.length + ' discovered'
    let x: number = target.x,
      z: number = target.z,
      name: string = target.name
    ring.visible = check >= 0
    if (check >= 0) {
      const elapsed = (performance.now() - started) / 1000
      ;[x, z] = R.run[check]
      ring.position.set(x, ground(x, z) + 1.28, z)
      ring.rotation.y = check === 0 ? 0 : 0.75
      name = 'Gate ' + (check + 1)
      run.textContent = check + 1 + ' / 6   ·   ' + elapsed.toFixed(1) + ' s   ×'
      if (elapsed > R.trailTime) {
        check = -1
        toast('Time up. Try the trail again.')
      } else if (distance(p.x, p.z, x, z) < 2.1) {
        note(330 + check * 60, 440 + check * 60)
        if (++check === R.run.length) {
          check = -1
          best = best ? Math.min(best, elapsed) : elapsed
          persist()
          toast('Trail complete · ' + elapsed.toFixed(1) + ' s', 3600)
          if (save)
            void send(save, { type: 'play' })
              .then((s) => {
                save = s
              })
              .catch(fail)
        }
      }
    } else run.textContent = 'Trail run' + (best ? '  ·  ' + best.toFixed(1) + ' s' : '')
    const angle = Math.atan2(x - p.x, p.z - z) - state.yaw
    const diff = Math.atan2(Math.sin(angle), Math.cos(angle))
    bearing.querySelector('span')!.textContent =
      (diff < -0.5 ? '‹  ' : '') +
      name +
      '  ·  ' +
      Math.round(distance(x, z, p.x, p.z)) +
      ' m' +
      (diff > 0.5 ? '  ›' : '')
    bearing.querySelector('i')!.style.transform = 'translateX(' + clamp(diff * 80, -72, 72) + 'px)'
  })
}
