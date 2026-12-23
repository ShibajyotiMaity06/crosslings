import { seats } from './table-ui.mjs'
import { training } from '../shared/config.ts'
import { base } from './browser.mjs'
import assert from 'node:assert/strict'
await seats(1, async ([a], [person], { shot }) => {
  const { save } = await person.call('state')
  await a.waitForTimeout(400)
  const gathered = await person.call('action', {
    revision: save.revision,
    action: { type: 'gather', kind: 'berries' },
  })
  const before = gathered.save.stock.berries
  await a.addInitScript(() => {
    window.prompts = 0
    window.micDenied = true
    if (!navigator.mediaDevices) return
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        window.prompts++
        if (window.micDenied) throw new Error('Denied on purpose')
        const ctx = (window.signal = new AudioContext())
        const oscillator = ctx.createOscillator()
        oscillator.frequency.value = 1406
        const out = ctx.createMediaStreamDestination()
        oscillator.connect(out)
        await ctx.resume()
        oscillator.start()
        window.track = out.stream.getAudioTracks()[0]
        return out.stream
      },
    })
  })
  await a.goto(base + '/?view=camp')
  const open = async () => {
    await a.tap('#profile')
    await a.tap('#petTricks')
    await a.waitForSelector('#path')
  }
  await open()
  for (let i = 1; i <= training.repeats; i++) {
    await a.waitForTimeout(i === 1 ? 460 : training.pauseMs + 230)
    const { x, y, width: w, height: h } = await a.locator('#path').boundingBox()
    for (let j = 0; j <= 36; j++) {
      const t = (2 * Math.PI * j) / 36
      await a.mouse.move(x + w * (0.5 + 0.4 * Math.cos(t)), y + h * (0.5 + 0.4 * Math.sin(t)))
      if (!j) await a.mouse.down()
    }
    await a.mouse.up()
    await a.waitForSelector('#teach:enabled')
    if (i === 1) await shot(a, 'spin')
    await a.tap('#teach')
    if (i < training.repeats)
      await a.waitForFunction((i) => document.querySelectorAll('.trained').length === i, i)
  }
  await a.waitForSelector('.teaching', { state: 'hidden' })
  await a.waitForTimeout(710)
  await shot(a, 'spin-dance')
  const result = await person.call('state')
  assert.equal(result.save.stock.berries, before - training.repeats * training.price)
  assert.equal(result.save.pets[0].tricks.spin, training.repeats)
  await open()
  await a.tap('[data-skill="come"]')
  assert.equal(await a.evaluate(() => window.prompts), 0)
  await a.tap('#whistle')
  await a.waitForFunction(() =>
    document.querySelector('#lessonHint')?.textContent.includes('Mic unavailable'),
  )
  await a.tap('#teach:enabled')
  await a.waitForFunction(() => document.querySelectorAll('.trained').length === 1)
  await shot(a, 'come')
  await a.waitForTimeout(training.pauseMs + 70)
  if (process.env.ENGINE === 'webkit') await a.tap('#teach:enabled')
  else {
    await a.evaluate(() => (window.micDenied = false))
    await a.tap('#whistle')
    await a.waitForFunction(() => window.track?.readyState === 'ended')
  }
  await a.waitForFunction(() => document.querySelectorAll('.trained').length === 2)
  await a.tap('#teach:enabled')
  await a.waitForSelector('.teaching', { state: 'hidden' })
  assert.equal((await person.call('state')).save.pets[0].tricks.come, training.repeats)
  console.log('Spin, come, permission denial, tap fallback and reward accounting passed')
})
