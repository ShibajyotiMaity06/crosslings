import { seats } from './table-ui.mjs'
import { base } from './browser.mjs'
import assert from 'node:assert/strict'
import { rules as R } from '../shared/config.ts'

await seats(1, async ([p], [owner], { shot }) => {
  const read = async () => (await owner.call('state')).save
  const initial = await read()
  const forbidden = []
  const maps = []
  p.on('request', (r) => {
    if (new URL(r.url()).hostname.endsWith('stripe.com')) forbidden.push(r.url())
  })
  p.on('response', (r) => {
    if (r.ok() && r.url().includes('/wild/cloth/')) maps.push(new URL(r.url()).pathname)
  })
  const dismiss = () => p.tap('#dismiss')
  const take = async (key) => {
    await p.waitForTimeout(420)
    await shot(p, key)
    assert(
      await p.evaluate(() =>
        Array.from(
          document.querySelectorAll('#dialog .paper,#dialog .dialogBody,.clothList,#offer'),
        ).every((x) => x.scrollWidth <= x.clientWidth + 2),
      ),
    )
  }
  await p.goto(base + '/?view=camp&support=check')
  await p.waitForSelector('#joinClub:enabled')
  assert(!(await read()).membership)
  await take('loft')
  for (const style of ['cedar', 'rose', 'lunar']) {
    await p.tap('[data-thread=' + style + ']')
    await p.waitForSelector('[data-thread=' + style + '][aria-pressed=true]')
    await take('loft-' + style)
    assert(!(await read()).membership)
  }
  await p.tap('#joinClub')
  await p.waitForSelector('#wearStyle')
  const s = await read()
  assert.equal(s.membership.source, 'preview')
  assert.equal(s.membership.style, 'lunar')
  assert.deepEqual(s.stock, initial.stock)
  assert.deepEqual(s.pets[0].genes, initial.pets[0].genes)
  await take('loft-active')
  await dismiss()
  await p.tap('#journal')
  assert.equal(await p.locator('.lineup .specimen').count(), R.memberCapacity)
  await take('loft-journal')
  await dismiss()
  await p.tap('#profile')
  await p.waitForSelector('#portrait canvas')
  await p.waitForTimeout(200)
  const face = await p.locator('#portrait canvas').evaluate((c) => {
    const ctx = c.getContext('2d')
    return [
      c.width,
      c.height,
      ctx.isContextLost?.() || false,
      ctx.getImageData(0, 0, c.width, c.height).data.filter((a, i) => i % 4 === 3 && a > 251).length,
    ]
  })
  assert(!face[2] && face[3] > 5000, JSON.stringify(face))
  await take('loft-face')
  await dismiss()
  await p.tap('#options')
  await p.tap('#support')
  await p.waitForSelector('[data-thread=rose]:enabled')
  await p.tap('[data-thread=rose]')
  await p.tap('#wearStyle:enabled')
  await p.waitForSelector('#wearStyle:disabled')
  await p.waitForFunction(
    () =>
      document.querySelector('#wearStyle')?.textContent.includes('Wearing') &&
      document.querySelector('[data-thread=rose]')?.disabled === false,
  )
  assert.equal((await read()).membership.style, 'rose')
  await p.reload()
  await p.waitForSelector('#options')
  await p.waitForSelector('#avatar[data-look$="-rose"]')
  await p.tap('#options')
  await p.tap('a[href="/"]')
  await p.waitForSelector('#wMap', { timeout: 85000 })
  await p.waitForTimeout(2200)
  await take('loft-range')
  assert(maps.includes('/wild/cloth/rose-nr.webp'))
  await p.evaluate(() => {
    const gl = document.querySelector('#range').getContext('webgl2')
    if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Scarf rendering failed')
  })
  console.log('Fitting, slot count, style change, persistence and custom material loaded in 3D.')
  await p.tap('#wMenu')
  await p.tap('a[href*="support=show"]')
  await p.waitForSelector('#endStyle')
  for (const [width, height] of [
    [320, 568],
    [780, 360],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await take('loft-' + width)
  }
  await p.tap('#endStyle')
  await p.tap('#keepStyle')
  assert((await read()).membership)
  await p.tap('#endStyle')
  await take('loft-end')
  await p.tap('#confirmEnd')
  await p.waitForSelector('#joinClub')
  const final = await read()
  assert.equal(final.membership, undefined)
  assert.equal(final.pets[0].id, initial.pets[0].id)
  await dismiss()
  await p.tap('#journal')
  assert.equal(await p.locator('.lineup .specimen').count(), R.capacity)
  assert.deepEqual(forbidden, [])
  await owner.call('safety', { kind: 'delete', revision: final.revision, confirm: owner.id })
  console.log('Preview ended, free slots restored and identity preserved. Zero payment requests.')
})
