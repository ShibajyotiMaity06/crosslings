import { PackUpdates } from '../shared/updates'
import { cool } from '../shared/rescue'
import { partyView } from '../shared/games'
import { DurableObject } from 'cloudflare:workers'
import { bridge as B } from '../shared/config'
import { RuleError, requireRule, active } from '../shared/life'
import {
  type GatheringState,
  type Company,
  empty,
  joinRoom,
  command,
  nextDeadline,
  advanceMeet,
  view,
} from '../shared/meet'
import { auth, secureRandom } from './accounts'
import { readGroup } from './group'

type Session = { id: string; token: string }
type Pending = { op: string; receipt?: string; room: GatheringState; affected: string[] }
type Binding = { DB: D1Database }
type Mutate = (state: GatheringState, all: Company) => void
export class Gathering extends DurableObject<Binding> {
  private streams = new WeakMap<WebSocket, PackUpdates>()
  private async schedule(room: GatheringState) {
    const next = room.peers.length ? nextDeadline(room) : null
    // Scheduling the same alarm on every social action consumes the
    // SQLite write budget even if the next deadline has not moved.
    if ((await this.ctx.storage.getAlarm()) === next) return
    if (next === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(next)
  }
  private async state() {
    const kv = this.ctx.storage.kv
    const pending = kv.get<Pending>('pending')
    if (pending) {
      // If the isolate stopped between D1 and the local journal, finish the
      // published move only when its guarded account update was committed.
      const row = await this.env.DB.prepare(
        "SELECT last_op,json_extract(state,'$.bridgeReceipt') AS receipt FROM account WHERE id=?",
      )
        .bind(pending.affected[0])
        .first<{ last_op: string; receipt?: string }>()
      const committed = pending.receipt ? row?.receipt === pending.receipt : row?.last_op === pending.op
      this.ctx.storage.transactionSync(() => {
        if (committed) {
          if (pending.room.peers.length) kv.put('room', pending.room)
          else kv.delete('room')
        }
        kv.delete('pending')
      })
      if (committed) await this.schedule(pending.room)
    }
    return kv.get<GatheringState>('room') ?? empty(Date.now())
  }
  private async write(r: GatheringState, group: Awaited<ReturnType<typeof readGroup>>, op: string) {
    r.sequence++
    const kv = this.ctx.storage.kv
    const affected = group.changes().map((s) => s.id)
    if (affected.length) {
      const receipt = crypto.randomUUID()
      kv.put('pending', { op, receipt, room: r, affected })
      await group.commit(op, receipt)
    }
    this.ctx.storage.transactionSync(() => {
      if (r.peers.length) kv.put('room', r)
      else kv.delete('room')
      if (affected.length) kv.delete('pending')
    })
    await this.schedule(r)
  }
  private broadcast(r: GatheringState, group: Awaited<ReturnType<typeof readGroup>>, event?: unknown) {
    const { all, rows } = group
    const room = view(r, all)
    const action = (event as { type?: unknown } | undefined)?.type
    const compact =
      typeof action === 'string' &&
      ['hide', 'search', 'kick', 'boost', 'warm'].includes(action) &&
      r.party
    for (const ws of this.ctx.getWebSockets()) {
      const { id, token } = ws.deserializeAttachment() as Session
      try {
        if (token !== rows.get(id)?.token) {
          ws.close(1000, 'Session expired')
          continue
        }
        const left = !r.peers.some((p) => p.id === id)
        if (compact && !left) {
          ws.send(
            JSON.stringify({ party: partyView(r.party, id), sequence: r.sequence, now: Date.now() }),
          )
          continue
        }
        let stream = this.streams.get(ws)
        if (!stream) {
          stream = new PackUpdates()
          this.streams.set(ws, stream)
        }
        const update = stream.pack({
          room: left ? null : { ...room, party: partyView(r.party, id) },
          save: all[id],
        })
        ws.send(JSON.stringify({ ...update, event, now: Date.now() }))
        if (left) ws.close(1000, 'Left bridge')
      } catch {
        this.streams.delete(ws)
        /* The close handler applies disconnect grace. */
      }
    }
  }
  private async change(
    fn: Mutate,
    session?: Session,
    op: string = crypto.randomUUID(),
    event?: unknown,
    connecting?: WebSocket,
  ): Promise<void> {
    const room = await this.state()
    const ids = room.peers.map((p) => p.id)
    if (session) ids.push(session.id)
    const group = await readGroup(this.env.DB, ids)
    const { all, rows } = group
    if (session)
      requireRule(
        rows.get(session.id)?.token === session.token,
        'Your session changed. Reload the game.',
      )
    if (nextDeadline(room) <= Date.now()) {
      // A player joining at a deadline is not part of the meeting that
      // is being settled. A late alarm may follow an account deletion
      // after the room has already expired.
      const present: Company = Object.create(null)
      for (const peer of room.peers) if (all[peer.id]) present[peer.id] = all[peer.id]
      if (room.peers.some((p) => !present[p.id]) && Date.now() >= room.expires)
        Object.assign(room, empty(Date.now()))
      else advanceMeet(room, present, Date.now())
      await this.write(room, group, crypto.randomUUID())
      this.broadcast(room, group)
      if (!session) return
      return this.change(fn, session, op, event, connecting)
    }
    if (!room.seen.includes(op)) {
      fn(room, all)
      room.seen = [op, ...room.seen.slice(0, 63)]
      await this.write(room, group, op)
    } else event = undefined
    if (connecting && session) {
      for (const prev of this.ctx.getWebSockets(session.id)) prev.close(1000, 'Opened on another screen')
      this.ctx.acceptWebSocket(connecting, [session.id])
      connecting.serializeAttachment(session)
    }
    this.broadcast(room, group, event)
  }
  async fetch(req: Request) {
    const [client, ws] = Object.values(new WebSocketPair())
    await this.ctx.blockConcurrencyWhile(async () => {
      try {
        const row = await auth(this.env.DB, req)
        requireRule(row, 'Sign in and hatch your companion first.')
        const code = new URL(req.url).pathname.split('/').at(-1)!
        await this.change(
          (r, all) => joinRoom(r, all, row.id, code),
          { id: row.id, token: row.token },
          undefined,
          undefined,
          ws,
        )
      } catch (e) {
        ws.accept()
        ws.send(
          JSON.stringify({
            error: e instanceof RuleError ? e.message : 'Cannot open the bridge. Please retry.',
          }),
        )
        ws.close(1000, 'Cannot join')
      }
    })
    return new Response(null, { status: 101, webSocket: client })
  }
  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    if (typeof msg !== 'string' || msg.length > 600) return
    let a
    try {
      a = JSON.parse(msg)
    } catch {
      return
    }
    if (a?.type === 'ping' && Number.isFinite(a.sent)) {
      ws.send(JSON.stringify({ now: Date.now(), pong: a.sent }))
      return
    }
    if (!a || typeof a.op !== 'string' || !/^[-a-f0-9]{36}$/.test(a.op)) return
    const session = ws.deserializeAttachment() as Session
    const id = session.id
    if (typeof a.type !== 'string') return
    // Never relay arbitrary payload fields. Blocking looks like an ordinary
    // departure to the other players, with no public target or reason.
    const targeted = ['ball', 'greet', 'share', 'offer', 'family', 'go', 'steal'].includes(a.type)
    const event = {
      from: id,
      type: a.type === 'block' ? 'leave' : a.type,
      to: targeted ? a.to : undefined,
      op: a.op,
    }
    await this.ctx.blockConcurrencyWhile(async () => {
      try {
        await this.change(
          (r, all) => {
            if (targeted)
              requireRule(
                r.peers.some((p) => p.id === a.to),
                'Choose a player on this bridge.',
              )
            command(r, all, id, a, Date.now(), a.op, secureRandom)
          },
          session,
          a.op,
          event,
        )
      } catch (e) {
        const error = e instanceof RuleError ? e.message : 'Could not sync that action. Try again.'
        try {
          ws.send(JSON.stringify({ error }))
        } catch {}
      }
    })
  }
  async webSocketClose(ws: WebSocket) {
    const session = ws.deserializeAttachment() as Session | null
    if (!session || this.ctx.getWebSockets(session.id).some((s) => s !== ws)) return
    await this.ctx.blockConcurrencyWhile(async () => {
      const r = await this.state()
      const p = r.peers.find((p) => p.id === session.id)
      if (p) {
        cool(r.party, session.id, Date.now())
        p.offline ??= Date.now() + B.graceMs
        this.ctx.storage.kv.put('room', r)
        await this.schedule(r)
        this.broadcast(
          r,
          await readGroup(
            this.env.DB,
            r.peers.map((p) => p.id),
          ),
        )
      }
    })
  }
  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws)
  }
  async alarm() {
    await this.ctx.blockConcurrencyWhile(() => this.change(() => {}))
  }
}
