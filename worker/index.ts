import { DurableObject } from 'cloudflare:workers'
import { W } from '../shared/config'
import {
  available,
  cleanPlayer,
  cleanTrail,
  type Post,
  type News,
  type Book,
  type Match,
  type Player,
  type Race,
} from '../shared/party'
import { distance, type Mode } from '../shared/step'
import { duel, act, advance } from '../shared/duel'

interface Env {
  TRAILS: DurableObjectNamespace<TrailRoom>
}
type Session = {
  mode: Mode
  player?: Player
  last: number
  lastPost: number
  lastSync?: number
  lastHit?: number
  blocked: string[]
  challenge?: string
}
function send(ws: WebSocket, news: News) {
  if (ws.readyState === 1) ws.send(JSON.stringify(news))
}
const session = (ws: WebSocket) => ws.deserializeAttachment() as Session
export class TrailRoom extends DurableObject<Env> {
  async fetch(request: Request) {
    const mode = new URL(request.url).pathname.split('/')[2] as Mode
    if (this.ctx.getWebSockets().length > W.partyLimit * 2)
      return new Response('Room full', { status: 429 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ mode, last: 0, lastPost: 0, blocked: [] })
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + W.expiry)
    return new Response(null, { status: 101, webSocket: client })
  }
  async alarm() {
    if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + W.expiry)
    else await this.ctx.storage.deleteAll()
  }
  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string' || data.length > 92000) return ws.close(1009, 'Too large')
    let msg: Post
    try {
      msg = JSON.parse(data)
    } catch {
      return ws.close(1003, 'Bad event')
    }
    if (!msg || typeof msg.kind !== 'string') return
    if (
      ![
        'join',
        'step',
        'race',
        'hit',
        'sync',
        'hello',
        'invite',
        'accept',
        'block',
        'dm',
        'emote',
        'route',
        'entry',
        'story',
        'photo',
      ].includes(msg.kind)
    )
      return
    if (['dm', 'invite', 'accept', 'hello', 'block'].includes(msg.kind) !== 'to' in msg) return
    // Serialize room decisions across reads, including concurrent joins and duel inputs.
    await this.ctx.blockConcurrencyWhile(async () => {
      const s = session(ws),
        now = Date.now(),
        store = this.ctx.storage
      const others = this.ctx
        .getWebSockets()
        .filter((w) => w !== ws && w.readyState === 1 && session(w).player)
      const members = others.map((w) => session(w).player!)
      const alert = (body: string) => send(ws, { kind: 'alert', body })
      const deliver = (event: News, includeSelf = false) => {
        for (const client of others)
          if (
            !session(client).blocked.includes(s.player!.name) &&
            !s.blocked.includes(session(client).player!.name)
          )
            send(client, event)
        if (includeSelf) send(ws, event)
      }
      const book = async () => (await store.get<Book>('book')) ?? { notes: [], routes: [], prints: [] }
      if (msg.kind === 'join' && !s.player) {
        const p = cleanPlayer(msg.player)
        if (!p || !available(s.mode, members, p.name)) {
          alert('Room full or name already taken')
          ws.close(4003, 'Unavailable')
          return
        }
        s.player = p
        s.last = now
        ws.serializeAttachment(s)
        const log = await book()
        const trailKeys = (await store.get<string[]>('routes')) ?? []
        const routes = trailKeys.length
          ? await store.get<Book['routes'][number]>(trailKeys)
          : new Map<string, Book['routes'][number]>()
        log.routes = trailKeys.flatMap((k) => routes.get(k) ?? [])
        log.prints = (await store.get<Book['prints']>('prints')) ?? []
        const keys = (await store.get<string[]>('photos')) ?? []
        const photos = keys.length ? await store.get<string>(keys) : new Map<string, string>()
        log.notes = log.notes
          .filter((n) => n.kind !== 'photo' || photos.has('photo' + n.at))
          .map((n) => (n.kind === 'photo' ? { ...n, body: photos.get('photo' + n.at)! } : n))
        send(ws, { kind: 'welcome', book: log, members, race: await store.get<Race>('race') })
        deliver({ kind: 'step', player: p })
        return
      }
      if (!s.player) return
      const me = s.player.name
      if (msg.kind === 'step') {
        const p = cleanPlayer(msg.player)
        if (!p || now - s.last < 450 || p.name !== me) return
        const delta = distance(s.player, p)
        const print = delta > W.step ? { x: p.x, z: p.z, yaw: p.yaw } : undefined
        if (print) {
          const prints = (await store.get<Book['prints']>('prints')) ?? []
          prints.push(print)
          await store.put('prints', prints.slice(-350))
        }
        const race = await store.get<Race>('race')
        if (race && !race.winner && now > race.start && Object.hasOwn(race.scores, me)) {
          race.scores[me] += Math.min(delta, Math.min(now - s.last, now - race.start) * 0.008)
          if (race.scores[me] >= W.race) race.winner = me
          await store.put('race', race)
          deliver({ kind: 'race', race }, true)
        }
        s.last = now
        s.player = p
        ws.serializeAttachment(s)
        deliver({ kind: 'step', player: p, print })
        return
      }
      // A server correction can arrive in the same task as a button tap.
      // Limit each stream independently so a refresh never swallows a strike.
      const stream = msg.kind === 'sync' ? 'lastSync' : msg.kind === 'hit' ? 'lastHit' : 'lastPost'
      if (now - (s[stream] ?? 0) < (msg.kind === 'hit' ? 95 : 280)) return
      s[stream] = now
      ws.serializeAttachment(s)
      if (msg.kind === 'race') {
        if (s.mode !== 'group' || members.length < 2)
          return alert('Bring at least three explorers to race.')
        const race: Race = {
          start: now + 4000,
          scores: Object.fromEntries([...members, s.player].map((m) => [m.name, 0])),
        }
        const old = await store.get<Race>('race')
        if (old && !old.winner && now - old.start < 180000) return alert('A race is already active.')
        await store.put('race', race)
        deliver({ kind: 'race', race }, true)
        return
      }
      const lookup = (name: string) => others.find((w) => session(w).player!.name === name)
      if (msg.kind === 'hit' || msg.kind === 'sync') {
        const match = await store.get<Match>('match')
        if (!match || match.state.winner !== -1) return
        const side = match.names.indexOf(me)
        if (side < 0) return
        advance(match.state, Math.max(0, Math.floor(((now - match.start) * W.fightRate) / 1000)))
        if (msg.kind === 'hit' && now >= match.start) act(match.state, side, msg.move)
        await store.put('match', match)
        const opponent = lookup(match.names[1 - side])
        if (opponent) send(opponent, { kind: 'duel', match })
        send(ws, { kind: 'duel', match })
        return
      }
      if ('to' in msg) {
        const client = lookup(msg.to)
        if (!client || s.blocked.includes(msg.to) || session(client).blocked.includes(me))
          return alert('Player unavailable.')
        if (msg.kind === 'block') {
          s.blocked.push(msg.to)
          ws.serializeAttachment(s)
          send(client, { kind: 'left', name: me })
          send(ws, { kind: 'left', name: msg.to })
          return
        }
        if (msg.kind === 'accept') {
          const other = session(client)
          if (other.challenge !== me) return alert('Invite expired.')
          const last = await store.get<Match>('match')
          if (last && last.state.winner === -1 && now - last.start < W.round * 1000)
            return alert('Another spar is active.')
          const match: Match = { names: [msg.to, me], start: now + 1000, state: duel() }
          other.challenge = undefined
          client.serializeAttachment(other)
          await store.put('match', match)
          send(ws, { kind: 'duel', match })
          send(client, { kind: 'duel', match })
          return
        }
        if (msg.kind === 'invite') {
          s.challenge = msg.to
          ws.serializeAttachment(s)
        }
        const body =
          msg.kind === 'dm' && typeof msg.body === 'string'
            ? msg.body.trim().slice(0, W.maxText)
            : msg.kind === 'invite'
              ? 'Friendly spar?'
              : 'Hello!'
        if (body) send(client, { kind: msg.kind, body, from: me })
        return
      }
      if (msg.kind === 'emote') {
        if (['Cuddle', 'Heart lantern', 'Story time', 'Wave'].includes(msg.body))
          deliver({ kind: 'emote', body: msg.body, from: me }, true)
        return
      }
      if (s.mode === 'nearby' && msg.kind !== 'route') return
      if (msg.kind === 'route') {
        const trail = cleanTrail(msg.trail, me)
        if (!trail) return alert('Invalid trail.')
        const keys = (await store.get<string[]>('routes')) ?? []
        keys.unshift('trail' + crypto.randomUUID())
        await store.put(keys[0], trail)
        if (keys.length > W.maxRoutes) await store.delete(keys.pop()!)
        await store.put('routes', keys)
        deliver({ kind: 'route', trail }, true)
        return
      }
      if (
        !('body' in msg) ||
        typeof msg.body !== 'string' ||
        !['entry', 'photo', 'story'].includes(msg.kind)
      )
        return
      const body = msg.body.trim()
      if (
        !body ||
        (msg.kind === 'photo'
          ? !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{10,85000}$/.test(body)
          : body.length > W.maxText)
      )
        return
      const note = { body, kind: msg.kind, from: me, at: now }
      const log = await book()
      if (msg.kind === 'photo') {
        const photos = (await store.get<string[]>('photos')) ?? []
        photos.unshift('photo' + now)
        await store.put(photos[0], body)
        if (photos.length > W.maxPhotos) await store.delete(photos.pop()!)
        await store.put('photos', photos)
      }
      log.notes = [{ ...note, body: msg.kind === 'photo' ? '' : body }, ...log.notes].slice(
        0,
        W.maxEntries,
      )
      await store.put('book', log)
      deliver({ kind: 'note', note }, true)
    })
  }
  async webSocketClose(ws: WebSocket) {
    const name = session(ws).player?.name
    if (!name) return
    const match = await this.ctx.storage.get<Match>('match')
    if (match?.names.includes(name)) await this.ctx.storage.delete('match')
    for (const other of this.ctx.getWebSockets()) if (other !== ws) send(other, { kind: 'left', name })
  }
}
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url)
    const path = /^\/api\/(duo|group|nearby)\/([A-Z0-9]{1,24})$/.exec(url.pathname)
    if (!path || req.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('Wildstep', { status: 404 })
    if (req.headers.get('Origin') !== url.origin || (path[1] !== 'nearby' && path[2].length < 10))
      return new Response('Unavailable', { status: 403 })
    return env.TRAILS.get(env.TRAILS.idFromName(path[1] + '/' + path[2])).fetch(req)
  },
} satisfies ExportedHandler<Env>
