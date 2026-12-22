import { Application, Graphics } from 'pixi.js'
import { Actor } from './creature'
import { mascot } from '../shared/genes'
import { chirp } from './audio'
import QRCode from 'qrcode'
import { bridge as B } from '../shared/config'
import {
  edges,
  deadline,
  position,
  seam,
  nearest,
  type Room,
  type XY,
  type Edge,
} from '../shared/bridge'
import { watchMotion, wakeDuringVisit } from './sensors'
import { Connection, newCode } from './connection'
import '@fontsource-variable/nunito'
import './lab.css'

export async function bridgeLab() {
  const code = new URLSearchParams(location.search).get('bridge')?.toUpperCase() || newCode()
  const id = sessionStorage.getItem('bridge-test-id') || crypto.randomUUID()
  sessionStorage.setItem('bridge-test-id', id)
  const url = new URL(location.href)
  url.searchParams.set('bridge', code)
  history.replaceState(null, '', url)
  const el = document.getElementById('game')!
  el.innerHTML = `<section class="lab">
    <header><b>Crosslings</b><span>Bridge test</span></header>
    <div id="prompt" role="status"></div>
    <div id="invite"><img alt="Bridge QR"><strong></strong><small>Scan with a second phone</small><button id="copy">Copy link</button></div>
    <div id="edges">${edges.map((e) => `<button data-edge="${e}">${e}</button>`).join('')}</div>
    <footer>
      <button id="cross">Walk across</button>
      <button id="lift">Raise bridge</button>
      <button id="motion">Enable motion</button>
      <button id="again">Re-pair</button>
      <small id="count"></small>
    </footer></section>`
  const get = (name: string) => el.querySelector<HTMLElement>('#' + name)!
  const app = new Application()
  await app.init({
    resizeTo: window,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(devicePixelRatio, 2),
    autoDensity: true,
    preference: 'webgl',
  })
  el.querySelector('section')!.prepend(app.canvas)
  const planks = new Graphics(),
    shadow = new Graphics()
  const actor = new Actor(mascot, 235)
  const ball = actor.sprite
  ball.scale.set(136 / 235)
  app.stage.addChild(planks, shadow, ball)
  shadow.ellipse(0, 0, 36, 8).fill({ color: 0x112e38, alpha: 0.32 })
  get('invite').querySelector('img')!.src = await QRCode.toDataURL(url.href, { margin: 2, width: 320 })
  get('invite').querySelector('strong')!.textContent = code
  get('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href)
      get('copy').textContent = 'Copied'
    } catch {
      get('copy').textContent = url.href
    }
  }
  wakeDuringVisit()
  let room: Room | undefined,
    err = 'Connecting…'
  const conn = new Connection(
    code,
    id,
    (r) => (room = r),
    (s) => (err = s),
  )
  let down: XY | undefined
  const pair = (edge: Edge) =>
    conn.send({ type: room?.swipe && room.swipe.id !== id ? 'enter' : 'exit', edge })
  app.canvas.onpointerdown = (e) => {
    down = { x: e.clientX, y: e.clientY }
    app.canvas.setPointerCapture(e.pointerId)
  }
  app.canvas.onpointerup = (e) => {
    if (!down) return
    const to = { x: e.clientX, y: e.clientY },
      from = down
    down = undefined
    if (Math.hypot(from.x - to.x, from.y - to.y) < B.swipeLength) return
    const p = room?.swipe?.id && room.swipe.id !== id ? from : to
    const w = innerWidth,
      h = innerHeight
    if (Math.min(p.x / w, 1 - p.x / w, p.y / h, 1 - p.y / h) < B.edgeZone) pair(nearest(p, w, h))
  }
  el.querySelectorAll<HTMLButtonElement>('[data-edge]').forEach(
    (b) => (b.onclick = () => pair(b.dataset.edge as Edge)),
  )
  get('cross').onclick = () => {
    chirp(mascot)
    conn.send({ type: 'cross' })
  }
  get('again').onclick = () => conn.send({ type: 'reset' })
  get('lift').onclick = () =>
    conn.send({ type: room?.peers.find((p) => p.id === id)?.end ? 'lower' : 'raise' })
  let cancel: (() => void) | undefined
  get('motion').onclick = async () => {
    if (cancel) {
      cancel()
      cancel = undefined
      get('motion').textContent = 'Enable motion'
      return
    }
    try {
      cancel = await watchMotion((raised) => conn.send({ type: raised ? 'raise' : 'lower' }))
      get('motion').textContent = 'Motion on'
    } catch {
      get('motion').textContent = 'Use Raise bridge'
    }
  }
  const set = (key: string, v: string) => {
    if (get(key).textContent !== v) get(key).textContent = v
  }
  app.ticker.add(() => {
    const r = room,
      now = conn.now(),
      w = app.screen.width,
      h = app.screen.height
    const link = r?.links[0],
      alone = !r || r.peers.length < 2
    get('invite').hidden = !alone
    get('edges').hidden = alone || !!link
    get('cross').hidden = !link || r?.here !== id || !!r?.walk
    for (const name of ['lift', 'again', 'motion']) get(name).hidden = !link
    const left = r ? Math.min(...r.peers.map(deadline)) - now : Infinity
    set('lift', r?.peers.find((p) => p.id === id)?.end ? 'Lower bridge' : 'Raise bridge')
    set('count', r ? r.trips + ' crossings' : '')
    set(
      'prompt',
      err ||
        (alone
          ? 'Invite a friend'
          : !link
            ? r?.swipe
              ? r.swipe.id === id
                ? 'Continue on the other screen'
                : 'Swipe in from the touching edge'
              : 'Swipe out or tap a joining edge'
            : left < Infinity
              ? 'Bridge breaks in ' + Math.max(0, Math.ceil(left / 1000)) + 's'
              : r?.walk
                ? 'Crossing…'
                : r?.here === id
                  ? 'Ready to cross'
                  : 'Waiting for a visitor'),
    )
    planks.clear()
    if (link) {
      const edge = link.a === id ? link.out : link.into,
        tip = seam(edge, w, h)
      const length = Math.hypot(w / 2 - tip.x, h / 2 - tip.y)
      planks.position.set(w / 2 + (left < Infinity ? Math.sin(now * 0.06) * 4 : 0), h / 2)
      planks.rotation = Math.atan2(tip.y - h / 2, tip.x - w / 2)
      for (let x = 0; x < length; x += 22)
        planks.roundRect(x, -49, 20, 98, 4).fill(x % 44 ? 0xc48553 : 0xe7ae6b)
    }
    const p = r && !alone ? position(r, id, now, w, h) : null
    ball.visible = shadow.visible = !!p
    if (p) {
      const tip = link ? seam(link.a === id ? link.out : link.into, w, h) : { x: 0, y: 0 }
      const sign = r?.walk?.from === id ? 1 : -1
      const dx = sign * Math.sign(tip.x - w / 2),
        dy = sign * Math.sign(tip.y - h / 2)
      shadow.position.set(p.x, p.y + 42)
      ball.position.set(p.x, p.y + 42)
      actor.render({
        time: now / 1000,
        step: p.walking ? (p.phase * (dx ? w : h) * 244) / 136 : undefined,
        dx: p.walking ? dx : 0,
        dy: p.walking ? dy : 0,
      })
    }
  })
}
