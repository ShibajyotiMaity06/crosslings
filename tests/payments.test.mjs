import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, createHmac } from 'node:crypto'
import { accountApi } from '../worker/accounts.ts'
import { sandbox } from '../worker/stripe.ts'
import { membership as M, rules as R, security } from '../shared/config.ts'
import { transition } from '../shared/life.ts'
import { genome } from '../shared/genetics.ts'

const uid = () => randomUUID().replaceAll('-', '')
const host = 'https://islands.example.invalid'
const keys = () => ({
  STRIPE_SECRET_KEY: 'sk_test_' + uid(),
  STRIPE_PRICE_ID: 'price_' + uid(),
  STRIPE_WEBHOOK_SECRET: 'whsec_' + uid(),
  STRIPE_TEST_ORIGIN: host,
})
// Exercise the real endpoint and its SQL in a fresh database per test. No
// external connection, real customer details, credentials or payment intent.
function database(t) {
  const file = new DatabaseSync(':memory:')
  t.after(() => file.close())
  file.exec('PRAGMA foreign_keys=ON')
  return {
    prepare(sql) {
      const cmd = file.prepare(sql)
      let params = []
      return {
        bind(...p) {
          params = p
          return this
        },
        first() {
          return cmd.get(...params) ?? null
        },
        run() {
          return { meta: cmd.run(...params) }
        },
        all() {
          return { results: cmd.all(...params) }
        },
      }
    },
    batch(commands) {
      file.exec('BEGIN')
      try {
        const out = commands.map((cmd) => cmd.run())
        file.exec('COMMIT')
        return out
      } catch (e) {
        file.exec('ROLLBACK')
        throw e
      }
    },
  }
}
async function player(t, env = keys(), origin = host) {
  const db = database(t)
  let cookie = ''
  async function call(data, path = 'support', status = 200) {
    const req = new Request(origin + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { origin, cookie, 'Content-Type': 'application/json' },
      body: data ? JSON.stringify({ op: randomUUID(), ...data }) : undefined,
    })
    const r = await accountApi(req, db, env)
    const info = await r.json()
    assert.equal(r.status, status, info.error)
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
    return info
  }
  const { save } = await call({ nick: 'Ridge' }, 'create', 201)
  const started = Date.now() - R.warm * 2
  const s = transition(
    transition({ ...save, changed: started }, { type: 'choose', egg: 0 }, started),
    { type: 'hatch' },
    started + R.warm,
  )
  // Three occupied places plus a waiting egg to exercise the server boundary.
  s.pets.push({ ...s.pets[0], id: 'second' }, { ...s.pets[0], id: 'third' })
  s.eggs = [
    {
      name: 'Fern',
      id: 'fourth',
      parents: [s.active],
      genome: genome(s.pets[0], s.biome),
      ready: started + R.warm,
      generation: 2,
      surprise: false,
    },
  ]
  db.prepare('UPDATE account SET state=?,revision=? WHERE id=?')
    .bind(JSON.stringify(s), s.revision, s.id)
    .run()
  return { db, call, env, s, read: async () => (await call(undefined, 'state')).save }
}
function checkout(t, ctx) {
  const { db, env } = ctx
  let session,
    beforeRead,
    network = 0,
    created = 0
  const original = globalThis.fetch
  t.after(() => {
    globalThis.fetch = original
  })
  globalThis.fetch = async (url, init) => {
    network++
    const address = new URL(url)
    assert.equal(address.origin, 'https://api.stripe.com')
    assert.equal(init.headers.get('authorization'), 'Bearer ' + env.STRIPE_SECRET_KEY)
    assert.equal(init.redirect, 'error')
    if (address.pathname === '/v1/checkout/sessions') {
      assert.equal(init.method, 'POST')
      const form = new URLSearchParams(init.body)
      const pledge = form.get('client_reference_id')
      assert.equal(form.get('subscription_data[metadata][pledge]'), pledge)
      assert.equal(init.headers.get('idempotency-key'), pledge)
      assert.equal(form.get('mode'), 'subscription')
      assert.equal(form.get('line_items[0][price]'), env.STRIPE_PRICE_ID)
      assert.equal(form.get('line_items[0][quantity]'), '1')
      assert.equal(form.get('success_url'), host + '/?view=camp&support=check')
      assert(!init.body.includes(ctx.s.id))
      created++
      session = {
        id: 'cs_test_' + uid(),
        livemode: false,
        status: 'open',
        mode: 'subscription',
        url: 'https://checkout.stripe.com/c/pay/example',
        client_reference_id: pledge,
        subscription: null,
        payment_status: 'unpaid',
      }
    } else if (init.method === 'GET') {
      assert.equal(address.pathname, '/v1/checkout/sessions/' + session.id)
      assert.equal(address.searchParams.get('expand[]'), 'subscription.latest_invoice')
      const copy = structuredClone(session)
      await beforeRead?.()
      return Response.json(copy)
    } else if (init.method === 'DELETE') {
      assert.equal(address.pathname, '/v1/subscriptions/' + session.subscription.id)
      session.subscription.status = 'canceled'
      return Response.json(session.subscription)
    } else {
      assert.equal(address.pathname, '/v1/checkout/sessions/' + session.id + '/expire')
      session.status = 'expired'
    }
    return Response.json(session)
  }
  const pay = () => {
    session.status = 'complete'
    session.payment_status = 'paid'
    session.subscription = {
      id: 'sub_' + uid(),
      livemode: false,
      status: 'active',
      metadata: { pledge: session.client_reference_id },
      items: {
        has_more: false,
        data: [
          {
            current_period_end: Math.floor(Date.now() / 1000) + 3600,
            quantity: 1,
            price: {
              id: env.STRIPE_PRICE_ID,
              livemode: false,
              recurring: { interval: 'month', interval_count: 1 },
            },
          },
        ],
      },
      latest_invoice: { status: 'paid', amount_paid: 100, livemode: false },
    }
    return session.subscription
  }
  async function notify(options = {}) {
    const {
      type = 'invoice.paid',
      live = false,
      tag = session?.client_reference_id,
      time = Math.floor(Date.now() / 1000),
      tamper = false,
      status = 200,
    } = options
    const metadata = { pledge: tag }
    const item = { livemode: live, metadata, parent: { subscription_details: { metadata } } }
    const data = JSON.stringify({ object: 'event', type, livemode: live, data: { object: item } })
    const sig = createHmac('sha256', env.STRIPE_WEBHOOK_SECRET)
      .update(time + '.' + data)
      .digest('hex')
    const req = new Request(host + '/api/stripe', {
      method: 'POST',
      headers: {
        'stripe-signature': 't=' + time + ',v1=' + '0'.repeat(64) + ',v1=' + sig,
      },
      body: tamper ? data + ' ' : data,
    })
    const res = await accountApi(req, db, env)
    assert.equal(res.status, status, (await res.json()).error)
  }
  return {
    pay,
    notify,
    get session() {
      return session
    },
    get created() {
      return created
    },
    get network() {
      return network
    },
    conflict(fn) {
      beforeRead = fn
    },
  }
}
test('test credentials, configured host and encrypted transport are all mandatory', async (t) => {
  const env = keys()
  const url = new URL(host)
  assert.ok(sandbox(url, env))
  assert(!sandbox(url, { ...env, STRIPE_SECRET_KEY: 'sk_live_' + uid() }))
  assert(!sandbox(new URL('http://localhost'), env))
  assert(!sandbox(url, { ...env, STRIPE_TEST_ORIGIN: host + '.invalid' }))
  const ctx = await player(t, {}, host)
  const { call, s } = ctx
  assert.equal((await call({ kind: 'status' })).mode, 'off')
  await call(
    { kind: 'start', revision: s.revision, style: 'lunar', mode: 'preview', paid: true },
    'support',
    422,
  )
  assert.equal((await ctx.read()).membership, undefined)
})
test('local preview ignores injected fields, opens the waiting slot once and preserves that pet on cancellation', async (t) => {
  const { call, s, read } = await player(t, {}, 'http://localhost:5173')
  const start = {
    kind: 'start',
    revision: s.revision,
    style: 'rose',
    until: 9999999999999,
    mode: 'test',
    shells: 100,
  }
  const r = await call(start)
  assert.equal(r.mode, 'preview')
  assert.equal(r.save.membership.source, 'preview')
  assert(Math.abs(r.save.membership.until - Date.now() - M.previewMs) < 3000)
  assert.equal(r.save.pets.length, 4)
  assert.deepEqual(r.save.stock, s.stock)
  await call(start, 'support', 409)
  const final = await call({ kind: 'end', revision: r.save.revision })
  assert.equal(final.save.membership, undefined)
  assert.equal((await read()).pets[3].id, 'fourth')
  await call({ kind: 'style', revision: final.save.revision, style: 'rose' }, 'support', 422)
})
test('unverified, stale, unrelated and live events never reach the provider', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  await c.notify({ tamper: true, status: 400 })
  for (const sign of [1, -1])
    await c.notify({
      time: Math.floor(Date.now() / 1000) + sign * (security.signatureToleranceSeconds + 2),
      status: 400,
    })
  await c.notify({ tag: 'a'.repeat(64), live: true })
  await c.notify({ tag: 'b'.repeat(64) })
  await c.notify({ type: 'payment_intent.succeeded' })
  assert.equal(c.network, 0)
  assert.equal((await ctx.read()).membership, undefined)
})
test('paid monthly test subscription grants once through signed reconciliation and ends immediately', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  const { call, s, read } = ctx
  const { save, redirect } = await call({
    kind: 'start',
    style: 'cedar',
    price: 'fake',
    revision: s.revision,
  })
  assert.equal(save.membership.until, 0)
  assert.equal(save.pets.length, 3)
  assert.equal(redirect, c.session.url)
  assert(!JSON.stringify(save).includes(c.session.id))
  await c.notify({ type: 'checkout.session.completed' })
  assert.equal((await read()).membership.until, 0)
  const sub = c.pay()
  await c.notify()
  const active = await read()
  assert.equal(active.membership.until, sub.items.data[0].current_period_end * 1000)
  assert.equal(active.pets.length, 4)
  await c.notify()
  assert.equal((await read()).revision, active.revision)
  const change = await call({ kind: 'style', style: 'rose', revision: active.revision })
  assert.equal(change.save.membership.style, 'rose')
  await call({ kind: 'delete', confirm: s.id, revision: change.save.revision }, 'safety', 422)
  const ended = await call({ kind: 'end', revision: change.save.revision, subscription: 'sub_forged' })
  assert.equal(sub.status, 'canceled')
  assert.equal(ended.save.membership, undefined)
  assert.equal(ended.save.pets.length, 4)
  const n = c.network
  await c.notify()
  assert.equal(c.network, n)
  assert.equal((await read()).membership, undefined)
  await call({ kind: 'delete', confirm: s.id, revision: ended.save.revision }, 'safety')
  assert.equal(await read(), null)
})
test('open checkout can be resumed and expired without creating a second subscription', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  const { call, s } = ctx
  const first = await call({ kind: 'start', style: 'lunar', revision: s.revision })
  const revision = first.save.revision
  await call({ kind: 'start', style: 'rose', revision }, 'support', 422)
  const again = await call({ kind: 'refresh', revision })
  assert.equal(again.redirect, first.redirect)
  assert.equal(c.created, 1)
  await call({ kind: 'end', revision })
  assert.equal(c.session.status, 'expired')
  assert.equal((await ctx.read()).membership, undefined)
})
test('wrong price, unpaid, zero, past due, multiple items and expired periods grant nothing', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  const { call, s } = ctx
  await call({ kind: 'start', style: 'lunar', revision: s.revision })
  for (const mutate of [
    (s) => (s.items.data[0].price.id = 'price_wrong'),
    (s) => (s.latest_invoice.status = 'open'),
    (s) => (s.latest_invoice.amount_paid = 0),
    (s) => (s.status = 'past_due'),
    (s) => (s.items.data[0].quantity = 2),
    (s) => (s.items.has_more = true),
    (s) => (s.items.data[0].current_period_end = 1),
    (s) => (s.items.data[0].price.recurring.interval = 'year'),
    (s) => (s.latest_invoice.livemode = true),
  ]) {
    mutate(c.pay())
    await c.notify()
    assert.equal((await ctx.read()).membership.until, 0)
  }
})
test('failed renewals revoke access and an old payment event cannot undo cancellation', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  await ctx.call({ kind: 'start', style: 'rose', revision: ctx.s.revision })
  const sub = c.pay()
  await c.notify()
  sub.status = 'past_due'
  await c.notify({ type: 'invoice.payment_failed' })
  assert.equal((await ctx.read()).membership.until, 0)
  assert.equal((await ctx.read()).pets.length, 4)
  sub.status = 'active'
  sub.items.data[0].current_period_end += 3600
  await c.notify()
  const paid = await ctx.read()
  assert(paid.membership.until > Date.now())
  sub.status = 'canceled'
  await c.notify({ type: 'customer.subscription.deleted' })
  const old = c.session.client_reference_id
  const next = await ctx.read()
  assert.equal(next.membership, undefined)
  await ctx.call({ kind: 'start', style: 'cedar', revision: next.revision })
  const n = c.network
  await c.notify({ tag: old })
  assert.equal(c.network, n)
  assert.equal((await ctx.read()).membership.until, 0)
})
test('racing account updates preserve the newer revision and allow a webhook retry', async (t) => {
  const ctx = await player(t)
  const c = checkout(t, ctx)
  await ctx.call({ kind: 'start', style: 'rose', revision: ctx.s.revision })
  c.pay()
  c.conflict(async () => {
    c.conflict()
    const s = await ctx.read()
    await ctx.call({ action: { type: 'feed' }, revision: s.revision }, 'action')
  })
  await c.notify({ status: 409 })
  const after = await ctx.read()
  assert.equal(after.membership.until, 0)
  await c.notify()
  const retry = await ctx.read()
  assert(retry.membership.until > Date.now())
  assert.equal(retry.stock.berries, ctx.s.stock.berries - 1)
})
