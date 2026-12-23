import { batch } from './fixtures.mjs'
import { base } from './browser.mjs'
import { moderation as M } from '../shared/config.ts'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const [a, b, c, d, e] = await batch(5)
const state = async (p) => (await p.call('state')).save
const invite = async (p) => p.call('passage', { kind: 'issue', revision: (await state(p)).revision })
const accept = async (p, link) =>
  p.call('passage', { kind: 'accept', link, revision: (await state(p)).revision })
const safety = async (p, kind, other, extra = {}) =>
  p.call('safety', { kind, target: other?.id, revision: (await state(p)).revision, ...extra })
const erase = (p) => safety(p, 'delete', null, { confirm: p.id })
const before = await state(a)
const unchanged = structuredClone(before.stock)
for (const action of [
  { type: 'choose', egg: 0 },
  { type: 'gather', kind: 'coins' },
  { type: 'hatch' },
  { type: 'build', kind: 'pond' },
  { type: 'credit', shells: 100 },
]) {
  await assert.rejects(a.call('action', { revision: before.revision, action }), /422/)
}
assert.deepEqual((await state(a)).stock, unchanged)
await assert.rejects(safety(a, 'block', c), /422/)
await assert.rejects(safety(a, 'report', c, { reason: M.reasons[0] }), /422/)
await assert.rejects(safety(a, 'delete', c, { confirm: c.id }), /422/)
await assert.rejects(safety(a, 'delete', null, { confirm: a.id, revision: 0 }), /409/)
assert.equal((await state(a)).id, a.id)
const caller = await invite(a)
await accept(b, caller.link)
const dup = await Promise.allSettled(
  [0, 1, 2].map(() => safety(b, 'report', a, { reason: M.reasons[0] })),
)
assert.equal(dup.filter((r) => r.status === 'fulfilled').length, 1)
await assert.rejects(safety(a, 'report', b, { reason: 'a typed message' }), /422/)
await safety(a, 'block', b)
assert.equal((await state(a)).pets[0].location, a.id)
assert.equal((await state(b)).guests.length, 0)
const blockedInvite = await invite(b)
await assert.rejects(a.call('passage', { kind: 'check', link: blockedInvite.link }), /422/)
await assert.rejects(accept(a, blockedInvite.link), /422/)
console.log(
  'Invalid actions, self-only deletion, report deduplication, blocking and private previews passed',
)
function connect(person, code) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/meet/' + code, {
      headers: { origin: base, cookie: person.cookie },
    })
    ws.once('message', (raw) => resolve({ ws, frame: JSON.parse(raw.toString()) }))
    ws.once('error', reject)
  })
}
const code = Array.from(
  crypto.getRandomValues(new Uint8Array(8)),
  (v) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32],
).join('')
const first = await connect(a, code)
assert(first.frame.room)
await assert.rejects(erase(a), /422/)
const second = await connect(b, code)
assert(second.frame.error)
assert(!second.frame.room)
second.ws.close()
first.ws.send(JSON.stringify({ type: 'leave', op: crypto.randomUUID() }))
await new Promise((resolve) => first.ws.once('close', resolve))
console.log('Blocked meetup joins refused and deletion refused in a live room')
const one = await invite(c),
  two = await invite(d)
await accept(e, one.link)
await accept(e, two.link)
assert.equal((await state(e)).guests.length, 2)
await erase(c)
assert.deepEqual((await state(e)).guests, [d.id])
assert.equal(await state(c), null)
const old = await state(d)
const hostState = await state(e)
const racing = await Promise.allSettled([
  e.call('safety', { kind: 'delete', confirm: e.id, revision: hostState.revision }),
  e.call('guests', {
    revision: hostState.revision,
    action: { owner: d.id, kind: 'dress', outfit: 'Blue bow' },
  }),
])
assert.equal(racing.filter((r) => r.status === 'fulfilled').length, 1)
if (await state(e)) await erase(e)
await wait(250)
const after = await state(d)
assert.equal(after.pets[0].location, d.id)
assert.equal(after.pets[0].id, old.pets[0].id)
assert.equal(after.pets[0].visit, undefined)
assert.equal(after.pets.length, 1)
assert.equal(await state(e), null)
await Promise.all([a, b, d].map(erase))
for (const p of [a, b, c, d, e]) assert.equal(await state(p), null)
console.log(
  'Deleted a visitor, raced deletion with an outfit change, verified other visitor returned. Test accounts removed.',
)
