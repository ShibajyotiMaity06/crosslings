import { base, launch, phone } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await phone(b, 360, 780)
  const errors = [],
    calls = []
  p.setDefaultTimeout(60000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (r.method() === 'POST') calls.push(new URL(r.url()).pathname)
  })
  await mkdir('test-results/polish', { recursive: true })
  const shot = async (label) => {
    await p.waitForTimeout(500)
    return p.screenshot({ path: 'test-results/polish/' + label + '.jpg', quality: 92 })
  }
  const open = async (id) => {
    await p.tap('#wMenu')
    await p.tap('#' + id)
  }
  const album = async () => {
    await open('viewsBook')
    await p.waitForSelector('[data-vista="0"]')
    assert.equal(await p.locator('[data-vista]').count(), 12)
  }
  await p.goto(base + '/')
  await p.tap('#explore')
  await open('rangeShot')
  await p.waitForSelector('#downloadShot[href]')
  await shot('keep')
  await p.tap('#pinShot')
  await p.waitForFunction(() => document.querySelector('#pinShot')?.textContent.includes('Kept'))
  await p.tap('#dismiss')
  await p.reload()
  await p.tap('#explore')
  await album()
  await p.waitForFunction(() => document.querySelector('[data-vista="0"] img')?.naturalWidth > 0)
  await shot('album')
  await p.tap('[data-vista="1"]')
  await p.waitForSelector('#track')
  assert((await p.textContent('#place')).includes('Wayfarer'))
  await p.tap('#track')
  await p.keyboard.press('p')
  await p.waitForSelector('#pinShot:not([disabled])')
  await p.tap('#pinShot')
  assert.equal(await p.locator('#pinShot').textContent(), 'Replace?')
  await p.tap('#pinShot')
  await p.waitForFunction(() => document.querySelector('#pinShot')?.textContent.includes('Kept'))
  await p.tap('#dismiss')
  await p.setViewportSize({ width: 780, height: 360 })
  await album()
  await p.tap('[data-vista="0"]')
  await p.waitForFunction(() => document.querySelector('#albumPrint')?.naturalWidth > 0)
  await shot('album-landscape')
  await p.tap('#albumBack')
  await p.tap('[data-vista="0"]')
  await p.tap('#discardPrint')
  await p.tap('#discardPrint')
  await p.waitForSelector('[data-vista="0"]')
  assert.equal(await p.locator('#views img').count(), 0)
  assert.equal(await p.locator('#introAlbum b').textContent(), '0 / 12')
  await p.tap('#dismiss')
  await p.keyboard.down('KeyW')
  await p.waitForTimeout(5100)
  await p.keyboard.up('KeyW')
  await p.keyboard.press('p')
  await p.waitForSelector('#downloadShot[href]')
  assert.equal(await p.locator('#pinShot').count(), 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(calls, [])
  console.log(
    'Saved locally across reload. Waypoint, replace, review, remove, out-of-range and no-upload checks passed.',
  )
} finally {
  await b.close()
}
