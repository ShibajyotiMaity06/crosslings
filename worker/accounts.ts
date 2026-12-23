import { passage } from './passages'
import { safetyApi } from './safety'
import {
  type Save,
  type Action,
  createSave,
  transition,
  RuleError,
  settle,
  requireRule,
} from '../shared/life'
import { security, rules as R } from '../shared/config'
import { guestApi } from './group'

const accounts = `CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, verifier TEXT UNIQUE NOT NULL,
  revision INTEGER NOT NULL, state TEXT NOT NULL, last_op TEXT NOT NULL DEFAULT '',
  expires INTEGER NOT NULL, created INTEGER NOT NULL, signup TEXT NOT NULL UNIQUE
)`
export type Row = { id: string; token: string; state: string; revision: number; last_op: string }
const cols = 'id,token,revision,state,last_op'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const random = (n: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => alphabet[v % alphabet.length]).join('')
const code = () => random(security.recoveryLength)
const pretty = (s: string) => s.match(/.{1,4}/g)!.join('-')
const encoder = new TextEncoder()
export async function digest(value: string) {
  const data = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(data), (v) => v.toString(16).padStart(2, '0')).join('')
}
export function reply(data: object, status = 200, cookie?: string) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify({ ...data, now: Date.now() }), { status, headers })
}
export function session(req: Request, value: string) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
  return (
    'crosslings=' +
    value +
    '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    (value ? security.sessionSeconds : 0) +
    secure
  )
}
export function fromRow(row: Row): Save {
  const save: Save = JSON.parse(row.state)
  settle(save, Date.now())
  return save
}
export async function readAccount(db: D1Database, id: string) {
  return db
    .prepare('SELECT ' + cols + ' FROM account WHERE id=?')
    .bind(id)
    .first<Row>()
}
export async function auth(db: D1Database, req: Request) {
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)crosslings=([A-Z2-9]{48})(?:;|$)/)?.[1]
  if (!token) return null
  return db
    .prepare('SELECT ' + cols + ' FROM account WHERE token=? AND expires>?')
    .bind(await digest(token), Date.now())
    .first<Row>()
}
function clean(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)
}
export async function saveRow(db: D1Database, s: Save, row: Row, op: string) {
  const res = await db
    .prepare('UPDATE account SET state=?,revision=?,last_op=? WHERE id=? AND revision=? AND token=?')
    .bind(JSON.stringify(s), s.revision, op, row.id, row.revision, row.token)
    .run()
  return res.meta.changes === 1
}
export function secureRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
}
async function endpoint(req: Request, db: D1Database) {
  const u = new URL(req.url),
    route = u.pathname
  if (req.method === 'GET' && route === '/api/state') {
    const row = await auth(db, req)
    return reply({ save: row ? fromRow(row) : null })
  }
  if (req.method !== 'POST' || req.headers.get('origin') !== u.origin)
    return reply({ error: 'Request refused.' }, 403)
  if (
    req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(req.headers.get('content-length')) > security.maxBody
  )
    return reply({ error: 'Invalid request.' }, 400)
  const reader = req.body?.getReader()
  requireRule(reader, 'Missing request.')
  const decoder = new TextDecoder()
  let raw = '',
    bytes = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    bytes += chunk.value.byteLength
    if (bytes > security.maxBody) {
      void reader.cancel().catch(() => {})
      return reply({ error: 'Invalid request.' }, 400)
    }
    raw += decoder.decode(chunk.value, { stream: true })
  }
  raw += decoder.decode()
  const body = JSON.parse(raw)
  requireRule(body && typeof body === 'object' && clean(body.op), 'Invalid request.')
  const t = Date.now(),
    expiry = t + security.sessionSeconds * 1000
  if (route === '/api/create') {
    const secret = code(),
      token = random(48)
    const save = createSave(crypto.randomUUID(), body.nick, t, secureRandom)
    await db.prepare(accounts).run()
    if (await auth(db, req))
      return reply({ error: 'This device already has an island. Reload to continue.' }, 409)
    const res = await db
      .prepare(
        'INSERT INTO account (id,token,verifier,revision,state,created,expires,signup) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(signup) DO NOTHING',
      )
      .bind(
        save.id,
        await digest(token),
        await digest(secret),
        save.revision,
        JSON.stringify(save),
        t,
        expiry,
        body.op,
      )
      .run()
    if (res.meta.changes !== 1)
      return reply({ error: 'Already received. Reload to check your island.' }, 409)
    return reply({ save, code: pretty(secret) }, 201, session(req, token))
  }
  if (route === '/api/recover') {
    const secret = String(body.code || '')
      .toUpperCase()
      .replace(/[-\s]/g, '')
    requireRule(secret.length === security.recoveryLength, 'Check the recovery code and try again.')
    const token = random(48)
    const row = await db
      .prepare('UPDATE account SET token=?,expires=? WHERE verifier=? RETURNING ' + cols)
      .bind(await digest(token), expiry, await digest(secret))
      .first<Row>()
    if (!row) return reply({ error: 'Check the recovery code and try again.' }, 404)
    return reply({ save: fromRow(row) }, 200, session(req, token))
  }
  const row = await auth(db, req)
  if (!row)
    return reply({ error: 'Session expired. Reload and use your recovery code.' }, 401, session(req, ''))
  if (route === '/api/passage') return passage(db, row, body)
  if (route === '/api/safety') return safetyApi(req, db, row, body)
  if (route === '/api/guests') return guestApi(db, row, body)
  if (route === '/api/rotate') {
    const secret = code()
    const res = await db
      .prepare('UPDATE account SET verifier=?,last_op=? WHERE id=? AND token=? AND last_op<>?')
      .bind(await digest(secret), body.op, row.id, row.token, body.op)
      .run()
    if (res.meta.changes !== 1) return reply({ error: 'Could not renew the code. Try again.' }, 409)
    return reply({ code: pretty(secret) })
  }
  if (route !== '/api/action') return reply({ error: 'Unknown action.' }, 404)
  const prev = fromRow(row)
  if (row.last_op === body.op) return reply({ save: prev })
  if (body.revision !== row.revision)
    return reply({ save: prev, error: 'Island updated. Try again.' }, 409)
  requireRule(body.action && typeof body.action.type === 'string', 'Choose an action.')
  requireRule(t - prev.changed >= R.minActionMs || !prev.pets.length, 'Give it a moment.')
  const s = transition(prev, body.action as Action, t, secureRandom)
  if (!(await saveRow(db, s, row, body.op))) {
    const current = await auth(db, req)
    if (current && current.last_op === body.op) return reply({ save: fromRow(current) })
    return reply({ save: current ? fromRow(current) : null, error: 'Island updated. Try again.' }, 409)
  }
  return reply({ save: s })
}
export async function accountApi(req: Request, db: D1Database) {
  try {
    return await endpoint(req, db)
  } catch (e) {
    if (e instanceof RuleError) return reply({ error: e.message }, 422)
    if (e instanceof SyntaxError) return reply({ error: 'Invalid request.' }, 400)
    const msg = e instanceof Error ? e.message : ''
    if (msg.includes('Island changed.'))
      return reply({ error: 'Island changed. Reload and try again.' }, 409)
    if (/limit|quota|exceeded/i.test(msg))
      return reply({ error: 'Daily free limit reached. Please try again after midnight UTC.' }, 429)
    if (msg.includes('no such table') && new URL(req.url).pathname === '/api/recover')
      return reply({ error: 'Check your recovery code.' }, 404)
    return reply({ error: 'Saving is unavailable. Check your connection and try again.' }, 503)
  }
}
