import { ReadUpdates } from '../shared/updates'
import { bridge as B } from '../shared/config'
import type { Room, Command } from '../shared/bridge'
import type { MeetAction, PublicRoom } from '../shared/meet'
import type { Save } from '../shared/life'
export type MeetFrame = {
  room: PublicRoom | null
  save: Save
  event?: { type: string; to?: string; from: string; op: string }
}
export class Connection {
  private ws?: WebSocket
  private best = Infinity
  private offset = 0
  private closed = false
  private timer = 0
  private retry = 0
  private offline = () => {
    if (this.closed) return
    window.clearTimeout(this.retry)
    window.clearInterval(this.timer)
    this.ws?.close(4000, 'Connection lost')
    this.ws = undefined
    this.status('Offline · Waiting for the connection')
  }
  private online = () => {
    if (this.closed) return
    window.clearTimeout(this.retry)
    if (!this.ws || this.ws.readyState >= 2) this.open()
  }
  private visibility = () => {
    this.send({ type: document.hidden ? 'hidden' : 'visible' })
    if (!document.hidden) this.sync()
  }
  constructor(
    public code: string,
    public id: string,
    private state: (r: Room) => void,
    private status: (s: string) => void,
    private meetup?: (frame: MeetFrame) => void,
    private onParty?: (party: NonNullable<PublicRoom['party']>, sequence: number) => void,
  ) {
    window.addEventListener('online', this.online)
    window.addEventListener('offline', this.offline)
    document.addEventListener('visibilitychange', this.visibility)
    this.open()
  }
  now() {
    return Date.now() + this.offset
  }
  send(command: Command | MeetAction) {
    if (this.ws?.readyState === 1)
      this.ws.send(JSON.stringify(this.meetup ? { ...command, op: crypto.randomUUID() } : command))
    else if (this.meetup) this.status('Bridge is reconnecting.')
  }
  private sync() {
    this.best = Infinity
    for (let i = 0; i < B.syncPings; i++)
      window.setTimeout(() => {
        if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type: 'ping', sent: Date.now() }))
      }, 120 * i)
  }
  private open() {
    if (this.closed || !navigator.onLine) return
    const url = new URL((this.meetup ? '/api/meet/' : '/api/bridge/') + this.code, location.origin)
    url.protocol = location.protocol === 'https:' ? 'wss' : 'ws'
    if (!this.meetup) url.searchParams.set('p', this.id)
    const ws = (this.ws = new WebSocket(url))
    const updates = new ReadUpdates()
    ws.onopen = () => {
      if (this.ws !== ws || this.closed) return
      this.status('')
      if (document.hidden) this.send({ type: 'hidden' })
      this.sync()
      this.timer = window.setInterval(() => this.sync(), B.syncPeriodMs)
    }
    ws.onmessage = (e) => {
      if (this.ws !== ws || this.closed) return
      const data = JSON.parse(e.data)
      if (data.error) {
        this.status(data.error)
        if (!this.meetup) this.close()
        return
      }
      if (data.pong) {
        const rtt = Date.now() - data.pong
        if (rtt < this.best) {
          this.offset = data.now - data.pong - rtt / 2
          this.best = rtt
        }
      }
      if (this.meetup && (data.save || data.base)) {
        const decoded = updates.read(data)
        if (!decoded) {
          ws.close(4000, 'Resync')
          return
        }
        this.meetup({ ...decoded, event: data.event })
      } else if (data.party) this.onParty?.(data.party, data.sequence)
      else if (data.room) this.state(data.room)
    }
    ws.onclose = (e) => {
      if (this.ws !== ws || this.closed) return
      window.clearInterval(this.timer)
      if (e.code === 1000) {
        this.status(e.reason || 'Disconnected')
        this.close()
        return
      }
      this.status('Reconnecting…')
      this.retry = window.setTimeout(() => this.open(), B.reconnectMs)
    }
  }
  close() {
    this.closed = true
    this.ws?.close()
    window.removeEventListener('offline', this.offline)
    window.removeEventListener('online', this.online)
    document.removeEventListener('visibilitychange', this.visibility)
    window.clearInterval(this.timer)
    window.clearTimeout(this.retry)
  }
}
export function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => chars[n % chars.length]).join('')
}
