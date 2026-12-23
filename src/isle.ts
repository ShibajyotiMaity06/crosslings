import { privacy, recoveryCode } from './safety'
import { support } from './support'
import { design } from '../shared/membership'
import { connectPower, powerButton } from './power'
import { installButton, connectInstall } from './install'
import { campFrame, snapshot } from './snapshot'
import { FirstSteps } from './guide'
import { almanac } from './almanac'
import { day } from '../shared/config'
import { lessons } from './lessons'
import { Games } from './games'
import {
  type Save,
  type Action,
  active,
  age,
  stage,
  readMeters,
  weather,
  lighting,
  canBuild,
  settle,
} from '../shared/life'
import { type Resource, type Building, resources, buildings, needs, rules as R } from '../shared/config'
import { diary, nightReplay } from './diary'
import { disposition, growth } from '../shared/memory'
import { personalities } from '../shared/genes'
import { Field } from './field'
import { Visits } from './visits'
import { Journal } from './journal'
import { portrait } from './creature'
import { icon, type Icon } from './icons'
import { clickSound, ui, scene, toast, modal, close, byId, art, tapLink, label, fail } from './ui'
import { now, send, Conflict } from './store'
import { environmentSound, isMuted, mute, note, chirp, unlock } from './audio'
import './hud.css'

const meters: Icon[] = ['Utensils', 'Moon', 'Gamepad2', 'Heart']
const desc: Record<Building, string> = {
  nest: 'A snug bed for faster naps.',
  pond: 'A quiet place to splash.',
  garden: 'Two extra berries per harvest.',
  fence: 'A little wooden boundary.',
  trap: 'A soft net beside the path.',
  watchtower: 'A lookout over the sea.',
  toys: 'Extra fun when you play ball.',
}
function toolbar(action: string, title: string, i: Icon) {
  return `<button class="tool ${action}" id="${action}"><span>${icon(i, 28)}</span><b>${title}</b></button>`
}
export class Island {
  field: Field
  visits: Visits
  journal: Journal
  games: Games
  guide: FirstSteps
  busy = false
  private lastClock = ''
  constructor(public save: Save) {
    settle(save, now())
    this.field = new Field(save)
    const f = this.field
    f.onGather = (k) => void this.gather(k)
    f.onPet = () => this.pet()
    f.onRelative = (id) => this.journal.open('Friends', id)
    f.onPlot = (k) => this.plot(k)
    f.onPlay = () => void this.rewardPlay()
    f.onClock = () => this.clock()
    this.hud()
    this.clock()
    this.visits = new Visits(this)
    this.journal = new Journal(this)
    this.games = new Games(this)
    this.guide = new FirstSteps(this)
    const link = new URL(location.href)
    if (link.searchParams.has('support') && !link.hash) {
      const back = link.searchParams.get('support')
      link.searchParams.delete('support')
      history.replaceState(null, '', link)
      void support(this, back === 'check' || back === 'back')
    }
    // Reconcile interrupted saves after a signal drop or a long app switch.
    let leftAt = 0
    const refresh = () => {
      if (navigator.onLine && !this.visits.socket) void this.visits.reload()
    }
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) leftAt = performance.now()
      else if (performance.now() - leftAt > 5000) refresh()
    })
  }
  get petData() {
    return active(this.save)!
  }
  hud() {
    const p = this.petData
    ui.innerHTML = `<div class="hud">
      <header class="head">
        <button id="profile" class="tile" aria-label="${p.name}’s needs">
          <div id="avatar"></div><div class="identity"><b>${p.name}</b><span id="age"></span>
          <div class="miniNeeds">${needs.map((n, i) => `<div class="meter m${i}">${icon(meters[i], 14)}<i><u id="bar${i}"></u></i></div>`).join('')}</div></div>
        </button>
        <div class="stock tile">${resources.map((k) => `<button class="item" data-stock="${k}" aria-label="${label(k)}">${art(k)}<b id="stock-${k}">${this.save.stock[k]}</b></button>`).join('')}</div>
        <div class="utils">
          <button id="weather" class="round tile" aria-label="Island weather"></button>
          <button id="options" class="round tile" aria-label="Options">${icon('Settings')}</button>
        </div>
      </header>
      <div class="side" id="side"></div>
      <div class="dock">
        <button id="checkVisit" hidden>${icon('RefreshCw', 21)}<span><b></b><small>Check for return</small></span></button>
        ${toolbar('feed', 'Feed', 'Utensils')}
        ${toolbar('play', 'Play', 'Gamepad2')}
        ${toolbar('sleep', p.sleeping ? 'Wake' : 'Nap', p.sleeping ? 'Sun' : 'Moon')}
        ${toolbar('build', 'Build', 'Hammer')}
        ${toolbar('bridge', 'Bridge', 'UsersRound')}
      </div></div>`
    tapLink(byId('profile'), () => this.profile())
    tapLink(byId('weather'), () => this.weather())
    tapLink(byId('options'), () => this.options())
    tapLink(byId('feed'), () => void this.feed())
    tapLink(byId('build'), () => this.build())
    tapLink(byId('sleep'), () => void this.sleep())
    tapLink(byId('play'), () => this.play())
    tapLink(byId('bridge'), () => this.bridge())
    const check = byId<HTMLButtonElement>('checkVisit')
    tapLink(check, () => {
      check.disabled = true
      void this.visits
        .reload()
        .then((s) => {
          if (!s) return
          if (this.petData.visit?.guestAt === undefined) toast(this.petData.name + ' is home!')
          else toast('Still visiting ' + this.petData.visit.nick + '.')
        })
        .finally(() => {
          check.disabled = false
        })
    })
    ui.querySelectorAll<HTMLButtonElement>('[data-stock]').forEach((b) =>
      tapLink(b, () => {
        const k = b.dataset.stock as Resource
        const [x, y] = R.spots[k]
        this.field.burst({ x, y })
        toast(
          'Tap the sparkling ' +
            (k === 'berries'
              ? 'berry bush'
              : k === 'wood'
                ? 'logs'
                : k === 'stone'
                  ? 'rocks'
                  : 'shell') +
            ' to collect.',
        )
      }),
    )
    this.field.camera.attach()
    this.lastClock = ''
    this.clock()
  }
  clock() {
    this.journal?.check()
    this.guide?.frame()
    const s = this.save,
      t = now(),
      p = this.petData
    const wasHidden = p.hidden
    if (wasHidden || readMeters(p, t, s.built).Food <= R.sulkAt) {
      settle(s, t)
      if (p.hidden !== wasHidden) this.field.refresh(s)
    }
    const m = readMeters(p, t, s.built)
    this.field.weather = weather(s, t)
    byId('weather').classList.toggle('harvest', s.yearbook?.last !== Math.floor(t / day))
    scene.dark = lighting(new Date())
    environmentSound(s.biome, this.field.weather, scene.dark > 0.7)
    nightReplay(p)
    if (this.field.weather === 'Showers') scene.dark = Math.max(scene.dark, 0.22)
    const id = [
      p.id,
      design(s, t),
      p.visit?.guestAt,
      age(p, t),
      p.hidden,
      p.sleeping,
      this.field.weather,
      scene.dark > 0.7,
      ...needs.map((k) => Math.round(m[k])),
    ].join(':')
    if (this.lastClock !== id) {
      this.lastClock = id
      const face = byId('avatar')
      const thread = design(s, t)
      const look = p.id + '-' + (thread || '')
      if (face.dataset.look !== look) {
        face.dataset.look = look
        face.replaceChildren(
          portrait(p.genes, 152, { time: -1, native: p.native, changes: growth(p.memory), thread }),
        )
      }
      const check = byId('checkVisit')
      check.hidden = p.visit?.guestAt === undefined
      check.parentElement!.classList.toggle('visiting', !check.hidden)
      if (!check.hidden) check.querySelector('b')!.textContent = p.name + ' is away'
      byId('age').textContent =
        (p.hidden ? 'Hiding' : p.sleeping ? 'Napping' : stage(p, t)) + ' · Day ' + age(p, t)
      needs.forEach((n, i) => {
        byId('bar' + i).style.width = m[n] + '%'
      })
      byId('weather').innerHTML = icon(
        this.field.weather === 'Diamond dust' || this.field.weather === 'Snowfall'
          ? 'Snowflake'
          : this.field.weather === 'Showers'
            ? 'CloudRain'
            : scene.dark > 0.7
              ? 'Moon'
              : this.field.weather === 'Breezy'
                ? 'CloudSun'
                : 'Sun',
        26,
      )
      if (p.hidden)
        toast(
          p.trustAt
            ? 'A little patience. Your friend will peek out soon.'
            : 'Your friend is hiding. Try offering food.',
        )
    }
    if (byId('longBar0'))
      needs.forEach((n, i) => {
        byId('longBar' + i).style.width = m[n] + '%'
        byId('value' + i).textContent = String(Math.round(m[n]))
      })
  }
  update(s: Save) {
    const changed = s.active !== this.save.active
    if (s.id !== this.save.id || s.revision < this.save.revision) return
    this.save = s
    if (changed) {
      this.field.companion.destroy()
      this.field.target = undefined
      this.field.after = undefined
      this.field.ball = undefined
      this.field.playing = false
      this.field.until = 0
      this.field.pos = { x: 0, y: 62 }
      this.field.companion = scene.companion(this.petData.genes, 360)
    }
    this.field.refresh(s)
    if (changed) {
      this.hud()
      this.visits.controls()
      this.visits.badge()
    }
    this.journal?.attach()
    this.games?.attach()
    for (const k of resources) byId('stock-' + k).textContent = String(s.stock[k])
    byId('sleep').innerHTML = this.petData.sleeping
      ? `<span>${icon('Sun', 28)}</span><b>Wake</b>`
      : `<span>${icon('Moon', 28)}</span><b>Nap</b>`
    this.clock()
  }
  async do(a: Action) {
    if (this.busy) {
      toast('Saving your last action…', 900)
      return false
    }
    this.busy = true
    try {
      this.update(await send(this.save, a))
      this.guide.action(a)
      return true
    } catch (e) {
      if (e instanceof Conflict) this.update(e.save)
      fail(e)
      return false
    } finally {
      this.busy = false
    }
  }
  async gather(k: Resource) {
    const count = this.save.stock[k]
    if (!(await this.do({ type: 'gather', kind: k }))) return
    const [x, y] = R.spots[k]
    this.field.burst({ x, y })
    this.field.react('happy', 0.62)
    const n = this.save.stock[k] - count
    note(480, 740)
    note(780, 1040, 0.1, 0.24)
    toast(
      '+' +
        n +
        ' ' +
        k +
        (this.save.built.length === 0 && canBuild(this.save, 'nest')
          ? '  ·  You can build a nest!'
          : ''),
      1700,
    )
    byId('stock-' + k).animate(
      [{ transform: 'scale(1.7)', color: '#f37612' }, { transform: 'none' }],
      450,
    )
  }
  pet() {
    if (this.petData.sleeping) {
      void this.sleep()
      return
    }
    chirp(this.petData.genes)
    this.field.react('happy', 1)
    const p = this.field.pos
    this.field.burst({ x: p.x, y: p.y - 99 }, 'heart')
    if (now() - (this.save.last.pet || 0) > R.petCooldown) void this.do({ type: 'pet' })
  }
  async feed() {
    if (await this.do({ type: 'feed' })) this.field.feed()
  }
  async sleep() {
    this.field.playing = false
    byId('play').classList.remove('chosen')
    if (this.field.ball) return toast('Wait for the ball to land.')
    if (await this.do({ type: 'sleep' })) {
      if (this.petData.sleeping) {
        note(460, 235, 0, 0.46)
        toast('Resting · Tap Wake when you’re ready')
      } else chirp(this.petData.genes)
    }
  }
  play() {
    const p = this.petData
    if (p.sleeping || p.hidden || p.location !== this.save.id) {
      toast(
        p.hidden ? 'Offer food first.' : p.sleeping ? 'Wake your friend first.' : 'Your friend is away.',
      )
      return
    }
    if (readMeters(p, now(), this.save.built).Energy < R.playCost) {
      toast('Time for a nap.')
      return
    }
    this.field.playing = !this.field.playing
    byId('play').classList.toggle('chosen', this.field.playing)
    if (this.field.playing) toast('Tap the island to throw a ball')
    else toast('Ball put away')
  }
  async rewardPlay() {
    byId('play').classList.remove('chosen')
    if (now() - (this.save.last.play || 0) > R.playCooldown && (await this.do({ type: 'play' })))
      toast('Nice catch!  +' + (R.play + (this.save.built.includes('toys') ? R.toysBonus : 0)) + ' fun')
  }
  plot(b: Building) {
    if (b === 'nest') {
      void this.sleep()
      return
    }
    if (b === 'toys') {
      this.play()
      return
    }
    if (b === 'pond') {
      this.field.walk({ x: 166, y: 89 }, () => {
        this.pet()
        note(220, 700)
      })
      return
    }
    toast(label(b) + ' · ' + desc[b])
  }
  profile() {
    const p = this.petData
    modal(
      p.name,
      `<div class="petBio"><div id="portrait"></div>
      <div><b>${personalities[disposition(p)]} · ${stage(p, now())}</b><small>Day ${age(p, now())} on ${this.save.biome} island</small></div></div>
      <div class="needs">${needs.map((n, i) => `<div class="meter m${i}">${icon(meters[i])}<b>${n}</b><i><u id="longBar${i}"></u></i><strong id="value${i}"></strong></div>`).join('')}</div>
      <small>Tap your friend for a cuddle. Feed them berries and play ball to keep them happy.</small><button class="soft full" id="petTricks">${icon('Sparkles')} Teach tricks</button><button class="soft full" id="readDiary">${icon('BookHeart')} Open diary</button>`,
    )
    byId('petTricks').onclick = () => lessons(this)
    byId('readDiary').onclick = () => diary(p, design(this.save, now()))
    byId('portrait').appendChild(
      portrait(p.genes, 252, {
        time: -1,
        native: p.native,
        thread: design(this.save, now()),
        changes: growth(p.memory),
      }),
    )
    this.clock()
  }
  weather() {
    almanac(this)
  }
  build() {
    const s = this.save
    modal(
      'Build on your island',
      `<div id="plans">${buildings
        .map((k) => {
          const built = s.built.includes(k)
          const prices = resources
            .filter((r) => R.price[k][r])
            .map(
              (r) =>
                `<span class="${s.stock[r] < (R.price[k][r] || 0) ? 'missing' : ''}">${art(r, r)}${s.stock[r]}/${R.price[k][r]}</span>`,
            )
            .join('')
          return `<button data-plan="${k}" class="plan ${built ? 'done' : ''}" ${built ? 'disabled' : ''}>
        ${art(k)}<div><b>${label(k)}</b><small>${desc[k]}</small><div class="cost">${built ? 'Built' : prices}</div></div>
        <span class="construct ${canBuild(s, k) ? 'ready' : ''}">${icon(built ? 'Check' : 'Plus', 20)}</span></button>`
        })
        .join('')}</div>`,
      'buildMenu',
    )
    document.querySelectorAll<HTMLButtonElement>('[data-plan]').forEach((b) =>
      tapLink(b, async () => {
        const k = b.dataset.plan as Building
        if (!canBuild(s, k)) {
          const missing = resources
            .filter((r) => s.stock[r] < (R.price[k][r] || 0))
            .map((r) => R.price[k][r]! - s.stock[r] + ' ' + r)
          b.querySelector('small')!.textContent = 'Collect ' + missing.join(' and ') + '.'
          return
        }
        close()
        if (!(await this.do({ type: 'build', kind: k }))) return
        this.field.built(k)
        ;[460, 590, 750].forEach((f, i) => note(f, f + 0.1, i * 0.095, 0.38))
        toast(label(k) + ' built!  ' + desc[k])
      }),
    )
  }
  options() {
    modal(
      'Island settings',
      `<div class="stack">
      <a href="/" class="soft">${icon('Map')} Explore in 3D</a>
      <button id="islandShot" class="soft">${icon('Camera')} Take a snapshot</button>
      <button id="support" class="soft">${icon('Heart')} Support Crosslings</button>
      <button class="soft" id="sound">${icon(isMuted() ? 'VolumeX' : 'Volume2')} Sound ${isMuted() ? 'off' : 'on'}</button>
      <button class="soft" id="how">${icon('CircleHelp')} How to play</button>
      <button class="soft" id="forecast">${icon('CloudSun')} Island weather</button>
      ${powerButton()}
      ${installButton()}
      <button class="soft" id="resetCode">${icon('KeyRound')} Recovery code</button>
      <button class="soft" id="privacy">${icon('ShieldCheck')} People &amp; privacy</button>
      <a href="/?lab=gallery" class="soft">${icon('Sparkles')} Creature study</a>
      </div>`,
    )
    connectInstall()
    connectPower()
    tapLink(byId('privacy'), () => privacy(this))
    tapLink(byId('support'), () => void support(this))
    tapLink(byId('islandShot'), () => void snapshot(campFrame, this.save.biome + ' island'))
    byId('forecast').onclick = () => this.weather()
    byId('resetCode').onclick = recoveryCode
    byId('sound').onclick = () => {
      mute(!isMuted())
      unlock()
      note(540, 760)
      this.options()
    }
    byId('how').onclick = () => {
      modal(
        'Living together',
        `<p>Use the magnifier, pinch or scroll to zoom. Drag to look around and tap open ground to walk. Tap your friend for a cuddle or their picture to check their needs.</p>
      <p>Tap sparkling resources to collect them. Feed berries, play ball and take naps. Spend materials in Build.</p>
      <button id="replayHints" class="soft full">${icon('Hand')} Show tips</button>
      <p>A neglected creature hides. Offer berries and give them time to come out.</p>`,
      )
      tapLink(byId('replayHints'), () => this.guide.start())
    }
  }
  bridge() {
    this.visits.open()
  }
}
export function island(s: Save) {
  return new Island(s)
}
