import { launch, base, phone } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const p = await phone(browser)
  p.setDefaultTimeout(56000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.contexts = []
    if (typeof AudioContext === 'undefined') return
    window.sources = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.sources++
      return start.apply(this, args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination && this instanceof GainNode) {
        window.bus = this
        window.probe = this.context.createAnalyser()
        connect.call(this, window.probe)
        window.contexts.push(this.context)
      }
      return connect.call(this, target, ...args)
    }
  })
  await p.goto(base + '/')
  await p.waitForSelector('#explore')
  assert.equal(await p.evaluate(() => window.contexts.length), 0)
  await p.tap('#explore')
  if (await p.evaluate(() => typeof AudioContext === 'undefined')) {
    await p.waitForSelector('#wArea')
    const initial = await p.innerText('#bearing span')
    await p.keyboard.down('KeyW')
    await p.waitForTimeout(2500)
    await p.keyboard.up('KeyW')
    assert.notEqual(await p.innerText('#bearing span'), initial)
    await p.tap('#wMenu')
    await p.tap('#trailSound')
    assert.deepEqual(errors, [])
    console.log(
      'Web Audio not provided by this runner. Verified silent movement and sound control fallback.',
    )
  } else {
    await p.waitForFunction(() => window.probe?.context.state === 'running')
    await p.waitForTimeout(2200)
    const before = await p.innerText('#bearing span')
    const result = await p.evaluate(() => {
      const buf = new Float32Array(window.probe.fftSize)
      window.probe.getFloatTimeDomainData(buf)
      return [
        window.contexts.length,
        window.sources,
        Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length),
      ]
    })
    console.log('Web Audio buses, noise loops, initial RMS', result)
    assert.equal(result[0], 1)
    assert.equal(result[1], 2)
    assert(result[2] > 0 && result[2] < 0.15)
    await p.keyboard.down('KeyW')
    await p.waitForTimeout(2240)
    await p.keyboard.up('KeyW')
    const steps = await p.evaluate(() => window.sources - 2)
    console.log(
      'Footfall count',
      steps,
      before,
      await p.innerText('#bearing span'),
      errors,
      await p.evaluate(() => [window.probe.context.currentTime, window.probe.context.state]),
    )
    assert(steps > 2 && steps < 30)
    await p.tap('#wMenu')
    await p.tap('#trailSound')
    await p.waitForFunction(
      () => window.probe.context.state === 'suspended' && window.bus.gain.value === 0,
    )
    await p.tap('#dismiss')
    await p.keyboard.down('KeyW')
    await p.waitForTimeout(1400)
    await p.keyboard.up('KeyW')
    assert.equal(await p.evaluate(() => window.sources - 2), steps)
    await p.reload()
    await p.tap('#explore')
    await p.waitForTimeout(800)
    assert.equal(await p.evaluate(() => window.contexts.length), 0)
    await p.tap('#wMenu')
    await p.tap('#trailSound')
    await p.waitForFunction(() => window.probe?.context.state === 'running')
    assert.equal(await p.evaluate(() => window.sources), 2)
    assert.deepEqual(errors, [])
    console.log('Muted, resumed, persistent preference and gesture gating passed')
  }
} finally {
  await browser.close()
}
