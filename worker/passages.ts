import { meetup as M } from '../shared/config'
import { boarding, accept, issue, type Passage } from '../shared/away'
import { requireRule } from '../shared/life'
import { digest, fromRow, reply, saveRow, type Row } from './accounts'
import { readGroup } from './group'

// An invite carries a random, single-use secret in the URL fragment.
// Only a digest is stored. The recipient explicitly accepts before either
// island changes, so mail scanners and link previews cannot start a trip.
export async function passage(db: D1Database, row: Row, a: Passage) {
  const mine = fromRow(row)
  if (a.kind === 'issue' || a.kind === 'cancel') {
    if (row.revision !== a.revision || row.last_op === a.op)
      return reply({ save: mine, error: 'Check your latest invitation.' }, 409)
    let link: string | undefined
    if (a.kind === 'issue') {
      const bytes = crypto.getRandomValues(new Uint8Array(M.linkBytes))
      link = mine.id + '.' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      issue(mine, await digest(link), Date.now())
    } else delete mine.trip
    mine.changed = Date.now()
    mine.revision++
    requireRule(await saveRow(db, mine, row, a.op), 'Your island changed. Check your latest invitation.')
    return reply({ save: mine, link })
  }
  requireRule(a.kind === 'check' || a.kind === 'accept', 'Choose a visit.')
  requireRule(
    typeof a.link === 'string' &&
      a.link.length === 37 + 2 * M.linkBytes &&
      /^[a-f0-9-]{36}\.[a-f0-9]+$/.test(a.link),
    'Check your visit link.',
  )
  const ownerId = a.link.slice(0, 36)
  const hash = await digest(a.link)
  const g = await readGroup(db, [ownerId, mine.id])
  requireRule(g.rows.get(mine.id)?.token === row.token, 'Please sign in again.')
  const owner = g.all[ownerId],
    host = g.all[mine.id]
  if (a.kind === 'accept' && g.rows.get(mine.id)?.last_op === a.op && host.guests?.includes(ownerId))
    return reply({ save: host })
  const t = Date.now()
  const preview = boarding(host, owner, hash, t)
  if (a.kind === 'check') return reply({ save: host, preview })
  if (host.revision !== a.revision)
    return reply({ save: host, error: 'Check your latest guests before accepting.' }, 409)
  accept(host, owner, hash, t)
  try {
    await g.commit(a.op)
  } catch (e) {
    if (e instanceof Error && e.message.includes('Island changed'))
      return reply({ error: 'The invitation changed. Please check it again.' }, 409)
    throw e
  }
  return reply({ save: host })
}
