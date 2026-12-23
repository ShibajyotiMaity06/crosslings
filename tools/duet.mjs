import { launch, base } from '../tests/browser.mjs'
import { batch } from '../tests/fixtures.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

// Two fresh local islands, two real game clients and one capture per WebGL
// surface. Capture the game only. Keep sign-in, QR and menus out of frame.
assert.match(base, /^http:\/\/localhost:(5173|4173)$/)
const out = 'test-results/duet/'
await mkdir(out, { recursive: true })
const group = await batch(2)
const b = await launch()
const marks = {}
try {
  const players = await Promise.all(
    group.map(async (person, i) => {
      const s = (await person.call('state')).save
      console.log('Filming', s.biome, s.pets[0].name)
      if (!i) await person.call('support', { kind: 'start', style: 'rose', revision: s.revision })
      const p = await b.newPage({
        viewport: { width: 428, height: 720 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        serviceWorkers: 'block',
      })
      p.setDefaultTimeout(45000)
      const [name, value] = person.cookie.split('=')
      await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
      p.on('pageerror', (e) => console.error(e))
      p.on('console', (m) => {
        if (m.type() === 'error') console.error(m.text())
      })
      return p
    }),
  )
  const [a, h] = players
  await a.goto(base + '/?view=camp')
  await a.tap('#bridge')
  await a.tap('#inviteFriends')
  await a.waitForSelector('#qr[src]')
  const key = await a.locator('.code').innerText()
  await h.goto(base + '/?join=' + key)
  await h.waitForSelector('[data-match=left]')
  async function link() {
    await a.tap('[data-match=right]')
    await h.waitForFunction(() => document.querySelector('.seamTip')?.textContent.includes('Swipe in'))
    await h.tap('[data-match=left]')
    await Promise.all(players.map((p) => p.waitForSelector('#go')))
  }
  await link()
  await delay(850)
  const start = Date.now() + 1000
  const sizes = await Promise.all(
    players.map((p) =>
      p.evaluate(async (start) => {
        const c = document.getElementById('world')
        const stream = c.captureStream(30)
        const recorder = new MediaRecorder(stream, {
          mimeType: 'video/webm;codecs=vp9',
          videoBitsPerSecond: 16500000,
        })
        window.film = recorder
        const parts = []
        recorder.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data)
        }
        window.done = new Promise(
          (resolve) =>
            (recorder.onstop = () => {
              for (const t of stream.getTracks()) t.stop()
              window.clip = new Blob(parts, { type: 'video/webm' })
              resolve(window.clip.size)
            }),
        )
        await new Promise((ok) => setTimeout(ok, Math.max(0, start - Date.now())))
        recorder.start(1000)
        return [c.width, c.height, Date.now() - start]
      }, start),
    ),
  )
  console.log('Capture size and start offsets', sizes)
  const mark = (k) => {
    marks[k] = Date.now() - start
    console.log(k, marks[k])
  }
  await delay(1150)
  mark('visit')
  await a.tap('#go')
  await a.waitForFunction(() => document.querySelector('#go')?.textContent.includes('Run home'))
  mark('arrived')
  await delay(860)
  await h.tap('#raise')
  mark('raised')
  await h.waitForSelector('#connectEdges')
  mark('broken')
  await delay(1300)
  await a.tap('#connectEdges')
  await h.tap('#connectEdges')
  await link()
  mark('return')
  await delay(3200)
  mark('finish')
  await Promise.all(
    players.map(async (p, i) => {
      const size = await p.evaluate(() => {
        window.film.stop()
        return window.done
      })
      const parts = []
      for (let k = 0; k < size; k += 1000000) {
        const data = await p.evaluate(
          async (k) =>
            new Promise((ok) => {
              const r = new FileReader()
              r.onload = () => ok(r.result.split(',')[1])
              r.readAsDataURL(window.clip.slice(k, k + 1000000))
            }),
          k,
        )
        parts.push(Buffer.from(data, 'base64'))
      }
      await writeFile(out + i + '.webm', Buffer.concat(parts))
      console.log('Saved', i, size)
    }),
  )
  await writeFile(out + 'marks.json', JSON.stringify({ marks, sizes }))
  for (const p of players) {
    await p.tap('#bridge')
    if (await p.locator('#leave').count()) await p.tap('#leave')
  }
  await delay(1300)
  for (const who of group) {
    const s = (await who.call('state')).save
    assert.equal(s.pets[0].location, s.id)
    if (!s.meeting) await who.call('safety', { kind: 'delete', confirm: who.id, revision: s.revision })
  }
} finally {
  await b.close()
}
