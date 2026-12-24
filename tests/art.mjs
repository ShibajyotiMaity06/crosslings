import { base, launch } from './browser.mjs'
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
mkdirSync('public/step', { recursive: true })
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 1 })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(-1500))
  })
  page.on('pageerror', console.error)
  page.setDefaultTimeout(70000)
  await page.goto(base + '/?studio')
  await page.waitForFunction(() => window.draw)
  async function shot(name) {
    await page.evaluate(() => window.draw())
    await page.screenshot({ path: '.cache/' + name + '.png', timeout: 65000 })
  }
  await shot('start')
  console.log('start')
  if (process.argv.includes('--all')) {
    for (let i of [0, 1, 2, 3, 5, 4, 6, 7]) {
      await page.evaluate((i) => {
        p.z = -240 * i
        view.scenic = true
        view.yaw = i === 3 || i === 2 ? 0.73 : 0.23
      }, i)
      await shot('bio' + i)
      await sharp('.cache/bio' + i + '.png')
        .resize(448, 280)
        .webp({ quality: 90 })
        .toFile('public/step/b' + i + '.webp')
      console.log('bio' + i)
    }
    for (let i = 0; i < 3; i++) {
      await page.evaluate((i) => {
        p.animal = i
        p.z = 0
        view.scenic = false
        view.portrait = true
        view.yaw = 0
      }, i)
      await shot('animal' + i)
      await sharp('.cache/animal' + i + '.png')
        .resize(352, 352)
        .webp({ quality: 92 })
        .toFile('public/step/a' + i + '.webp')
      console.log('animal' + i)
    }
  }
} finally {
  await browser.close()
}
