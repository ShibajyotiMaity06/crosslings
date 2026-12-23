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
        'SELECT id,token,state,revision,last_op FROM account WHERE id IN (SELECT value FROM json_each(?))',
      )
      .bind(JSON.stringify(unique))
      .all<Row>()
    for (const row of result.results) {
      rows.set(row.id, row)
      all[row.id] = fromRow(row)
      original.set(row.id, JSON.stringify(all[row.id]))
    }
  }
  const changes = () => Object.values(all).filter((s) => JSON.stringify(s) !== original.get(s.id))
  async function commit(op: string, receipt?: string, erase?: string) {
    const changed = changes()
    if (erase && !changed.includes(all[erase])) changed.push(all[erase])
    if (!changed.length) return
    const params = changed.map((s) => {
      if (receipt) s.bridgeReceipt = receipt
      s.revision++
      s.changed = Date.now()
      return [s.id, s.id === erase ? 'null' : JSON.stringify(s)]
    })
    // Check every account consulted, including a bridge peer whose block
    // list was read but whose save did not change. A single JSON parameter
    // keeps a large guest list below D1's bound-parameter limit.
    const expected = Array.from(rows.values(), (r) => [r.id, r.revision, r.token])
    const stmt = db
      .prepare(
        `WITH eligible AS MATERIALIZED (
        SELECT count(*) AS n FROM json_each(?) e JOIN account a
        ON a.id=json_extract(e.value,'$[0]') AND a.revision=json_extract(e.value,'$[1]')
        AND a.token=json_extract(e.value,'$[2]')
      ), updates AS MATERIALIZED (
        SELECT json_extract(value,'$[0]') AS who, json_extract(value,'$[1]') AS doc FROM json_each(?)
      )
      UPDATE account SET state=(SELECT doc FROM updates WHERE who=account.id),
        revision=revision+1,last_op=?
      WHERE id IN (SELECT who FROM updates) AND (SELECT n FROM eligible)=?`,
      )
      .bind(JSON.stringify(expected), JSON.stringify(params), op, expected.length)
    // Erase only the account marked inside this transaction, after its
    // guests have been returned. A rejected revision check leaves no marker.
    const result = erase
      ? (
          await db.batch([
            stmt,
            db
              .prepare("DELETE FROM account WHERE id=? AND token=? AND last_op=? AND state='null'")
              .bind(erase, rows.get(erase)!.token, op),
          ])
        )[0]
      : await stmt.run()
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
