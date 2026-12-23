import { pinHere, showAlbum } from './album'
import { design } from '../../shared/membership'
import { connectPower, powerButton } from '../power'
import { installButton, connectInstall } from '../install'
import { snapshot } from '../snapshot'
import { trailHints } from '../guide'
import '@fontsource/marcellus/latin-400.css'
import '@fontsource-variable/manrope/index.css'
import '../game.css'
import '../story.css'
import './style.css'
import { landscape, type World } from './world'
import { clamp, ground, distance, places } from './land'
import { range as R, meetup as M } from '../../shared/config'
import { active, lighting, weather, type Save } from '../../shared/life'
import { root, ui, byId, toast, modal, close, fail } from '../ui'
import { resume, now, send } from '../store'
import { icon } from '../icons'
import { note, unlock, mute, isMuted, environmentSound } from '../audio'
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
  <a class="aboutTrail" href="/about">About the game ${icon('ArrowRight', 15)}</a>
 </section>`
  byId('explore').onclick = () => {
    unlock()
    play(world, ring)
  }
}
function play(w: World, ring: ReturnType<typeof sites>, save?: Save) {
  const { state, player: p, canvas, pet } = w
  const dress = () => void pet.wear(save ? design(save, now()) : undefined)
  dress()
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
    try {
      localStorage.setItem(key, JSON.stringify({ found: [...found], best }))
    } catch {
      /* Explore even when browser storage is disabled. */
    }
  }
  let target = places.find((a) => !found.has(a.id)) || places[0]
  const companion = save && active(save)
  state.title = false
  state.yaw = arrivalYaw[0]
  state.pitch = 0.17
  pet.fox.rotation.y = -state.yaw
  function light() {
    if (!save) {
      environmentSound(w.biome, 'Clear', false)
      return
    }
    const dark = lighting(new Date())
    const climate = weather(save, now())
    environmentSound(w.biome, climate, dark > 0.7)
    w.sky.light(dark, climate === 'Showers' ? 0.73 : climate === 'Snowfall' ? 0.32 : 0)
    w.airborne.set(climate)
    w.woods.light(dark)
  }
  light()
  window.setInterval(light, 60000)
  // An invitation can be accepted while its sender is in the 3D view.
  // Only pending visits need recurring checks. Trail inputs remain local.
  let requesting = false
  async function reconcile() {
    if (!save || requesting || document.hidden || !navigator.onLine) return
    requesting = true
    try {
      const next = await resume()
      if (
        !next ||
        next.id !== save.id ||
        next.active !== save.active ||
        next.meeting ||
        next.travelling ||
        active(next)?.location !== next.id
      ) {
        location.replace('/?view=camp')
        return
      }
      if (next.revision >= save.revision) save = next
      dress()
    } catch {
      /* The next foreground check retries. */
    } finally {
      requesting = false
    }
  }
  if (save) {
    document.addEventListener('visibilitychange', () => void reconcile())
    window.addEventListener('online', () => void reconcile())
    window.setInterval(() => {
      if (save?.trip) void reconcile()
      if (save?.membership) dress()
    }, M.pollMs)
  }
  ui.innerHTML = `<div class="wHud">
 <button id="wMap" aria-label="Trail map">${icon('Map', 24)}<span><b id="wArea">Pinewatch</b><small id="wCount"></small></span></button>
 <button id="wMenu" aria-label="Field guide">${icon('BookOpen', 21)} <span>Field guide</span></button>
 <div id="bearing"><i>◆</i> <span></span></div>
 <div id="wControls">WASD &nbsp; Move &nbsp; / &nbsp; Drag &nbsp; Look &nbsp; / &nbsp; Shift &nbsp; Sprint &nbsp; / &nbsp; Space &nbsp; Jump &nbsp; / &nbsp; M &nbsp; Map</div>
 <button id="wRun"></button>
 <div id="stick">${bezel()}<i></i></div><button id="leap" aria-label="Jump">${icon('ArrowUpFromLine')}</button>
 <div id="wDiscover"></div></div>`
  const hints = trailHints()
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
  const discovered = byId('wCount'),
    noticeLabel = byId('wDiscover')
  const pointer = bearing.querySelector('i')!,
    direction = bearing.querySelector('span')!
  const caption = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text
  }
  function reset() {
    state.speed = 0
    held.clear()
    dx = dz = 0
    look = stick = -1
    joy.querySelector('i')!.style.transform = ''
  }
  function jump() {
    unlock()
    if (!state.air && p.y > 0.05 && !state.rest) {
      hints.act(2)
      velocity = R.jump
      state.air = 0.02
    }
  }
  function moveTo(id: number) {
    const place = places[id]
    if (
      distance(p.x, p.z, place.x, place.z) > R.discover &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      canvas.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' })
    }
    p.set(place.x, ground(place.x, place.z), place.z)
    state.yaw = arrivalYaw[id] ?? 0
    state.air = velocity = 0
    check = -1
    close()
  }
  const owner = save?.id || 'roam'
  function picture() {
    const place = places.find((v) => distance(v.x, v.z, p.x, p.z) < R.discover)
    void snapshot(
      w.capture,
      place?.name || area.textContent || 'Northern range',
      place ? pinHere(owner, place.id) : undefined,
    )
  }
  function map(site = target.id) {
    hints.act(3)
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
    select(site)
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
   <button id="rangeShot">Take a snapshot</button>
   <button id="viewsBook">Photo album</button>
   <button id="wTips">Show movement tips</button>
   <button id="trailSound" aria-pressed="${!isMuted()}">Sound ${isMuted() ? 'off' : 'on'}</button>
   ${powerButton()}
      ${installButton()}
   <a href="${save ? '/?view=camp&support=show' : '/about#support'}">Support Crosslings</a>
   <a href="/about">About the game</a>
   ${save ? `<a href="/?view=camp">Camp · Care, build & bridge</a>` : '<a href="/?view=camp&entry=create">Start an island</a><a href="/">Main menu</a>'}
   </div>`,
    )
    connectInstall()
    connectPower()
    byId('trailSound').onclick = () => {
      mute(!isMuted())
      byId('trailSound').textContent = 'Sound ' + (isMuted() ? 'off' : 'on')
      byId('trailSound').setAttribute('aria-pressed', String(!isMuted()))
      note(540, 760)
    }
    byId('rangeShot').onclick = picture
    byId('viewsBook').onclick = () => void showAlbum(owner, map)
    byId('wTips').onclick = () => {
      close()
      hints.again()
    }
    byId('home').onclick = () => moveTo(0)
    byId('race').onclick = startRun
  }
  function startRun() {
    hints.stop()
    moveTo(0)
    check = 0
    started = performance.now()
    toast('Pass through all six gold rings')
  }
  byId('wMenu').onclick = guide
  byId('wMap').onclick = () => map()
  run.onclick = () => {
    if (check < 0) startRun()
    else check = -1
  }
  window.addEventListener('keydown', (e) => {
    if (byId('dialog')) return
    if (!e.repeat) unlock()
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'Space') {
      e.preventDefault()
      jump()
    }
    if (e.code === 'KeyM') map()
    if (e.code === 'KeyP') {
      reset()
      picture()
    }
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
    if (Math.abs(e.clientX - ox) + Math.abs(e.clientY - oy) > 1) hints.act(1)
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
      hints.act(0)
      const yaw = state.yaw + Math.atan2(a, b)
      const delta = -yaw - pet.fox.rotation.y
      pet.fox.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 12)
      const step = dt * state.speed
      const oldX = p.x,
        oldZ = p.z
      w.barriers.move(p, Math.sin(yaw) * step, -Math.cos(yaw) * step)
      p.x = clamp(p.x, -R.edge + 3, R.edge - 3)
      p.z = clamp(p.z, -R.edge + 3, R.edge - 3)
      if (state.air < 0.43) {
        w.woods.collide(p)
        w.barriers.resolve(p)
      }
      // Shorten the stride when a wall arrests movement.
      if (dt > 0) state.speed = Math.min(state.speed, Math.hypot(p.x - oldX, p.z - oldZ) / dt)
    } else w.barriers.resolve(p, false)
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
        noticeLabel.textContent = q.name
        note(392, 440)
        note(659, 659, 0.12, 0.67)
        if (target === q) target = places.find((v) => !found.has(v.id)) || places[0]
      }
    }
    if (noticeLabel.hidden !== clock > notice) noticeLabel.hidden = clock > notice
    caption(area, nearest.name)
    caption(discovered, found.size + ' / ' + places.length + ' discovered')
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
      caption(run, check + 1 + ' / 6   ·   ' + elapsed.toFixed(1) + ' s   ×')
      if (elapsed > R.trailTime) {
        check = -1
        toast('Time up. Try the trail again.')
      } else if (distance(p.x, p.z, x, z) < R.trailWidth) {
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
                dress()
              })
              .catch(fail)
        }
      }
    } else caption(run, 'Trail run' + (best ? '  ·  ' + best.toFixed(1) + ' s' : ''))
    const angle = Math.atan2(x - p.x, p.z - z) - state.yaw
    const diff = Math.atan2(Math.sin(angle), Math.cos(angle))
    caption(
      direction,
      (diff < -0.5 ? '‹  ' : '') +
        name +
        '  ·  ' +
        Math.round(distance(x, z, p.x, p.z)) +
        ' m' +
        (diff > 0.5 ? '  ›' : ''),
    )
    const offset = 'translateX(' + Number(clamp(diff * 80, -72, 72).toFixed(1)) + 'px)'
    if (pointer.style.transform !== offset) pointer.style.transform = offset
  })
}
