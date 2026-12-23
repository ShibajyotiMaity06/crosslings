import { person, safetyLink } from './safety'
import { campFrame, snapshot } from './snapshot'
import { Faraway } from './away'
import { wonderKeys } from '../shared/config'
import { revealWonder } from './secrets'
import QRCode from 'qrcode'
import {
  type PublicRoom,
  type Profile,
  type MeetAction,
  type GuestAction,
  bondKey,
  path,
  edgeOf,
} from '../shared/meet'
import { deadline, nearest, edges, type Edge } from '../shared/bridge'
import {
  bridge as B,
  resources,
  outfits,
  type Outfit,
  type Resource,
  meetup as M,
} from '../shared/config'
import { type Island } from './isle'
import { Crossing } from './crossing'
import { Connection, newCode, type MeetFrame } from './connection'
import { watchMotion, wakeDuringVisit } from './sensors'
import { now, request, resume } from './store'
import { icon } from './icons'
import { chirp, note } from './audio'
import { portrait } from './creature'
import {
  ui,
  scene,
  byId,
  clickSound,
  tapLink,
  art,
  modal,
  close,
  toast,
  label,
  fail,
  copy,
  errorLine,
} from './ui'
import { Raids } from './raids'
import './visits.css'

const isCode = (c: string) => /^[A-Z2-9]{8}$/.test(c)
const peerName = (p: Profile) => p.nick + ' · ' + p.biome
const timeLeft = (at: number) => Math.max(0, Math.ceil((at + M.returnMs - now()) / 3600000)) + 'h left'
export class Visits {
  socket?: Connection
  room?: PublicRoom
  visitors: Profile[] = []
  stage: Crossing
  busy = false
  stopMotion?: () => void
  stopWake?: () => void
  pairing = false
  auto = false
  lastHint = ''
  lastQuery = 0
  away: Faraway
  raid: Raids
  constructor(readonly game: Island) {
    this.away = new Faraway(game)
    this.raid = new Raids(this)
    this.stage = new Crossing(game)
    game.field.onVisitFrame = () => this.frame()
    game.field.onGround = (p) => {
      if (this.pairing || this.raid.tap()) return true
      const visitor = this.stage.visitors.find((v) => {
        const q = this.stage.slots.get(v.id)!
        return Math.hypot((q.x - p.x) / 62, (q.y - 87 - p.y) / 88) < 1
      })
      if (visitor) {
        this.details(visitor)
        return true
      }
      return false
    }
    this.containers()
    const invited = new URLSearchParams(location.search).get('join')?.toUpperCase()
    if (this.s.meeting || (invited && isCode(invited))) {
      const code = this.s.meeting?.code || invited!
      history.replaceState(null, '', location.pathname)
      if (invited && code !== invited) toast('Leave this bridge before joining a different one.')
      this.dial(code, !!invited)
    }
    if (this.s.guests?.length) void this.guests()
    this.badge()
  }
  get s() {
    return this.game.save
  }
  get mine() {
    return this.room?.peers.find((p) => p.id === this.s.id)
  }
  containers() {
    if (!byId('meetBar'))
      ui.insertAdjacentHTML('beforeend', '<div id="meetBar"></div><div id="matchEdges" hidden></div>')
    if (!byId('mail'))
      byId('side').insertAdjacentHTML(
        'beforeend',
        `<button id="mail" class="round tile" aria-label="Postcards">${icon('MessageCircleHeart')}</button>`,
      )
    byId('mail').onclick = () => this.mail()
  }
  badge() {
    this.containers()
    byId('mail').hidden = !this.s.postcards?.length
    byId('bridge').classList.toggle('joined', !!this.room || !!this.s.guests?.length)
  }
  dial(code: string, auto: boolean) {
    this.reset()
    this.game.field.camera.bridge(true)
    this.auto = auto
    const c = new Connection(
      code,
      this.s.id,
      () => {},
      (e) => {
        if (!e) {
          if (
            byId('toast')?.textContent?.includes('Waiting for the connection') ||
            byId('toast')?.textContent === 'Reconnecting…'
          )
            byId('toast').remove()
          return
        }
        if (byId('dialog')?.matches('.meetDialog,.gamesDialog')) errorLine(Error(e))
        else toast(e)
        if (['Cannot join', 'Left bridge', 'Opened on another screen', 'Session expired'].includes(e)) {
          this.reset()
          void this.reload()
          if (e === 'Cannot join')
            toast('Could not join this bridge. Check the code or leave your other bridge.')
        }
      },
      (frame) => this.receive(frame),
      (party, sequence) => {
        if (!this.room || sequence <= this.room.sequence) return
        this.room.party = party
        this.room.sequence = sequence
        this.game.games?.sync()
      },
    )
    this.socket = c
    this.stopWake = wakeDuringVisit()
  }
  reset() {
    this.raid.reset()
    this.game.field.camera.bridge(false)
    this.stopMotion?.()
    this.stopMotion = undefined
    this.stopWake?.()
    this.stopWake = undefined
    this.socket?.close()
    this.socket = undefined
    this.room = undefined
    this.game.games?.sync()
    this.pairing = false
    this.stage.update(undefined, this.visitors)
    this.controls()
    this.badge()
  }
  send(data: MeetAction) {
    this.socket?.send(data)
  }
  receive(frame: MeetFrame) {
    const { room, save, event } = frame,
      prev = this.room
    const found = wonderKeys.find(
      (k) => this.s.secrets?.[k] === undefined && save.secrets?.[k] !== undefined,
    )
    if (save.revision >= this.s.revision) this.game.update(save)
    if (found) revealWonder(found, () => this.game.journal.open('Discoveries'))
    const changed = this.s.guests || []
    this.visitors = this.visitors.filter((p) => changed.includes(p.id))
    if (changed.length !== this.visitors.length) void this.guests()
    if (!room) {
      this.reset()
      if (save.blocked?.length && event?.type === 'leave' && byId('confirmBlock'))
        toast('Island blocked.')
      if (byId('dialog')?.classList.contains('meetDialog')) close()
      return
    }
    this.room = room
    this.stage.update(room, this.visitors)
    const mine = room.links.filter((l) => edgeOf(l, this.s.id))
    const wasMine = prev?.links.filter((l) => edgeOf(l, this.s.id)) || []
    if (mine.length > wasMine.length) {
      if (byId('dialog')?.classList.contains('meetDialog')) close()
      this.pairing = false
      this.auto = false
      note(523, 523)
      note(784, 784, 0.11, 0.32)
      toast('Bridge joined! Tap Visit to cross or the star to rescue a lost egg.')
    } else if (mine.length < wasMine.length) {
      toast(
        this.game.petData.visit?.guestAt
          ? 'Your friend is a guest. Check your postcards.'
          : 'Bridge raised',
      )
    } else if (room.peers.length > 1 && !mine.length && (this.auto || !prev || prev.peers.length < 2)) {
      this.pair()
    } else if (this.auto && room.peers.length === 1) {
      void this.invite()
    }
    if (room.swipe && room.swipe.id !== this.s.id && !this.pairing && !mine.length) this.pair()
    this.badge()
    this.controls()
    this.game.games?.sync()
    if (event && [event.from, event.to].includes(this.s.id)) {
      if (['ball', 'greet', 'share'].includes(event.type)) {
        this.stage.gesture = { type: event.type, start: scene.t }
        this.game.field.react('happy', 1.5)
        this.game.field.burst({ x: 66, y: -75 }, 'heart')
        chirp(this.game.petData.genes)
        const other = room.members.find(
          (m) => m.id === (event.from === this.s.id ? event.to : event.from),
        )
        const hearts = other ? this.hearts(other) : 0
        toast(
          (event.type === 'ball'
            ? 'Played ball'
            : event.type === 'greet'
              ? 'Hello, friend!'
              : 'Shared berries') +
            ' · ' +
            hearts +
            ' / 5 hearts',
        )
      } else if ((event.type === 'offer' || event.type === 'family') && event.to === this.s.id)
        this.offers()
    }
    if (event?.type === 'accept' || event?.type === 'decline') {
      const previous = prev?.deals.find((d) => d.a === this.s.id || d.b === this.s.id)
      if (previous && !room.deals.some((d) => d.id === previous.id)) {
        if (byId('dialog')?.classList.contains('meetDialog')) close()
        toast(
          event.type === 'accept'
            ? previous.type === 'egg'
              ? 'Your egg is in the Field Journal!'
              : 'Gifts exchanged'
            : 'Offer closed',
        )
      }
    }
  }
  frame() {
    const room = this.room,
      t = this.socket?.now() ?? now()
    this.away.tick(t)
    this.stage.frame(t)
    this.raid.frame(t)
    if (room) {
      const end = Math.min(...room.peers.map(deadline))
      const left = Math.max(0, Math.ceil((end - t) / 1000))
      const msg = Number.isFinite(end) ? 'Bridge breaks in ' + left + 's' : ''
      if (msg !== this.lastHint) {
        this.lastHint = msg
        if (byId('warning')) byId('warning').textContent = msg
      }
    }
    const guest = this.game.petData.visit?.guestAt
    const expired = this.visitors.some((v) => t >= (v.pet.visit?.guestAt ?? Infinity) + M.returnMs)
    const nextCard =
      guest === undefined
        ? Infinity
        : guest + ((this.game.petData.visit?.posted || 0) + 1) * M.postcardMs
    // A remote owner may block or delete their account before the next
    // postcard. Only foreground islands with an actual visit need polling.
    const hosting = !!(this.s.guests?.length || this.visitors.length)
    const visiting = guest !== undefined
    if (
      (expired || t >= nextCard || hosting || visiting) &&
      !document.hidden &&
      navigator.onLine &&
      t - this.lastQuery > M.guestPollMs
    ) {
      this.lastQuery = t
      if (hosting) void this.guests()
      else void this.reload()
    }
  }
  async reload() {
    try {
      const s = await resume()
      if (s) {
        this.game.update(s)
        if (
          this.visitors.some((v) => !s.guests?.includes(v.id)) ||
          s.guests?.some((id) => !this.visitors.some((v) => v.id === id))
        )
          void this.guests()
        this.badge()
        return s
      }
    } catch (e) {
      fail(e)
    }
  }
  controls() {
    this.containers()
    const panel = byId('matchEdges'),
      bar = byId('meetBar')
    bar.replaceChildren()
    panel.hidden = !this.pairing
    this.lastHint = ''
    const r = this.room
    this.raid.update()
    const steps = r?.walks.filter((w) => w.route.includes(this.s.id)) || []
    ui.classList.toggle('crossing', steps.length > 0)
    ui.classList.toggle(
      'bottomLane',
      !!r &&
        steps.some((w) =>
          r.links.some(
            (l) => edgeOf(l, this.s.id) === 'bottom' && w.route.includes(l.a) && w.route.includes(l.b),
          ),
        ),
    )
    if (this.pairing && r) {
      const from = r.swipe,
        other = from && from.id !== this.s.id
      const hint = !from
        ? 'Swipe across the two screens'
        : other
          ? 'Swipe in from the touching edge'
          : 'Continue on the other phone'
      panel.innerHTML = `<div class="seamTip"><b>${hint}</b><small>Or tap the two edges in order</small><button class="soft" id="cancelSwipe">Cancel</button></div>
      ${edges.map((e) => `<button class="edge tile" data-match="${e}" ${r.links.some((l) => edgeOf(l, this.s.id) === e) ? 'disabled' : ''}>${label(e)}</button>`).join('')}`
      const pick = (edge: Edge) => this.send({ type: other ? 'enter' : 'exit', edge })
      panel
        .querySelectorAll<HTMLButtonElement>('[data-match]')
        .forEach((b) => (b.onclick = () => pick(b.dataset.match as Edge)))
      byId('cancelSwipe').onclick = () => {
        this.pairing = false
        this.controls()
      }
      let down: { x: number; y: number } | undefined
      panel.onpointerdown = (e) => {
        if ((e.target as Element).closest('button')) return
        down = { x: e.clientX, y: e.clientY }
        panel.setPointerCapture(e.pointerId)
      }
      panel.onpointerup = (e) => {
        if (!down) return
        const a = down,
          b = { x: e.clientX, y: e.clientY }
        down = undefined
        if (Math.hypot(a.x - b.x, a.y - b.y) < B.swipeLength) return
        const p = other ? a : b,
          w = scene.width,
          h = scene.height
        if (Math.min(p.x / w, p.y / h, 1 - p.x / w, 1 - p.y / h) < B.edgeZone) pick(nearest(p, w, h))
      }
      return
    }
    if (!r) return
    const connected = r.links.some((l) => edgeOf(l, this.s.id))
    const away = this.game.petData.location !== this.s.id
    const peer = this.others().find((p) => this.linked(p))
    bar.innerHTML = `<b id="warning"></b><div>
      ${
        connected && peer
          ? `<button class="soft" id="go" ${this.s.travelling ? 'disabled' : ''}>${icon(away ? 'House' : 'Footprints', 17)} ${this.s.travelling ? 'Crossing…' : away ? 'Run home' : 'Visit'}</button>
      <button class="soft" id="raise">${icon('ArrowUpFromLine', 16)} ${this.mine?.end ? 'Lower' : 'Raise'} bridge</button>`
          : `<button class="soft" id="connectEdges">${r.peers.length > 1 ? 'Join edges' : 'Invite friends'}</button>`
      }
      ${r.deals.some((d) => d.b === this.s.id) ? '<button class="soft" id="offers">Offer</button>' : ''}
    </div>`
    if (byId('offers')) byId('offers').onclick = () => this.offers()
    if (byId('go'))
      byId('go').onclick = () => {
        if (away) this.send({ type: 'go', to: this.s.id })
        else if (this.others().filter((p) => this.linked(p)).length === 1)
          this.send({ type: 'go', to: peer!.id })
        else this.open()
      }
    if (byId('raise'))
      byId('raise').onclick = () => this.send({ type: this.mine?.end ? 'lower' : 'raise' })
    if (byId('connectEdges'))
      byId('connectEdges').onclick = () => (r.peers.length > 1 ? this.pair() : void this.invite())
  }
  pair() {
    close()
    this.auto = false
    this.pairing = true
    this.controls()
  }
  others() {
    return this.room?.members.filter((p) => p.id !== this.s.id) || []
  }
  linked(p: Profile) {
    return path(this.room?.links || [], this.s.id, p.id).length > 1
  }
  hearts(p: Profile) {
    return this.s.bonds?.[bondKey(this.game.petData, p.pet)]?.hearts || 0
  }

  open() {
    const peers = this.others().filter((p) => !p.pet.visit?.guestAt)
    const people = [...peers, ...this.visitors.filter((v) => !peers.some((p) => p.id === v.id))]
    const connected = !!this.room
    modal(
      'Island bridges',
      `
      ${!people.length ? '<p>Lay phones side by side. Invite up to four friends, then swipe between screens.</p>' : ''}
      <div class="stack">
      ${people
        .map(
          (p, i) => `<button class="plan visitor" data-peer="${i}"><div class="miniPortrait"></div>
        <div><b>${p.pet.name}</b><small>${peerName(p)}</small><small>${p.pet.visit?.guestAt ? 'Guest · ' + timeLeft(p.pet.visit.guestAt) : this.linked(p) ? this.hearts(p) + ' / 5 hearts' : 'Waiting for bridge'}</small></div>${icon('ChevronRight')}</button>`,
        )
        .join('')}
      ${!connected ? '<button class="soft" id="faraway">' + icon('Send', 18) + ' Faraway visit</button>' : ''}
      <button class="gold" id="inviteFriends" ${this.game.petData.visit?.faraway ? 'disabled' : ''}>${icon('QrCode')} Invite friends</button>
      ${
        !connected
          ? `<button id="join" class="soft">Enter a bridge code</button>`
          : `
        ${this.others().length ? '<button class="soft" id="pair">Join two edges</button>' : ''}
        <button class="soft" id="raidSwitch">${icon('ShieldCheck')} Raids ${this.raid.enabled ? 'on' : 'off'}</button>
        <button class="soft" id="motion">${this.stopMotion ? 'Disable' : 'Enable'} motion sensing</button>
        <button id="leave" class="soft">Leave meetup</button>`
      }
      </div><div id="error" role="alert"></div>`,
      'meetDialog',
    )
    document.querySelectorAll<HTMLButtonElement>('[data-peer]').forEach((b, i) => {
      const v = people[i]
      b.querySelector('.miniPortrait')!.appendChild(
        portrait(v.pet.genes, 134, {
          time: -1,
          thread: v.pet.thread,
          native: v.pet.native,
          outfit: v.pet.visit?.outfit,
        }),
      )
      tapLink(b, () => this.details(v))
    })
    if (byId('faraway')) tapLink(byId('faraway'), () => this.away.open())
    tapLink(byId('inviteFriends'), () => {
      if (this.socket && this.room) void this.invite()
      else {
        close()
        this.dial(newCode(), true)
        toast('Opening bridge…', 1100)
      }
    })
    if (byId('join'))
      byId('join').onclick = () => {
        modal(
          'Join a friend',
          `<form id="joinForm"><p>Enter the eight characters below the QR code on your friend’s screen.</p>
       <input id="joinCode" maxlength="10" aria-label="Bridge code" autocomplete="off" autocapitalize="characters" required>
       <div id="error" role="alert"></div><button class="gold">Join meetup</button></form>`,
          'meetDialog',
        )
        byId('joinForm').onsubmit = (e) => {
          e.preventDefault()
          const code = byId<HTMLInputElement>('joinCode').value.replace(/\s/g, '').toUpperCase()
          if (!isCode(code)) return errorLine(Error('Check the eight characters.'))
          close()
          this.dial(code, true)
        }
      }
    if (byId('pair')) byId('pair').onclick = () => this.pair()
    if (byId('raidSwitch')) byId('raidSwitch').onclick = () => this.raid.switch()
    if (byId('motion'))
      byId('motion').onclick = async () => {
        if (this.stopMotion) {
          this.stopMotion()
          this.stopMotion = undefined
          this.open()
          return
        }
        try {
          this.stopMotion = await watchMotion((raised) =>
            this.send({ type: raised ? 'raise' : 'lower' }),
          )
          close()
          toast('Motion on · Keep your phone flat and still.')
        } catch {
          errorLine(Error('Motion unavailable. Use Raise bridge.'))
        }
      }
    if (byId('leave'))
      byId('leave').onclick = () => {
        close()
        this.send({ type: 'leave' })
      }
  }
  async invite() {
    if (!this.socket) return
    const code = this.socket.code
    const u = new URL(location.pathname, location.origin)
    u.searchParams.set('join', code)
    modal(
      'Invite friends',
      `<div class="invite"><p>Scan with a friend’s camera, or enter this code in their Bridge menu.</p>
      <img id="qr" alt="Join this bridge"><b class="code">${code}</b>
      <button class="soft full" id="copy">${icon('Copy', 18)} Copy invite link</button>
      <small>${['localhost', '127.0.0.1'].includes(location.hostname) ? 'Local preview · Open the link in a separate browser profile on this computer. Phones need a shared HTTPS address.' : 'Place the phones flat together after joining.'}</small></div><div id="error"></div>`,
      'meetDialog',
    )
    byId('copy').onclick = () => void copy(u.href, byId('copy'))
    const src = await QRCode.toDataURL(u.href, {
      width: 366,
      margin: 3,
      color: { dark: '#122d2a', light: '#ffffff' },
    })
    const qr = byId<HTMLImageElement>('qr')
    if (qr) qr.src = src
  }
  details(p: Profile) {
    if (p.pet.visit?.guestAt && p.pet.location === this.s.id) {
      this.guestDetails(p)
      return
    }
    const linked = this.linked(p),
      together = this.game.petData.location === p.pet.location
    const n = this.hearts(p)
    modal(
      p.pet.name,
      `<div class="petBio"><div id="portrait"></div>
      <div><b>${p.nick}</b><small>${p.biome} island</small>
      <div class="hearts">${Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'filled' : ''}">${icon('Heart', 21)}</i>`).join('')}</div></div></div>
      <div class="stack">
        ${
          !linked
            ? '<button id="pair" class="gold">Join edges</button>'
            : `
        ${this.game.petData.location !== p.id ? `<button class="gold" data-social="go">Visit ${p.nick}</button>` : ''}
        ${
          together
            ? `<div class="social">
          <button class="soft" data-social="greet">${icon('Hand')} Greet</button>
          <button class="soft" data-social="ball">${icon('Gamepad2')} Ball</button>
          <button class="soft" data-social="share">${art('berries')} Share</button></div>`
            : '<small>Bring both creatures to the same island to play.</small>'
        }
        <button class="soft" id="trade">${icon('Gift')} Trade gifts</button>
        <button class="soft" id="startRaid">${icon('ShieldCheck')} ${this.raid.enabled && this.room?.raiders?.includes(p.id) ? 'Raid this island' : 'Raid rules'}</button>
        <button class="soft" id="familyAction">${icon('Egg')} Have eggs together</button>
        `
        }
        <small>Friendship grows by up to two hearts a day.</small>
        ${safetyLink}
      </div><div id="error"></div>`,
      'meetDialog',
    )
    byId('portrait').appendChild(portrait(p.pet.genes, 220))
    tapLink(byId('playerSafety'), () => person(this.game, p))
    if (byId('pair')) byId('pair').onclick = () => this.pair()
    if (byId('trade')) byId('trade').onclick = () => this.trade(p)
    if (byId('startRaid')) byId('startRaid').onclick = () => this.raid.choose(p.id)
    if (byId('familyAction'))
      byId('familyAction').onclick = () => {
        modal(
          'A new generation',
          `<p>${this.game.petData.name} and ${p.pet.name} must both be adults with at least three hearts together. Each can have one egg a day.</p>
        <p>If you both say yes, each of you gets an egg. They hatch after 8 hours when there’s space.</p>
        <button class="gold" id="yesEgg">Yes, invite ${p.nick}</button><div id="error"></div>`,
          'meetDialog',
        )
        byId('yesEgg').onclick = () => {
          this.send({ type: 'family', to: p.id })
          close()
          toast('Asking ' + p.nick + '…')
        }
      }
    document.querySelectorAll<HTMLButtonElement>('[data-social]').forEach((b) =>
      tapLink(b, () => {
        this.send({ type: b.dataset.social as 'greet' | 'ball' | 'go' | 'share', to: p.id })
        close()
      }),
    )
  }
  trade(p: Profile) {
    const choices = (selected: string) =>
      resources
        .map((k) => `<option value="${k}" ${selected === k ? 'selected' : ''}>1 ${label(k)}</option>`)
        .join('')
    modal(
      'Trade with ' + p.nick,
      `<p>Choose one item each. Nothing changes until you both agree.</p>
      <div class="exchange"><label>You give<select id="give">${choices('berries')}</select></label>
      ${icon('ArrowLeftRight')}<label>You get<select id="take">${choices('wood')}</select></label></div>
      <button id="offer" class="gold">Confirm offer</button><div id="error"></div>`,
      'meetDialog',
    )
    byId('offer').onclick = () => {
      const give = byId<HTMLSelectElement>('give').value as Resource,
        take = byId<HTMLSelectElement>('take').value as Resource
      if (give === take || this.s.stock[give] < 1)
        return errorLine(Error('Choose different items and a gift you have.'))
      this.send({ type: 'offer', to: p.id, give, take })
      close()
      toast('Waiting for ' + p.nick + ' to confirm.')
    }
  }
  offers() {
    const offer = this.room?.deals.find((d) => d.b === this.s.id)
    if (!offer) return
    const p = this.room!.members.find((p) => p.id === offer.a)!
    if (offer.type === 'egg') {
      modal(
        'Have eggs together?',
        `<p>${p.nick} invited ${this.game.petData.name} and ${p.pet.name} to have eggs. You each get one and use today’s chance.</p>
        <div class="stack"><button class="gold" id="accept">Yes, have eggs</button><button class="soft" id="decline">No thanks</button></div>
        <div id="error"></div>`,
        'meetDialog',
      )
    } else
      modal(
        p.nick + ' offers a trade',
        `<div class="exchange"><div>You give ${art(offer.take)}1 ${label(offer.take)}</div>
      ${icon('ArrowLeftRight')}<div>You get ${art(offer.give)}1 ${label(offer.give)}</div></div>
      <div class="stack"><button class="gold" id="accept">Confirm trade</button><button class="soft" id="decline">Decline</button></div>
      <div id="error"></div>`,
        'meetDialog',
      )
    for (const type of ['accept', 'decline'] as const)
      byId(type).onclick = () => this.send({ type, deal: offer.id })
  }
  async guests(action?: GuestAction) {
    if (this.busy) return
    this.lastQuery = now()
    this.busy = true
    try {
      const res = await request('guests', { action, revision: this.s.revision })
      if (res.save.revision < this.s.revision) return
      this.game.update(res.save)
      this.visitors = res.guests || []
      const shown = byId('guestFeed')?.dataset.owner
      if (shown && !this.visitors.some((v) => v.id === shown)) {
        close()
        toast('This visitor went home.')
      }
      this.stage.update(this.room, this.visitors)
      this.badge()
      if (action) {
        const v = this.visitors.find((v) => v.id === action.owner)
        if (v) this.guestDetails(v)
      }
    } catch (e) {
      if (action) errorLine(e)
      else fail(e)
    } finally {
      this.busy = false
    }
  }
  guestDetails(v: Profile) {
    modal(
      v.pet.name + ' is visiting',
      `<div class="petBio"><div id="portrait"></div><div><b>${v.nick}’s friend</b><small>${timeLeft(v.pet.visit!.guestAt!)}</small></div></div>
      <div class="stack"><button class="soft" id="guestFeed">${art('berries', 'Berry', 'miniArt')} Feed a berry</button>
        <label>Outfit<select id="outfit">${outfits.map((o) => `<option ${o === v.pet.visit?.outfit ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <button class="soft" id="visitorCard">${icon('Send')} Share a postcard</button>
        <button class="soft" id="photo">${icon('Camera')} Save snapshot</button>
        ${safetyLink}
        <small>${v.pet.visit?.faraway ? 'Faraway guests return home after 24 hours. No raids or eggs.' : 'Guests return home when you reconnect or after 24 hours.'}</small>
      </div><div id="error"></div>`,
      'meetDialog',
    )
    byId('portrait').appendChild(
      portrait(v.pet.genes, 246, {
        time: -1,
        thread: v.pet.thread,
        native: v.pet.native,
        outfit: v.pet.visit?.outfit,
      }),
    )
    tapLink(byId('playerSafety'), () => person(this.game, v))
    byId('guestFeed').dataset.owner = v.id
    byId('guestFeed').onclick = () => void this.guests({ owner: v.id, kind: 'feed' })
    byId('outfit').onchange = () =>
      void this.guests({
        owner: v.id,
        kind: 'dress',
        outfit: byId<HTMLSelectElement>('outfit').value as Outfit,
      })
    tapLink(byId('visitorCard'), () => void snapshot(campFrame, this.s.biome + ' island'))
    byId('photo').onclick = () => {
      const img = scene.app.renderer.extract.canvas({
        target: scene.app.stage,
        frame: scene.app.screen,
      }) as HTMLCanvasElement
      const a = document.createElement('a')
      a.href = img.toDataURL('image/png')
      a.download = 'Crosslings-' + v.pet.name + '.png'
      a.click()
    }
  }
  mail() {
    void this.reload()
    const messages = (this.s.postcards || [])
      .map(
        (m) => `<article><small>${new Date(m.at).toLocaleString()}</small><p>${m.message}</p></article>`,
      )
      .join('')
    modal(
      'Postcards',
      `<div class="messages">${messages || '<p>Your postcards will appear here.</p>'}</div>`,
    )
  }
}
