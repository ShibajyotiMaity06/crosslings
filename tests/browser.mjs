import { chromium, webkit } from 'playwright'
export const base = process.env.BASE_URL || 'http://localhost:5173'
export async function launch() {
  if (process.env.ENGINE === 'webkit') return webkit.launch({ headless: true })
  return chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    headless: true,
    args: [
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
}
export async function phone(browser, width = 390, height = 844) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  page.on('pageerror', (e) => console.error(e))
  page.setDefaultTimeout(12000)
  return page
}
export async function swipe(p, from, to) {
  await p.mouse.move(...from)
  await p.mouse.down()
  await p.mouse.move(...to, { steps: 5 })
  await p.mouse.up()
}
