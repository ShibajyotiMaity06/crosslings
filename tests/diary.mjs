import { launch, base, phone } from './browser.mjs'
import { createSave, starter } from '../shared/life.ts'
import { record } from '../shared/memory.ts'
import { seedRandom } from '../shared/genes.ts'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await phone(b)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base + '/?view=camp')
  await p.waitForSelector('#play', { timeout: 23000 })
  const t = new Date('2026-12-22T23:00:00').getTime()
  await p.clock.setFixedTime(new Date(t))
  const s = createSave('home', 'Fern', t - 3000000, () => 0.05)
  const friend = starter(0, s, t - 2000000, seedRandom(12))
  s.pets.push(friend)
  s.active = friend.id
  for (let i = 0; i < 11; i++) {
    for (const k of ['visit', 'nap', 'feed', 'help', 'defend'])
      record(friend, k, 'Mango', t - 1800000 + i * 80000, 'id' + i)
  }
  await p.route('**/api/state', (route) => route.fulfill({ json: { save: s, now: t } }))
  await p.reload()
  await p.click('#focusView')
  await p.waitForTimeout(950)
  await p.screenshot({ path: 'test-results/growth.png' })
  await p.click('#profile')
  await p.click('#readDiary')
  await p.waitForSelector('#diaryFace canvas')
  assert.match(await p.locator('.messages').innerText(), /Mango/)
  await p.waitForTimeout(500)
  await p.screenshot({ path: 'test-results/diary.png' })
  friend.sleeping = true
  await p.reload()
  await p.waitForSelector('#dream')
  await p.waitForTimeout(1450)
  await p.screenshot({ path: 'test-results/dream.png' })
  assert.deepEqual(errors, [])
  console.log('Title, evolved appearance, diary and night replay passed.')
} finally {
  await b.close()
}
