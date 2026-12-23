import { day, moderation as M } from '../shared/config'
import { block, unblock, separate, knows } from '../shared/safety'
import { requireRule } from '../shared/life'
import { readGroup } from './group'
import { fromRow, reply, session, type Row } from './accounts'

type SafetyAction = {
  kind: 'report' | 'block' | 'unblock' | 'delete'
  revision: number
  op: string
  target?: string
  reason?: (typeof M.reasons)[number]
  confirm?: string
}

async function report(db: D1Database, row: Row, target: string, reason: string, now: number) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS safety_report (
  reporter TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  subject TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  day INTEGER NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL,
  PRIMARY KEY(reporter,day,subject)
 )`,
    )
    .run()
  const today = Math.floor(now / day)
  // A single insert enforces both quotas. Never put messages, photos,
  // invite links or the reporter's identity in a public room.
  const [, , , result] = await db.batch([
    db.prepare('CREATE INDEX IF NOT EXISTS cleanup_report ON safety_report(created)'),
    db.prepare('CREATE INDEX IF NOT EXISTS by_subject ON safety_report(subject)'),
    db.prepare('DELETE FROM safety_report WHERE created<?').bind(now - M.reportLife),
    db
      .prepare(
        `INSERT INTO safety_report(reporter,subject,day,reason,created)
      SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM account WHERE id=? AND token=?)
      AND EXISTS(SELECT 1 FROM account WHERE id=?)
      AND (SELECT count(*) FROM safety_report WHERE reporter=? AND day=?)<?
      ON CONFLICT(reporter,day,subject) DO NOTHING`,
      )
      .bind(
        row.id,
        target,
        today,
        reason,
        now,
        row.id,
        row.token,
        target,
        row.id,
        today,
        M.dailyReports,
      ),
  ])
  requireRule(
    result.meta.changes === 1,
    'Report unavailable. You can report a player once per day, up to ' + M.dailyReports + ' players.',
  )
  return reply({ reported: true })
}
export async function safetyApi(req: Request, db: D1Database, row: Row, a: SafetyAction) {
  const first = fromRow(row),
    t = Date.now(),
    id = row.id
  if (a.kind === 'delete') {
    requireRule(a.confirm === id, 'Confirm this island before deleting it.')
    const related = [...(first.guests || []), ...first.pets.map((p) => p.location)]
    const group = await readGroup(db, [id, ...related])
    const current = group.all[id]
    requireRule(current && group.rows.get(id)?.token === row.token, 'Sign in again.')
    if (row.revision !== current.revision || a.revision !== current.revision)
      return reply({ save: current, error: 'Check your latest island before deleting.' }, 409)
    requireRule(!current.meeting && !current.travelling, 'Leave the bridge before deleting your island.')
    requireRule(
      current.membership?.source !== 'test',
      'End the Stripe test in Support before deleting your island.',
    )
    for (const other of Object.values(group.all)) if (other.id !== id) separate(current, other, t)
    await group.commit(a.op, undefined, id)
    return reply({ deleted: true }, 200, session(req, ''))
  }
  const target = a.target
  requireRule(
    typeof target === 'string' && target !== id && /^[a-f0-9-]{36}$/.test(target),
    'Choose a player.',
  )
  requireRule(knows(first, target), 'Choose someone you met.')
  if (a.kind === 'report') {
    requireRule(a.reason && M.reasons.includes(a.reason), 'Choose a report category.')
    return report(db, row, target, a.reason, t)
  }
  requireRule(a.kind === 'block' || a.kind === 'unblock', 'Choose an action.')
  const group = await readGroup(db, a.kind === 'block' ? [id, target] : [id])
  const mine = group.all[id]
  requireRule(mine && group.rows.get(id)?.token === row.token, 'Sign in again.')
  if (a.revision !== mine.revision)
    return reply({ save: mine, error: 'Your island changed. Please retry.' }, 409)
  if (a.kind === 'unblock') unblock(mine, target)
  else {
    const other = group.all[target]
    requireRule(other, 'This island is no longer available.')
    requireRule(
      !mine.meeting || mine.meeting.code !== other.meeting?.code,
      'Use the Block button on your active bridge.',
    )
    block(mine, other, t)
  }
  await group.commit(a.op)
  return reply({ save: mine })
}
