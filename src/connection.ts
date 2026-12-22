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
  ) {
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
    if (this.closed) return
    const url = new URL((this.meetup ? '/api/meet/' : '/api/bridge/') + this.code, location.origin)
    url.protocol = location.protocol === 'https:' ? 'wss' : 'ws'
    if (!this.meetup) url.searchParams.set('p', this.id)
    const ws = (this.ws = new WebSocket(url))
    ws.onopen = () => {
      this.status('')
      this.sync()
      this.timer = window.setInterval(() => this.sync(), B.syncPeriodMs)
    }
    ws.onmessage = (e) => {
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
      if (this.meetup && data.save) this.meetup(data)
      else if (data.room) this.state(data.room)
    }
    ws.onclose = (e) => {
      window.clearInterval(this.timer)
      if (this.closed) return
      if (e.code === 1000) {
        this.status(e.reason || 'Disconnected')
        return
      }
      this.status('Reconnecting…')
      this.retry = window.setTimeout(() => this.open(), B.reconnectMs)
    }
  }
  close() {
    this.closed = true
    this.ws?.close()
    document.removeEventListener('visibilitychange', this.visibility)
    window.clearInterval(this.timer)
    window.clearTimeout(this.retry)
  }
}
export function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => chars[n % chars.length]).join('')
}
