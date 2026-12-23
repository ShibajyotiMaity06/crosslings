import { performance } from 'node:perf_hooks'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { seedRandom } from '../shared/genes.ts'
import { createSave, transition, active, settle } from '../shared/life.ts'
import { bridge as B, meetup as M, rules as R, day } from '../shared/config.ts'
import { advanceMeet, command, empty, joinRoom, view } from '../shared/meet.ts'

// Offline engine replay. This does not contact any server or estimate the
// latency of a deployed Worker. Normal tests cover validation and game rules.
const rng = seedRandom(173)
const start = performance.now()
const total = 1000
const data = {
  rooms: total,
  players: total * M.maxPhones,
  actions: 0,
  joins: 0,
  disconnects: 0,
  guests: 0,
  blocks: 0,
  returns: 0,
  recoveries: 0,
}
const bytes = [],
  latency = []
const nicknames = ['Ash', 'Lotus', 'Rose', 'Mint', 'Lime']
const epoch = 1797240000000
const measure = (x) => bytes.push(Buffer.byteLength(JSON.stringify(x)))
const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))]
const distinct = new Set()
for (let row = 0; row < total; row++) {
  const started = performance.now()
  const all = Object.create(null)
  const ids = nicknames.map(() => crypto.randomUUID())
  const code = 'TEST' + String(row).padStart(4, '0')
  const t = epoch + row * 3000
  const r = empty(t)
  const op = (index, a, when = t) => {
    const id = ids[index]
    advanceMeet(r, all, when)
    command(r, all, id, a, when, crypto.randomUUID(), rng)
    data.actions++
  }
  for (const [i, id] of ids.entries()) {
    const s = createSave(id, nicknames[i], t - day, rng)
    const egg = transition(s, { type: 'choose', egg: i % 3 }, t - day, rng)
    all[id] = transition(egg, { type: 'hatch' }, t - day + R.warm, rng)
    assert(!distinct.has(active(all[id]).id))
    distinct.add(active(all[id]).id)
    joinRoom(r, all, id, code)
    data.joins++
  }
  for (let j = 1; j < ids.length; j++) {
    op(j - 1, { type: 'exit', edge: 'right' })
    op(j, { type: 'enter', edge: 'left' })
  }
  const v = view(r, all, ids[0])
  assert.equal(v.members.length, 5)
  assert(v.members.every((m) => !('recent' in m) && !('stock' in m)))
  op(1, { type: 'offer', to: ids[2], give: 'berries', take: 'wood' })
  op(2, { type: 'accept', deal: r.deals[0].id })
  op(1, { type: 'go', to: ids[2] })
  advanceMeet(r, all, t + 3500)
  assert.equal(active(all[ids[1]]).location, ids[2])
  op(2, { type: 'greet', to: ids[1] }, t + 4100)
  op(1, { type: 'ball', to: ids[2] }, t + 4650)
  op(1, { type: 'share', to: ids[2] }, t + 4800)
  op(1, { type: 'go', to: ids[1] }, t + 5050)
  advanceMeet(r, all, t + 9000)
  assert.equal(active(all[ids[1]]).location, ids[1])
  // All five accounts start moving on overlapping routes.
  for (let i = 0; i < ids.length; i++)
    op(i, { type: 'go', to: ids[(i + 2 + (row % 2)) % 5] }, t + 10000 + i * 37)
  const when = t + 10000 + Math.round(rng() * 5200)
  const pivot = row % 5
  if (row % 4 === 0) {
    op(pivot, { type: 'hidden' }, when)
    data.disconnects++
    if (row % 8 === 0) {
      op(pivot, { type: 'visible' }, when + B.graceMs - 300)
      data.recoveries++
    }
  } else if (row % 4 === 1) {
    op(pivot, { type: 'block', to: ids[(pivot + 1) % 5] }, when)
    data.blocks++
  } else if (row % 4 === 2) {
    op(pivot, { type: 'raise' }, when)
    if (row % 8 === 2) op(pivot, { type: 'lower' }, when + B.warningMs - 20)
  } else {
    op(pivot, { type: 'leave' }, when)
  }
  const after = t + 39000
  advanceMeet(r, all, after)
  for (const peer of [...r.peers]) op(ids.indexOf(peer.id), { type: 'leave' }, after)
  assert.equal(r.walks.length, 0)
  for (const s of Object.values(all)) {
    assert.equal(s.pets.length, 1)
    assert(!s.travelling && !s.meeting)
    const p = active(s)
    const refs = Object.values(all).filter((h) => h.guests?.includes(s.id))
    if (p.location === s.id) {
      assert.equal(refs.length, 0)
      assert(!p.visit)
    } else {
      data.guests++
      assert.equal(refs.length, 1)
      assert.equal(refs[0].id, p.location)
      assert(p.visit.guestAt > 0)
    }
    measure(s)
  }
  for (const s of Object.values(all)) {
    const wasAway = !!active(s).visit
    settle(s, after + M.returnMs + 1)
    assert.equal(active(s).location, s.id)
    assert(!active(s).visit)
    assert.equal(s.pets.length, 1)
    if (wasAway) data.returns++
  }
  latency.push(performance.now() - started)
}
bytes.sort((a, b) => a - b)
latency.sort((a, b) => a - b)
assert.equal(data.guests, data.returns)
assert.equal(data.players, distinct.size)
const result = {
  ...data,
  seconds: (performance.now() - start) / 1000,
  medianSaveBytes: pct(bytes, 0.5),
  p95SaveBytes: pct(bytes, 0.95),
  p95RoomMs: pct(latency, 0.95),
}
await mkdir('test-results/stress', { recursive: true })
await writeFile('test-results/stress/replay.json', JSON.stringify(result, null, 2))
console.log(result)
