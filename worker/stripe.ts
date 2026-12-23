import { security } from '../shared/config'

// Worker-only. The pinned API, exact HTTPS origin and test key prefix are
// deliberate. This build must never create a live Checkout Session.
export type TestKeys = {
  STRIPE_SECRET_KEY?: string
  STRIPE_WEBHOOK_SECRET?: string
  STRIPE_PRICE_ID?: string
  STRIPE_TEST_ORIGIN?: string
}
type Keys = Required<TestKeys>
const version = '2026-12-16.endive'
export type CheckoutRef = { owner: string; pledge: string; checkout: string }
export type TestStatus = { until: number; ended?: boolean; redirect?: string }
type Item = {
  quantity: number
  current_period_end: number
  price: { id: string; livemode: boolean; recurring?: { interval: string; interval_count: number } }
}
type Subscription = {
  id: string
  livemode: boolean
  metadata?: { pledge?: string }
  status: string
  items: { data: Item[]; has_more: boolean }
  latest_invoice?: { status: string; amount_paid: number; livemode: boolean }
}
type Session = {
  id: string
  mode: string
  livemode: boolean
  client_reference_id: string
  status: string
  url?: string
  payment_status: string
  subscription?: Subscription
}
export function sandbox(u: URL, env: TestKeys) {
  const k = env as Keys
  if (
    u.protocol !== 'https:' ||
    u.origin !== k.STRIPE_TEST_ORIGIN ||
    !/^sk_test_[a-zA-Z0-9]+$/.test(k.STRIPE_SECRET_KEY) ||
    !/^price_[a-zA-Z0-9]+$/.test(k.STRIPE_PRICE_ID) ||
    !/^whsec_[a-zA-Z0-9]+$/.test(k.STRIPE_WEBHOOK_SECRET)
  )
    return
  return new StripeTest(k)
}

function check(value: unknown): asserts value {
  if (!value) throw Error('Unverified test checkout')
}
function checkoutUrl(s: Session) {
  check(s.url && new URL(s.url).origin === 'https://checkout.stripe.com')
  return s.url
}
function confirmSession(s: Session, pledge: string) {
  check(
    s.livemode === false &&
      s.mode === 'subscription' &&
      /^cs_test_[a-zA-Z0-9]+$/.test(s.id) &&
      s.client_reference_id === pledge,
  )
}

const utf = new TextEncoder()
export class StripeTest {
  constructor(private keys: Keys) {}
  private async api<T>(
    path: string,
    method = 'GET',
    fields?: Record<string, string>,
    key?: string,
  ): Promise<T> {
    const abort = new AbortController()
    const stop = setTimeout(() => abort.abort(), security.stripeTimeoutMs)
    try {
      const headers = new Headers({
        Authorization: 'Bearer ' + this.keys.STRIPE_SECRET_KEY,
        'Stripe-Version': version,
      })
      if (key) headers.set('Idempotency-Key', key)
      if (fields) headers.set('Content-Type', 'application/x-www-form-urlencoded')
      const r = await fetch('https://api.stripe.com/v1/' + path, {
        method,
        headers,
        redirect: 'error',
        signal: abort.signal,
        body: fields ? new URLSearchParams(fields).toString() : undefined,
      })
      if (!r.ok) throw Error('Test checkout unavailable')
      return (await r.json()) as T
    } finally {
      clearTimeout(stop)
    }
  }
  async create(pledge: string) {
    const home = this.keys.STRIPE_TEST_ORIGIN + '/?view=camp&support='
    const s = await this.api<Session>(
      'checkout/sessions',
      'POST',
      {
        mode: 'subscription',
        'line_items[0][price]': this.keys.STRIPE_PRICE_ID,
        'line_items[0][quantity]': '1',
        'payment_method_types[0]': 'card',
        'metadata[pledge]': pledge,
        'subscription_data[metadata][pledge]': pledge,
        client_reference_id: pledge,
        success_url: home + 'check',
        cancel_url: home + 'back',
      },
      pledge,
    )
    confirmSession(s, pledge)
    check(s.status === 'open')
    return { checkout: s.id, redirect: checkoutUrl(s) }
  }
  // Re-read the provider's current state even on a signed event. Deliveries
  // can be duplicated or arrive out of order. Never grant from a return URL.
  async inspect(ref: CheckoutRef, cancel = false): Promise<TestStatus> {
    check(/^cs_test_[a-zA-Z0-9]+$/.test(ref.checkout))
    const path = 'checkout/sessions/' + ref.checkout
    const s = await this.api<Session>(path + '?expand[]=subscription.latest_invoice')
    confirmSession(s, ref.pledge)
    check(s.id === ref.checkout)
    const ended = { until: 0, ended: true }
    if (s.status === 'expired') return ended
    if (s.status === 'open') {
      if (!cancel) return { until: 0, redirect: checkoutUrl(s) }
      const closed = await this.api<Session>(path + '/expire', 'POST', {}, 'expire-' + ref.pledge)
      confirmSession(closed, ref.pledge)
      check(closed.id === s.id && closed.status === 'expired')
      return ended
    }
    const sub = s.subscription
    check(
      s.status === 'complete' &&
        sub &&
        sub.livemode === false &&
        /^sub_[a-zA-Z0-9]+$/.test(sub.id) &&
        sub.metadata?.pledge === ref.pledge,
    )
    if (sub.status === 'canceled' || sub.status === 'incomplete_expired') return ended
    if (cancel) {
      const gone = await this.api<Subscription>('subscriptions/' + sub.id, 'DELETE')
      check(gone.id === sub.id && gone.livemode === false && gone.status === 'canceled')
      return ended
    }
    const item = sub.items?.data[0],
      inv = sub.latest_invoice,
      price = item?.price
    if (
      s.payment_status !== 'paid' ||
      sub.status !== 'active' ||
      sub.items?.data.length !== 1 ||
      sub.items.has_more !== false ||
      item.quantity !== 1 ||
      price?.id !== this.keys.STRIPE_PRICE_ID ||
      price.livemode !== false ||
      price.recurring?.interval !== 'month' ||
      price.recurring.interval_count !== 1 ||
      inv?.livemode !== false ||
      inv.status !== 'paid' ||
      !Number.isSafeInteger(inv.amount_paid) ||
      inv.amount_paid <= 0 ||
      !Number.isSafeInteger(item.current_period_end)
    )
      return { until: 0 }
    const until = item.current_period_end * 1000
    return { until: Number.isSafeInteger(until) && until > Date.now() ? until : 0 }
  }

  // Verify the bounded, original request bytes. Web Crypto performs the MAC
  // comparison. A rotated signing key can produce several v1 signatures.
  async signed(header: string, bytes: Uint8Array) {
    const fields = header.split(',').map((x) => x.trim().split('='))
    const ts = fields.find(([name]) => name === 't')?.[1]
    if (
      !ts ||
      !/^\d+$/.test(ts) ||
      Math.abs(Date.now() / 1000 - Number(ts)) > security.signatureToleranceSeconds
    )
      return false
    const prefix = utf.encode(ts + '.')
    const payload = new Uint8Array(prefix.length + bytes.length)
    payload.set(prefix)
    payload.set(bytes, prefix.length)
    const key = await crypto.subtle.importKey(
      'raw',
      utf.encode(this.keys.STRIPE_WEBHOOK_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    for (const [kind, hex] of fields) {
      if (kind !== 'v1' || !hex || !/^[0-9a-f]{64}$/i.test(hex)) continue
      const mac = Uint8Array.from(hex.match(/../g)!, (x) => parseInt(x, 16))
      if (await crypto.subtle.verify('HMAC', key, mac, payload)) return true
    }
    return false
  }
}
export function eventPledge(bytes: Uint8Array): string | undefined {
  const event = JSON.parse(new TextDecoder().decode(bytes))
  const item = event?.data?.object
  if (event?.livemode !== false || item?.livemode !== false || event.object !== 'event') return
  let pledge: unknown
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.expired':
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      pledge = item.metadata?.pledge
      break
    case 'invoice.paid':
    case 'invoice.payment_failed':
    case 'invoice.voided':
    case 'invoice.marked_uncollectible':
      pledge = item.parent?.subscription_details?.metadata?.pledge
      break
  }
  if (typeof pledge === 'string' && /^[a-f0-9]{64}$/.test(pledge)) return pledge
}
