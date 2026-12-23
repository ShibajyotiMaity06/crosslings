import { batch } from './fixtures.mjs'
import { launch, phone, base } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function seats(count, fn, prepare, expectedHttp) {
  assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
  await mkdir('test-results/table', { recursive: true })
  const people = await batch(count)
  if (prepare) await prepare(people)
  const b = await launch(),
    errors = []
  try {
    const screens = await Promise.all(
      people.map(async (person, i) => {
        const p = await phone(b, [390, 375, 412, 360, 390][i], [844, 667, 860, 740, 820][i])
        const [name, value] = person.cookie.split('=')
        await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
        p.setDefaultTimeout(30000)
        p.on('requestfailed', (r) =>
          console.log('Failed resource', i, new URL(r.url()).pathname, r.failure()?.errorText),
        )
        p.on('pageerror', (e) => {
          console.log(i, e.stack)
          errors.push(e.message)
        })
        p.on('console', (m) => {
          if (m.type() === 'error') {
            if (
              expectedHttp &&
              m.location().url === base + expectedHttp.path &&
              expectedHttp.count > 0 &&
              expectedHttp.status.some((v) => m.text().includes(String(v)))
            ) {
              expectedHttp.count--
              return
            }
            console.log('Console', i, m.location().url, m.location().lineNumber)
            errors.push(m.text())
          }
        })
        return p
      }),
    )
    async function link(edge = 'right', into = 'left') {
      const [a] = screens
      await a.goto(base + '/?view=camp')
      await a.click('#bridge')
      await a.click('#inviteFriends')
      await a.waitForSelector('#qr[src]')
      const pass = await a.locator('.code').innerText()
      for (let i = 1; i < screens.length; i++) {
        const left = screens[i - 1],
          right = screens[i]
        await right.goto(base + '/?join=' + pass)
        await right.waitForSelector('[data-match=left]')
        if (i > 1) {
          await left.click('#bridge')
          await left.click('#pair')
        }
        await left.click('[data-match=' + edge + ']')
        await right.waitForFunction(() =>
          document.querySelector('.seamTip')?.textContent.includes('Swipe in'),
        )
        await right.click('[data-match=' + into + ']')
        await right.waitForSelector('#go')
        await left.waitForSelector('#matchEdges', { state: 'hidden' })
      }
      console.log(count + ' screens linked in order')
    }
    async function invite(key) {
      const [a, ...rest] = screens
      await a.click('#activities')
      await a.click('#' + key + 'Game')
      await a.locator('[data-line]').first().click()
      await a.waitForSelector('#skipGame')
      for (const p of rest) await p.click('#joinGame')
      await Promise.all(screens.map((p) => p.waitForSelector('dialog.arena')))
    }
    const shot = (p, key) => p.screenshot({ path: 'test-results/table/' + key + '.png' })
    await fn(screens, people, { link, invite, shot })
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
}
