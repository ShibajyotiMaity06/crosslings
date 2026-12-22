import assert from 'node:assert/strict'
import { base } from './browser.mjs'
import { setTimeout as delay } from 'node:timers/promises'
let cookie = ''
async function call(path, body, session = cookie) {
  const r = await fetch(base + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { cookie: session, 'content-type': 'application/json', origin: base },
    body: body && JSON.stringify({ op: crypto.randomUUID(), ...body }),
  })
  const out = await r.json()
  if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
  return { ...out, status: r.status }
}
const id = crypto.randomUUID()
const { save, code, status } = await call('create', { nick: 'River', op: id })
assert.equal(status, 201)
assert.ok(cookie)
assert.equal((await call('create', { nick: 'River', op: id }, '')).status, 409)
const first = cookie
const choose = { op: crypto.randomUUID(), revision: save.revision, action: { type: 'choose', egg: 1 } }
const [r1, r2] = await Promise.all([call('action', choose), call('action', choose)])
assert.deepEqual([r1.save.revision, r2.save.revision], [1, 1])
assert.equal((await call('action', { ...choose, op: crypto.randomUUID() })).status, 409)
assert.equal((await call('action', { revision: 1, action: { type: 'hatch' } })).status, 422)
const next = await call('recover', { code }, '')
assert.equal(next.save.id, save.id)
assert.equal((await call('state', undefined, first)).save, null)
assert.equal(next.save.choice, 1)
assert.equal((await call('state')).save.revision, 1)
console.log('Signup, session rotation, idempotent retries, stale revisions and warm timer passed')
await delay(30200)
const baby = await call('action', { revision: 1, action: { type: 'hatch' } })
assert.equal(baby.save.pets.length, 1)
const gather = { revision: 2, action: { type: 'gather', kind: 'shells' } }
await delay(310)
const batch = await Promise.all([call('action', gather), call('action', gather), call('action', gather)])
assert.equal(batch.filter((r) => r.status === 200).length, 1)
assert.equal((await call('state')).save.stock.shells, 1)
const newCode = (await call('rotate', {})).code
assert.notEqual(newCode, code)
assert.equal((await call('recover', { code }, '')).status, 404)
assert.equal((await call('recover', { code: newCode }, '')).save.active, baby.save.active)
console.log('Concurrent harvest awarded exactly one shell. Old recovery code retired.')
