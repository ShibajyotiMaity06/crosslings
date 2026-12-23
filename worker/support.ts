import { security, membership as M, type Thread } from '../shared/config'
import { requireRule, type Save } from '../shared/life'
import { hatchReady } from '../shared/genetics'
import { design } from '../shared/membership'
import { fromRow, readAccount, reply, saveRow, digest, type Row } from './accounts'
import { readBody } from './body'
import { eventPledge, sandbox, type CheckoutRef, type TestKeys, type StripeTest } from './stripe'

type SupportAction = {
  kind: 'status' | 'start' | 'style' | 'end' | 'refresh'
  revision?: number
  style?: Thread
  op: string
}
const orders = `CREATE TABLE IF NOT EXISTS test_checkout (
  owner TEXT PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
  pledge TEXT UNIQUE NOT NULL, checkout TEXT UNIQUE NOT NULL
)`
function stale() {
  return reply({ error: 'Island changed. Reopen Support to check the latest status.' }, 409)
}
function local(url: URL, k: TestKeys) {
  return (
    !k.STRIPE_SECRET_KEY &&
    !k.STRIPE_PRICE_ID &&
    !k.STRIPE_WEBHOOK_SECRET &&
    !k.STRIPE_TEST_ORIGIN &&
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  )
}
// The receipt, revision check and private Checkout binding commit together.
// Never hand out a URL for a checkout that failed the account check.
async function bindOrder(db: D1Database, row: Row, s: Save, ref: CheckoutRef, remove = false) {
  const stamp = crypto.randomUUID()
  s.revision++
  const guard = 'SELECT 1 FROM account WHERE id=? AND revision=? AND last_op=?'
  const action = remove
    ? db
        .prepare('DELETE FROM test_checkout WHERE owner=? AND pledge=? AND EXISTS (' + guard + ')')
        .bind(s.id, ref.pledge, s.id, s.revision, stamp)
    : db
        .prepare(
          'INSERT INTO test_checkout(owner,pledge,checkout) SELECT ?,?,? WHERE EXISTS (' + guard + ')',
        )
        .bind(s.id, ref.pledge, ref.checkout, s.id, s.revision, stamp)
  const [changed, linked] = await db.batch([
    db
      .prepare('UPDATE account SET state=?,revision=?,last_op=? WHERE id=? AND revision=? AND token=?')
      .bind(JSON.stringify(s), s.revision, stamp, s.id, row.revision, row.token),
    action,
  ])
  return changed.meta.changes === 1 && linked.meta.changes === 1
}

async function sync(db: D1Database, row: Row, ref: CheckoutRef, processor: StripeTest, end: boolean) {
  const s = fromRow(row)
  const m = s.membership
  requireRule(m?.source === 'test' && ref.owner === row.id, 'Check your test membership.')
  const status = await processor.inspect(ref, end)
  if (status.ended) {
    delete s.membership
    if (!(await bindOrder(db, row, s, ref, true))) return
  } else if (m.until !== status.until) {
    const active = !!design(s, Date.now())
    m.until = status.until
    if (!active && status.until) hatchReady(s, Date.now(), true)
    s.revision++
    if (!(await saveRow(db, s, row, crypto.randomUUID()))) return
  }
  return { save: s, redirect: status.redirect }
}

export async function supportApi(u: URL, db: D1Database, row: Row, a: SupportAction, keys: TestKeys) {
  const s = fromRow(row)
  const service = sandbox(u, keys)
  const mode = service ? 'test' : local(u, keys) ? 'preview' : 'off'
  const m = s.membership
  if (a.kind === 'status') return reply({ save: s, mode })
  requireRule(s.pets.length, 'Hatch a companion first.')
  if (a.revision !== row.revision)
    return reply({ save: s, error: 'Check your latest island and try again.' }, 409)
  if (a.kind === 'start' || a.kind === 'style') {
    const style = a.style
    requireRule(style && M.styles.includes(style), 'Choose a thread.')
    if (a.kind === 'style') {
      requireRule(m && design(s, Date.now()), 'Your membership is inactive.')
      m.style = style
    } else {
      requireRule(!m, 'Check your current membership first.')
      requireRule(!s.meeting && !s.travelling, 'Finish the meetup before starting a membership.')
      if (service) {
        await db.prepare(orders).run()
        // Only this opaque reference leaves the game. Retrying the same
        // revision creates at most one usable hosted test checkout.
        const pledge = await digest('thread/' + s.id + '/' + s.revision)
        const { checkout, redirect } = await service.create(pledge)
        s.membership = { source: 'test', style, until: 0 }
        if (!(await bindOrder(db, row, s, { owner: s.id, pledge, checkout }))) return stale()
        return reply({ save: s, mode, redirect })
      }
      requireRule(mode === 'preview', 'Test membership is unavailable on this server.')
      s.membership = { source: 'preview', style, until: Date.now() + M.previewMs }
      hatchReady(s, Date.now(), true)
    }
  } else if (a.kind === 'end' || a.kind === 'refresh') {
    if (!m) return reply({ save: s, mode })
    if (m.source === 'test') {
      requireRule(service, 'The test payment service is unavailable. Retry later.')
      const ref = await db
        .prepare('SELECT * FROM test_checkout WHERE owner=?')
        .bind(s.id)
        .first<CheckoutRef>()
      requireRule(ref, 'Could not find the test subscription.')
      const result = await sync(db, row, ref, service, a.kind === 'end')
      return result ? reply({ ...result, mode }) : stale()
    }
    if (a.kind === 'refresh') return reply({ save: s, mode })
    delete s.membership
  } else return reply({ error: 'Unknown support action.' }, 400)
  s.revision++
  return (await saveRow(db, s, row, a.op)) ? reply({ save: s, mode }) : stale()
}

// No session cookie or browser origin for webhooks. Authenticate before
// parsing JSON or performing any storage or payment-provider operations.
export async function receivePayment(req: Request, db: D1Database, keys: TestKeys) {
  const provider = sandbox(new URL(req.url), keys)
  if (!provider) return reply({ error: 'Unavailable.' }, 404)
  const signature = req.headers.get('stripe-signature')
  if (!signature || !req.body) return reply({ error: 'Missing signature.' }, 400)
  const bytes = await readBody(req, security.webhookBytes)
  if (!bytes || !(await provider.signed(signature, bytes)))
    return reply({ error: 'Invalid signature.' }, 400)
  const pledge = eventPledge(bytes)
  const ok = () => reply({ received: true })
  if (!pledge) return ok()
  await db.prepare(orders).run()
  const ref = await db
    .prepare('SELECT * FROM test_checkout WHERE pledge=?')
    .bind(pledge)
    .first<CheckoutRef>()
  if (!ref) return ok()
  const row = await readAccount(db, ref.owner)
  if (!row || fromRow(row).membership?.source !== 'test') return ok()
  // A cancellation followed by a new membership must not let an old
  // notification write to the newer order. Recheck after reading revision.
  if (
    !(await db
      .prepare('SELECT 1 FROM test_checkout WHERE owner=? AND pledge=?')
      .bind(row.id, pledge)
      .first())
  )
    return ok()
  return (await sync(db, row, ref, provider, false)) ? ok() : stale()
}
