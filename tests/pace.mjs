import { launch, phone, base } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const out = 'test-results/pace/' + (process.env.ENGINE || 'chrome') + '/'
await mkdir(out, { recursive: true })
const browser = await launch()
try {
  const width = 412,
    height = 860
  const p = await phone(browser, width, height)
  const issues = [],
    requests = []
  p.on('pageerror', (e) => issues.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 160))
  })
  p.on('request', (r) => {
    if (r.method() === 'POST') requests.push(r.url())
  })
  p.setDefaultTimeout(45000)
  const take = (tag) => p.screenshot({ path: out + tag + '.jpg', quality: 95 })
  const enter = async () => {
    await p.goto(base)
    await p.waitForSelector('#explore')
    await p.waitForSelector('#arrival', { state: 'detached' })
    await p.tap('#explore')
    await p.waitForTimeout(900)
  }
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('crosslings-range-1-roam')))
  async function drive(race) {
    await p.waitForSelector('#bearing span:text("Gate")')
    if (race === 2) {
      await p.waitForTimeout(520)
      await take('ghost')
      await p.mouse.move(218, 206)
      await p.mouse.down()
      await p.mouse.move(218, 261, { steps: 4 })
      await p.mouse.up()
      await p.waitForTimeout(260)
      await take('second')
      await p.waitForTimeout(480)
    }
    let x = width * 0.77,
      y = height * 0.45
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.keyboard.down('KeyW')
    const start = Date.now()
    const shots = new Set()
    let fast = false
    let comparison = false
    while (Date.now() - start < 49000) {
      const { aim, s, banner, delta } = await p.evaluate(() => ({
        aim: parseFloat(document.querySelector('#bearing i').style.transform.slice(11)),
        s: document.querySelector('#bearing span').textContent,
        banner: document.querySelector('#wRun').textContent,
        delta: document.querySelector('#wSplit:not([hidden])')?.textContent,
      }))
      if (delta && /ahead|behind|Level/.test(delta)) comparison = true
      if (!s.includes('Gate')) {
        console.log(banner)
        break
      }
      const [, gate, d] = s.match(/Gate ([0-9]).*?([0-9]+) m/)
      if (Math.abs(aim) > 0.4) {
        let dest = x + 2.5 * aim
        if (dest < 10 || dest > width - 10) {
          await p.mouse.up()
          x = width * 0.5
          await p.mouse.move(x, y)
          await p.mouse.down()
          dest = x + 2.5 * aim
        }
        x = dest
        await p.mouse.move(x, y)
      }
      const sprint = d > 6 && Math.abs(aim) < 11
      if (sprint !== fast) {
        fast = sprint
        await p.keyboard[fast ? 'down' : 'up']('ShiftLeft')
      }
      if (!shots.has(gate) && d <= 9) {
        shots.add(gate)
        await take('lap' + race + '-' + gate)
        console.log(s)
      }
      await p.waitForTimeout(55)
    }
    await p.keyboard.up('KeyW')
    await p.keyboard.up('ShiftLeft')
    await p.mouse.up()
    await p.waitForTimeout(600)
    await take('finish' + race)
    assert.equal(shots.size, 6)
    assert.equal(comparison, race === 2)

    assert.match(await p.textContent('#wRun'), /[0-9]+[.][0-9]+ s/i)
  }
  await enter()
  await p.tap('#wRun')
  await drive(1)
  const first = await read()
  console.log(
    'Best time',
    first.best,
    'splits',
    first.replay?.gates,
    'samples',
    first.replay?.path.length,
  )
  assert.equal(first.replay.gates.length, 6)
  await p.reload()
  await p.waitForSelector('#explore')
  await p.waitForSelector('#arrival', { state: 'detached' })
  await p.tap('#explore')
  await p.waitForTimeout(950)
  await p.tap('#wMenu')
  await p.tap('#bestTrail')
  await p.waitForSelector('#paceRun')
  assert.equal(await p.locator('.paceBook tbody tr').count(), 6)
  await p.waitForTimeout(450)
  assert.equal(
    await p.textContent('.paceBook .firstRun b'),
    await p.textContent('.paceBook tbody tr:last-child td:last-child'),
  )
  await take('splits')
  await p.tap('#paceRun')
  await drive(2)
  const second = await read()
  assert.deepEqual(second.replay, first.replay)
  await p.tap('#wMenu')
  await p.tap('#bestTrail')
  await p.tap('#paceSwitch')
  assert.equal((await read()).challenge, false)
  await p.tap('#paceClear')
  assert.equal((await read()).best, first.best)
  await p.tap('#paceClear')
  assert.equal((await read()).best, 0)
  assert.equal((await read()).replay, undefined)
  assert.deepEqual((await read()).found, first.found)
  assert.deepEqual(issues, [])
  assert.deepEqual(requests, [])
  await p.evaluate(() => {
    const gl = document.querySelector('#range').getContext('webgl2')
    if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Pace renderer failed')
  })
  console.log(
    'Both runs finished. Reload, replay, toggle, clear, no remote updates and map preservation passed.',
  )
} finally {
  await browser.close()
}
