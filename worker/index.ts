import { DurableObject } from 'cloudflare:workers'
import { act, advance, connect, due, newRoom, type Room } from '../shared/bridge'
import { bridge as B } from '../shared/config'
import { accountApi } from './accounts.ts'
import { Gathering } from './gathering'
import type { TestKeys } from './stripe'
export { Gathering }

interface Env extends TestKeys {
  BRIDGE: DurableObjectNamespace<Bridge>
  DB: D1Database
  MEET: DurableObjectNamespace<Gathering>
}

export class Bridge extends DurableObject<Env> {
  private room: Room
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.room = ctx.storage.kv.get<Room>('room') ?? newRoom(Date.now())
  }
  async fetch(req: Request) {
    const id = new URL(req.url).searchParams.get('p')
    if (!id || !/^[a-z0-9-]{36}$/i.test(id)) return new Response('Bad participant', { status: 400 })
    const now = Date.now()
    advance(this.room, now)
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    if (!connect(this.room, id)) {
      server.accept()
      server.send(JSON.stringify({ error: 'This bridge is full.' }))
      server.close(1000, 'Full')
    } else {
      this.ctx.getWebSockets(id).forEach((s) => s.close(1000, 'Replaced'))
      this.ctx.acceptWebSocket(server, [id])
      this.room.updated = now
      this.save()
    }
    return new Response(null, { status: 101, webSocket: client })
  }
  private save() {
    this.ctx.storage.kv.put('room', this.room)
    void this.ctx.storage.setAlarm(due(this.room))
    const data = JSON.stringify({ room: this.room, now: Date.now() })
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(data)
      } catch {
        /* Closing socket. */
      }
    }
  }
  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 256) return
    const [id] = this.ctx.getTags(socket)
    let c
    try {
      c = JSON.parse(message)
    } catch {
      return
    }
    if (!c || typeof c.type !== 'string') return
    if (c.type === 'ping') {
      if (Number.isFinite(c.sent)) socket.send(JSON.stringify({ pong: c.sent, now: Date.now() }))
      return
    }
    act(this.room, id, c, Date.now())
    this.save()
  }
  async webSocketClose(ws: WebSocket) {
    const [id] = this.ctx.getTags(ws)
    if (this.ctx.getWebSockets(id).some((s) => s !== ws)) return
    const p = this.room.peers.find((p) => p.id === id)
    if (p) {
      p.offline = Date.now() + B.graceMs
      this.save()
    }
  }
  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws)
  }
  async alarm() {
    const now = Date.now()
    if (now >= this.room.updated + B.sessionMs) {
      this.room = newRoom(now)
      await this.ctx.storage.deleteAll()
      this.ctx.getWebSockets().forEach((s) => s.close(1000, 'Expired'))
      return
    }
    advance(this.room, now)
    this.save()
  }
}
export default {
  async fetch(request: Request, env: Env) {
    const u = new URL(request.url)
    const invite = u.pathname.match(/^\/api\/meet\/([A-Z2-9]{8})$/)
    if (invite && request.headers.get('Upgrade') === 'websocket') {
      if (request.headers.get('origin') !== u.origin)
        return new Response('Wrong origin', { status: 403 })
      return env.MEET.getByName(invite[1]).fetch(request)
    }
    const match = u.pathname.match(/^\/api\/bridge\/([A-Z0-9]{8})$/)
    if (match && request.headers.get('Upgrade') === 'websocket') {
      if (request.headers.get('origin') !== u.origin)
        return new Response('Wrong origin', { status: 403 })
      return env.BRIDGE.getByName(match[1]).fetch(request)
    }
    if (u.pathname.startsWith('/api/')) return accountApi(request, env.DB, env)
    return new Response('Missing endpoint', { status: 404 })
  },
} satisfies ExportedHandler<Env>
