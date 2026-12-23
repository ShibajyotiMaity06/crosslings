import { base, launch, phone } from './browser.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
assert.match(base, /^http:\/\/localhost:(4173|5173)$/)
const browser = await launch()
await mkdir('test-results/table', { recursive: true })
try {
  for (const [w, h, choose] of [
    [320, 568, false],
    [780, 360, true],
  ]) {
    const p = await phone(browser, w, h)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(39000)
    await p.goto(base + '/?view=camp&entry=create')
    await p.fill('#playerName', 'Winter')
    await p.tap('#nameForm button')
    await p.tap('#saved')
    await p.waitForSelector('[data-choice]')
    if (choose) {
      await p.tap('[data-choice="1"]')
      await p.waitForSelector('#shell')
    }
    await p.waitForTimeout(650)
    await p.screenshot({ path: 'test-results/table/egg-safety-' + w + '.png' })
    const hit = await p.evaluate(() => {
      const btn = document.querySelector('#eggOptions')
      const rect = btn.getBoundingClientRect()
      return {
        target: document.elementFromPoint(rect.x + rect.width * 0.6, rect.y + rect.height * 0.5)?.id,
        overlap: Array.from(
          document.querySelectorAll('.storyHeading h1,.eggNote,.warmPanel, #shell, [data-choice]'),
        )
          .filter((n) => {
            const r = n.getBoundingClientRect()
            return (
              rect.top < r.bottom && rect.bottom > r.top && rect.left < r.right && rect.right > r.left
            )
          })
          .map((n) => n.id || n.className),
      }
    })
    console.log({ w, h, hit })
    assert.equal(hit.target, 'eggOptions')
    assert.deepEqual(hit.overlap, [])
    await p.tap('#eggOptions')
    await p.tap('#deleteAccount')
    await p.tap('#erase')
    await p.waitForSelector('#dialogTitle:text("Island deleted")')
    const account = await p.evaluate(async () => await (await fetch('/api/state')).json())
    assert.equal(account.save, null)
    assert.deepEqual(errors, [])
    await p.close()
  }
  console.log('Account closure available before choosing an egg and during warming')
} finally {
  await browser.close()
}
