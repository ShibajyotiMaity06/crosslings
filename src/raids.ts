import { raid as R } from '../shared/config'
import { attempts, lootLabel, type Move, type Loot, type Chase } from '../shared/raid'
import { stage } from '../shared/life'
import { now } from './store'
import { ui, byId, modal, close, scene, toast, art } from './ui'
import { icon } from './icons'
import type { Visits } from './visits'
import { note } from './audio'
import './raids.css'

const caption: Record<Move, string> = {
  dodge: 'Dodge',
  tackle: 'Tackle',
  coconut: 'Coconut',
  wind: 'Wind',
  shake: 'Shake',
}
export class Raids {
  private run?: Chase
  private flashAt = 0
  private stopSensor?: () => void
  private stopMic?: () => void
  private lastTick = 0
  constructor(private visit: Visits) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stopMic?.()
    })
  }
  get self() {
    return this.visit.s.id
  }
  get enabled() {
    return this.visit.room?.raiders?.includes(this.self)
  }
  switch() {
    const enabled = this.enabled
    if (enabled) {
      this.visit.send({ type: 'raidSwitch', enabled: false })
      close()
      return
    }
    modal(
      'Allow raids?',
      `<p>Young and adult visitors can take one berry, up to ten shells or a flower garland. Both islands must opt in. There are three attempts per pair each day.</p>
      <p>Visit a friend, then tap their name to raid. Defend with coconuts, wind or a tackle. Your fence slows a thief and a trap gives the first hit.</p>
      <p>Raising a bridge risks stranding your own friend too. Raids turn off when you leave the meetup.</p>
      <button class="gold" id="allowRaids">Allow raids</button>`,
      'meetDialog',
    )
    byId('allowRaids').onclick = () => {
      this.visit.send({ type: 'raidSwitch', enabled: true })
      close()
      toast('Raids on for this meetup')
    }
  }
  choose(id: string) {
    const s = this.visit.s,
      p = this.visit.game.petData
    const left = R.perPair - attempts(s, id, now())
    const reason = !this.enabled
      ? 'Turn on raids in Bridge first.'
      : !this.visit.room?.raiders?.includes(id)
        ? 'Your friend needs to opt in too.'
        : stage(p, now()) === 'Baby'
          ? 'Babies can visit. Raids unlock on day two.'
          : p.location !== id
            ? 'Visit this island before taking loot.'
            : left <= 0
              ? 'All three daily raids played.'
              : ''
    modal(
      'A quick getaway',
      reason
        ? `<p>${reason}</p>`
        : `<p>Choose one thing. Run home automatically and tap Dodge to avoid hits. Four hits make you drop it.</p>
      <div class="stack">
      <button class="soft" data-loot="berries">${art('berries', '', 'miniArt')} One berry</button>
      <button class="soft" data-loot="shells">${art('shells', '', 'miniArt')} Up to ten shells</button>
      <button class="soft" data-loot="decoration">${icon('Flower2')} A flower garland</button>
      <small>${left} of ${R.perPair} attempts left today</small></div>`,
      'meetDialog',
    )
    document.querySelectorAll<HTMLButtonElement>('[data-loot]').forEach(
      (b) =>
        (b.onclick = () => {
          this.visit.send({ type: 'steal', to: id, kind: b.dataset.loot as Loot })
          close()
        }),
    )
  }
  move(move: Move) {
    if (!this.run || this.time() < (this.run.ready[move] || 0)) return
    this.visit.send({ type: 'defend', move })
  }
  private time() {
    return this.visit.socket?.now() ?? now()
  }
  tap() {
    if (!this.run) return false
    this.move(this.run.host === this.self ? (this.run.trapped ? 'shake' : 'coconut') : 'dodge')
    return true
  }
  reset() {
    this.stopSensor?.()
    this.stopMic?.()
    this.stopSensor = this.stopMic = undefined
    this.run = undefined
    ui.classList.remove('raidActive')
    byId('chase')?.remove()
    byId('parcel')?.remove()
    byId('defenseFx')?.remove()
  }
  update() {
    const c = this.visit.room?.raids?.find((x) => x.owner === this.self || x.host === this.self)
    if (!c) {
      if (this.run) {
        this.reset()
        const last = this.visit.s.postcards?.[0]
        if (last) toast(last.message)
      }
      return
    }
    const host = c.host === this.self
    if (!this.run || !!this.run.trapped !== !!c.trapped || !byId('chase')) {
      this.reset()
      close()
      ui.classList.add('raidActive')
      const moves: Move[] = c.trapped
        ? host
          ? ['shake']
          : []
        : host
          ? ['coconut', 'wind', 'tackle']
          : ['dodge']
      const extra = host
        ? c.trapped
          ? `<button id="tilt">${icon('Smartphone', 17)} Tilt</button>`
          : `<button id="blow" aria-label="Blow for wind">${icon('Mic', 18)} Blow</button>`
        : ''
      ui.insertAdjacentHTML(
        'beforeend',
        `
        <section id="chase"><b>${c.trapped ? 'Caught at the bridge' : host ? 'Protect your island!' : 'Run home!'} <span id="chaseClock"></span></b>
        <small>${lootLabel(c.kind, c.amount)} · <span id="damage"></span></small>
        <div>${moves.map((m) => `<button data-move="${m}">${caption[m]}</button>`).join('')}${extra}</div>
        <small id="chaseHint">${c.trapped ? (host ? 'Tilt or shake to recover the loot.' : 'Waiting for the loot to fall.') : host ? 'Tap the ground to drop a coconut.' : 'Time a dodge just before a hit.'}</small>
        </section>
        <div id="parcel">${c.kind === 'decoration' ? icon('Flower2', 29) : art(c.kind)}</div><div id="defenseFx"></div>`,
      )
      ui.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(
        (b) => (b.onclick = () => this.move(b.dataset.move as Move)),
      )
      if (byId('blow')) byId('blow').onclick = () => void this.blow()
      if (byId('tilt')) byId('tilt').onclick = () => void this.tilt()
      note(240, 580, 0, 0.24)
    }
    this.run = c
    if (c.effect && c.effect.at !== this.flashAt) {
      this.flashAt = c.effect.at
      const { miss, move } = c.effect
      byId('chaseHint').textContent = miss
        ? 'Dodged!'
        : move === 'dodge'
          ? 'Dodge active'
          : caption[move] + ' hit!'
      const fx = byId('defenseFx')
      fx.className = move
      fx.innerHTML =
        move === 'coconut'
          ? '<i></i>'
          : icon(
              move === 'wind'
                ? 'Wind'
                : move === 'tackle'
                  ? 'Footprints'
                  : move === 'dodge'
                    ? 'ShieldCheck'
                    : 'Sparkles',
              41,
            )
      fx.animate(
        [
          {
            opacity: 1,
            transform:
              move === 'coconut'
                ? 'translateY(-160px)'
                : move === 'wind'
                  ? 'translateX(-95px)'
                  : 'scale(.35)',
          },
          { opacity: 1, transform: 'translateY(0)', offset: 0.7 },
          { opacity: 0, transform: 'scale(1.45)' },
        ],
        450,
      )
      if (move === 'tackle' && host) this.visit.game.field.react('play', 0.56)
      if (move === 'shake')
        scene.app.canvas.animate(
          [{ transform: 'rotate(-1.5deg)' }, { transform: 'rotate(1deg)' }, { transform: 'none' }],
          220,
        )
      note(miss ? 560 : 310, miss ? 930 : 120, 0, 0.21)
    }
    this.lastTick = 0
  }
  frame(t: number) {
    const c = this.run
    if (!c || !byId('chase')) return
    const actor =
      c.owner === this.self ? this.visit.game.field.companion : this.visit.stage.actors.get(c.owner)
    const bag = byId('parcel'),
      fx = byId('defenseFx')
    const pos = actor?.holder
    bag.hidden = !pos?.visible
    if (pos?.visible) {
      const x = scene.cx + scene.scale * pos.x,
        y = scene.cy + scene.scale * (pos.y - 96 * pos.scale.x)
      bag.style.left = x + 24 + 'px'
      bag.style.top = y + 13 + 'px'
      fx.style.left = x + 'px'
      fx.style.top = y + 'px'
      bag.classList.toggle('guard', t < c.dodgeUntil)
    }
    if (t - this.lastTick < 75) return
    this.lastTick = t
    byId('chaseClock').textContent = Math.max(0, ((c.trapped || c.end) - t) / 1000).toFixed(1) + 's'
    byId('damage').textContent =
      c.hits + ' / ' + R.dropAt + ' hits' + (t < c.dodgeUntil ? ' · Shield' : '')
    ui.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) => {
      const m = b.dataset.move as Move,
        remaining = Math.ceil(((c.ready[m] || 0) - t) / 1000)
      b.disabled = remaining > 0
      b.textContent = caption[m] + (remaining > 0 ? ' ' + remaining : '')
    })
  }
  private hint(text: string) {
    if (byId('chaseHint')) byId('chaseHint').textContent = text
  }
  async blow() {
    if (this.stopMic) return
    const started = this.run?.start
    let audio: AudioContext | undefined,
      stream: MediaStream | undefined,
      raf = 0
    const stop = () => {
      stream?.getTracks().forEach((tr) => tr.stop())
      if (audio && audio.state !== 'closed') void audio.close()
      cancelAnimationFrame(raf)
      this.stopMic = undefined
    }
    this.stopMic = stop
    try {
      audio = new AudioContext()
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      if (
        document.hidden ||
        this.stopMic !== stop ||
        !this.run ||
        this.run.start !== started ||
        this.run.trapped
      )
        return stop()
      const meter = audio.createAnalyser()
      meter.fftSize = 512
      audio.createMediaStreamSource(stream).connect(meter)
      const data = new Uint8Array(meter.fftSize),
        until = performance.now() + R.listenMs
      this.hint('Blow gently now · audio stays here')
      const listen = () => {
        meter.getByteTimeDomainData(data)
        const power = Math.sqrt(data.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / data.length)
        if (power > R.blowThreshold) {
          this.move('wind')
          stop()
        } else if (performance.now() > until) {
          stop()
          this.hint('Tap Wind or try blowing again.')
        } else raf = requestAnimationFrame(listen)
      }
      listen()
    } catch {
      stop()
      this.hint('Mic unavailable. Tap Wind instead.')
    }
  }
  async tilt() {
    if (this.stopSensor) return
    const start = this.run?.start
    try {
      const sensor = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>
      }
      if (!sensor || (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted'))
        throw Error()
      if (!this.run?.trapped || start !== this.run.start) return
      let last = 0
      const motion = (e: DeviceMotionEvent) => {
        const g = e.accelerationIncludingGravity,
          a = e.acceleration
        if (performance.now() - last < R.cooldown.shake + 90) return
        if (
          Math.hypot(g?.x || 0, g?.y || 0) > R.tiltThreshold ||
          Math.hypot(a?.x || 0, a?.y || 0, a?.z || 0) > R.shakeThreshold
        ) {
          last = performance.now()
          this.move('shake')
        }
      }
      window.addEventListener('devicemotion', motion)
      this.stopSensor = () => window.removeEventListener('devicemotion', motion)
      this.hint('Tilt gently or tap Shake.')
    } catch {
      this.hint('Motion unavailable. Tap Shake instead.')
    }
  }
}
