import { type Company, guestAction, profile } from '../shared/meet'
import { active, requireRule } from '../shared/life'
import { type Row, fromRow, reply } from './accounts'

export async function readGroup(db: D1Database, ids: string[]) {
  const unique = Array.from(new Set(ids))
  const rows = new Map<string, Row>()
  const all: Company = Object.create(null)
  const original = new Map<string, string>()
  if (unique.length) {
    const result = await db
      .prepare(
        'SELECT id,token,state,revision,last_op FROM account WHERE id IN (' +
          unique.map(() => '?').join(',') +
          ')',
      )
      .bind(...unique)
      .all<Row>()
    for (const row of result.results) {
      rows.set(row.id, row)
      all[row.id] = fromRow(row)
      original.set(row.id, JSON.stringify(all[row.id]))
    }
  }
  const changes = () => Object.values(all).filter((s) => JSON.stringify(s) !== original.get(s.id))
  async function commit(op: string, receipt?: string) {
    const changed = changes()
    if (!changed.length) return
    const cases = changed.map(() => 'WHEN ? THEN ?').join(' ')
    const where = changed.map(() => '(id=? AND revision=? AND token=?)').join(' OR ')
    const targets = changed.map(() => '?').join(',')
    const params = changed.flatMap((s) => {
      if (receipt) s.bridgeReceipt = receipt
      s.revision++
      s.changed = Date.now()
      return [s.id, JSON.stringify(s)]
    })
    // One SQLite statement changes every involved account or none. Materialize
    // the revision check so it cannot observe a partially applied transfer.
    const stmt = `WITH eligible AS MATERIALIZED (SELECT count(*) AS n FROM account WHERE ${where})
      UPDATE account SET state=CASE id ${cases} END,revision=revision+1,last_op=?
      WHERE id IN (${targets}) AND (SELECT n FROM eligible)=?`
    const revs = changed.flatMap((s) => [s.id, rows.get(s.id)!.revision, rows.get(s.id)!.token])
    const result = await db
      .prepare(stmt)
      .bind(...revs, ...params, op, ...changed.map((s) => s.id), changed.length)
      .run()
    if (result.meta.changes !== changed.length) throw new Error('Island changed. Please try again.')
  }
  return { all, rows, commit, changes }
}

export async function guestApi(
  db: D1Database,
  row: Row,
  body: { op: string; action?: import('../shared/meet').GuestAction; revision?: number },
) {
  const s = fromRow(row)
  const ids = s.guests || []
  const group = await readGroup(db, [row.id, ...ids])
  const host = group.all[row.id]
  requireRule(group.rows.get(row.id)?.token === row.token, 'Please sign in again.')
  const guests = ids.filter((id) => {
    const owner = group.all[id],
      p = owner && active(owner)
    return p && p.location === s.id && p.visit?.guestAt !== undefined
  })
  if (ids.length !== guests.length) host.guests = guests
  const a = body.action
  if (a && group.rows.get(row.id)!.last_op !== body.op) {
    if (body.revision !== host.revision) return reply({ save: host, error: 'Your island changed.' }, 409)
    requireRule(guests.includes(a.owner), 'This guest went home.')
    guestAction(host, group.all[a.owner], a, Date.now())
    // An outfit also advances the host revision, so replaying the request is safe.
    host.changed = Math.max(host.changed + 1, Date.now())
  }
  await group.commit(body.op)
  return reply({ save: host, guests: guests.map((id) => profile(group.all[id])) })
}
