import { edgeOf, type PublicRoom } from '../shared/meet'
import { connection, type Party } from '../shared/games'
import type { Island } from './isle'
import { root, byId, close, escapeText } from './ui'
import { now } from './store'
import { icon } from './icons'
import { note } from './audio'

export function adjoining(room: PublicRoom, p: Party, id: string) {
  const seat = p.seats.indexOf(id)
  const side = (other: string) => {
    const link = connection(room.links, id, other)
    return link && edgeOf(link, id)
  }
  return { seat, previous: side(p.seats[seat - 1]), next: side(p.seats[seat + 1]) }
}
export function picture(key: string) {
  const img = new Image()
  img.src = '/art/' + key + '.webp'
  return img
}
export class Arena {
  node = document.createElement('dialog')
  private frame = 0
  private dispose = new Set<() => void>()
  readonly canvas = document.createElement('canvas')
  readonly ctx = this.canvas.getContext('2d')!
  readonly controls = document.createElement('div')
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  readonly title = document.createElement('h1')
  readonly status = document.createElement('span')
  readonly info = document.createElement('div')
  readonly meter = document.createElement('i')
  width = 0
  height = 0
  private done = false
  get playing() {
    return this.node.open && !this.done
  }
  get party() {
    return this.game.visits.room?.party
  }
  get id() {
    return this.game.save.id
  }
  get time() {
    return this.game.visits.socket?.now() ?? now()
  }
  constructor(
    readonly game: Island,
    readonly match: string,
    name: string,
    readonly solo = false,
  ) {
    close()
    this.node.id = 'dialog'
    this.node.className = 'arena'
    this.node.setAttribute('aria-label', name)
    this.node.innerHTML =
      '<header><div></div><button aria-label="Leave game" id="quitGame">' +
      icon('X', 25) +
      '</button></header><footer></footer>'
    this.title.textContent = name
    this.status.setAttribute('role', 'status')
    this.node.querySelector('header div')!.append(this.status, this.title)
    this.node.querySelector('footer')!.append(this.info, this.meter)
    this.controls.className = 'arenaControls'
    this.node.prepend(this.canvas, this.controls)
    root.appendChild(this.node)
    this.node.showModal()
    byId('quitGame').onclick = () => this.stop()
    this.node.oncancel = (e) => {
      e.preventDefault()
      this.stop()
    }
    this.node.onclose = () => this.stop()
    this.size()
    const resize = () => this.size()
    window.addEventListener('resize', resize)
    this.cleanup(() => window.removeEventListener('resize', resize))
  }
  cleanup(f: () => void) {
    this.dispose.add(f)
  }
  size() {
    const w = this.node.clientWidth,
      h = this.node.clientHeight
    this.width = w
    this.height = h
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1560000 / Math.max(1, w * h)))
    this.canvas.width = Math.round(scale * w)
    this.canvas.height = Math.round(scale * h)
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0)
  }
  animate(paint: (time: number) => void) {
    let last = -1e3
    const update = (stamp: number) => {
      if (this.done) return
      if (!this.node.open || !this.node.isConnected) {
        this.stop()
        return
      }
      if (!document.hidden && stamp - last >= 1000 / 30 - 1) {
        last = stamp
        this.ctx.clearRect(0, 0, this.width, this.height)
        paint(this.time)
      }
      if (!this.done && !this.node.classList.contains('resolved'))
        this.frame = requestAnimationFrame(update)
    }
    this.frame = requestAnimationFrame(update)
  }
  caption(message: string, status: string, fraction: number) {
    if (this.info.textContent !== message) this.info.textContent = message
    if (this.status.textContent !== status) this.status.textContent = status
    this.meter.style.setProperty('--progress', Math.max(0, Math.min(1, fraction)) * 100 + '%')
  }
  stop() {
    if (this.done) return
    this.done = true
    cancelAnimationFrame(this.frame)
    if (!this.solo && this.party?.id === this.match && this.party.phase === 'playing')
      this.game.visits.send({ type: 'quitGame', match: this.match })
    if (this.node.open) this.node.close()
    this.node.remove()
    for (const fn of this.dispose) fn()
    this.dispose.clear()
  }
  finish(title: string, detail: string, won = false, image = '') {
    if (!this.playing || this.node.querySelector('.afterGame')) return
    cancelAnimationFrame(this.frame)
    this.controls.replaceChildren()
    const outcome = document.createElement('section')
    outcome.className = 'afterGame'
    outcome.setAttribute('role', 'status')
    outcome.innerHTML =
      (image ? '<img alt="" src="/art/' + image + '.webp">' : '') +
      '<h2>' +
      escapeText(title) +
      '</h2><p>' +
      escapeText(detail) +
      '</p><button id="backCamp" class="gold">Back to camp</button>'
    this.node.appendChild(outcome)
    this.node.classList.add('resolved')
    byId('backCamp').onclick = () => this.stop()
    byId('backCamp').focus()
    if (won) {
      note(392, 523)
      note(659, 784, 0.16, 0.4)
      note(784, 1047, 0.32, 0.65)
    }
  }
}
