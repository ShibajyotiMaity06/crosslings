import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://localhost:5173'
assert.match(base, /^http:\/\/localhost:(4173|5173)$/)
const cases = ['hollow', 'football', 'race', 'seek', 'secrets', 'tricks', 'rescue', 'away', 'seasons']
const failed = []
for (const name of cases) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
  const start = Date.now()
  console.log('Starting', name, process.env.ENGINE || 'chrome')
  const r = spawnSync(process.execPath, ['--import', 'tsx', 'tests/' + name + '-ui.mjs'], {
    stdio: 'inherit',
    timeout: 360000,
  })
  console.log(name, 'finished', Math.round((Date.now() - start) / 1000) + 's', r.status)
  if (r.status !== 0) failed.push(name)
}
assert.deepEqual(failed, [])
