// Touch only fresh fixtures minted for this local browser test. Never
// expose a time, biome or inventory override through the application.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { base } from './browser.mjs'
export function localSaves(people, fn) {
  assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
  const dir = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject'
  const files = readdirSync(dir).filter((f) => /^[a-f0-9]{64}\.sqlite$/.test(f))
  assert.equal(files.length, 1)
  const db = new DatabaseSync(dir + '/' + files[0])
  try {
    db.exec('PRAGMA busy_timeout=5000')
    db.exec('BEGIN IMMEDIATE')
    for (const [i, u] of people.entries()) {
      const row = db.prepare('SELECT state FROM account WHERE id=?').get(u.id)
      const save = JSON.parse(row.state)
      assert.equal(save.nick, u.nick)
      assert.equal(save.id, u.id)
      assert.ok(Math.abs(Date.now() - save.created) < 300000)
      fn(save, i)
      assert.equal(
        db
          .prepare('UPDATE account SET state=? WHERE id=? AND revision=?')
          .run(JSON.stringify(save), u.id, save.revision).changes,
        1,
      )
    }
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}
