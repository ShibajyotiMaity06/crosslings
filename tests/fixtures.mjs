import { base } from './browser.mjs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
export async function player(n) {
  const nick = ['Basil', 'Coral', 'Olive', 'Sage', 'Moss', 'Finch'][n]
  let cookie
  async function call(path, data) {
    const r = await fetch(base + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Origin: base, ...(cookie ? { cookie } : {}) },
      body: data ? JSON.stringify({ op: crypto.randomUUID(), ...data }) : undefined,
    })
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
    const text = await r.text()
    if (!r.ok) throw Error(path + ' ' + r.status + ' ' + text.slice(0, 120))
    return JSON.parse(text)
  }
  const s = await call('create', { nick })
  const chosen = await call('action', { revision: 0, action: { type: 'choose', egg: n % 3 } })
  return {
    id: s.save.id,
    nick,
    cookie,
    call,
    code: s.code,
    async hatch() {
      await delay(Math.max(0, chosen.save.warming - Date.now() + 30200))
      const baby = await call('action', { revision: 1, action: { type: 'hatch' } })
      assert.equal(baby.save.pets.length, 1)
      return baby.save
    },
  }
}
export async function batch(n) {
  const group = await Promise.all(Array.from({ length: n }, (_, i) => player(i)))
  console.log(n, 'islands prepared. Waiting for real 30s hatch timers.')
  await Promise.all(group.map((k) => k.hatch()))
  return group
}
