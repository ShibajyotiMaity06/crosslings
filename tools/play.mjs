// Local Windows entry point. Normal play opens the default browser. The tabletop
// demo uses two temporary contexts so nobody's regular island is ever changed.
import { spawn } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const base = 'http://localhost:5173'
const pair = process.argv.includes('--pair')
const verify = process.argv.includes('--verify')
process.env.WRANGLER_SEND_METRICS = 'false'
process.env.BASE_URL = base
let server
async function available() {
  try {
    const r = await fetch(base, { signal: AbortSignal.timeout(3000) })
    return r.ok && (await r.text()).includes('<title>Crosslings</title>')
  } catch {
    return false
  }
}
async function ensureServer() {
  if (await available()) return
  const { createServer } = await import('vite')
  server = await createServer({ server: { host: 'localhost', port: 5173, strictPort: true } })
  await server.listen()
  server.printUrls()
  assert.ok(await available(), 'Could not start the island server.')
}
function openGame() {
  if (verify) return
  if (server) {
    server.openBrowser()
    return
  }
  const argv =
    process.platform === 'win32'
      ? ['explorer.exe', base]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', base]
  const child = spawn(argv[0], argv.slice(1), { detached: true, windowsHide: true, stdio: 'ignore' })
  child.on('error', () => console.log('Open ' + base + ' in your browser.'))
  child.unref()
}
async function demo() {
  const { chromium } = await import('playwright')
  const { player } = await import('../tests/fixtures.mjs')
  let browser
  const opts = {
    headless: verify,
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      ...(verify ? ['--enable-unsafe-swiftshader'] : []),
    ],
  }
  for (const channel of ['chrome', 'msedge']) {
    try {
      browser = await chromium.launch({ ...opts, channel })
      break
    } catch {}
  }
  if (!browser) throw Error('The bridge demo requires Chrome or Edge on this computer.')
  const sides = ['Left', 'Right']
  const pages = []
  try {
    for (let i = 0; i < 2; i++) {
      const p = await browser.newPage({ viewport: verify ? { width: 410, height: 710 } : null })
      pages.push(p)
      p.setDefaultTimeout(30000)
      const tab = await p.context().newCDPSession(p)
      const { width, height } = await p.evaluate(() => ({
        width: screen.availWidth,
        height: screen.availHeight,
      }))
      const w = Math.min(456, Math.floor(width / 2) - 8),
        h = Math.min(957, height - 18)
      if (!verify) {
        const { windowId } = await tab.send('Browser.getWindowForTarget')
        await tab.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } })
        await tab.send('Browser.setWindowBounds', {
          windowId,
          bounds: {
            left: Math.round(width / 2 + (i - 1) * w),
            top: Math.round((height - h) / 2),
            width: w,
            height: h,
          },
        })
      }
      await p.addInitScript(
        (side) =>
          window.addEventListener('DOMContentLoaded', () => {
            document.title = 'Crosslings · ' + side + ' demo island'
          }),
        sides[i],
      )
    }
    console.log(
      'Warming two eggs together for 30 seconds. Leave both windows open while the bridge connects.',
    )
    await Promise.all(
      pages.map(async (p, i) => {
        const u = await player(i)
        const [name, value] = u.cookie.split('=')
        await p.context().addCookies([{ url: base, name, value, httpOnly: true }])
        await p.goto(base + '/?view=camp')
        await p.waitForSelector('#shell')
        await wait(650)
        await p.locator('#shell').dispatchEvent('keydown', { key: ' ', code: 'Space' })
        await p.waitForSelector('#enter', { timeout: 90000 })
        await p.click('#enter')
        await p.waitForSelector('#profile')
      }),
    )
    const [l, r] = pages
    console.log('Pairing adjacent edges...')
    await l.click('#bridge')
    await l.click('#inviteFriends')
    await l.waitForSelector('#qr[src]')
    const code = await l.locator('.code').innerText()
    assert.match(code, /^[A-Z2-9]{8}$/)
    await r.goto(base + '/?join=' + code)
    await r.waitForSelector('[data-match=left]')
    await l.click('[data-match=right]')
    await r.waitForFunction(() => document.querySelector('.seamTip')?.textContent.includes('Swipe in'))
    await r.click('[data-match=left]')
    await Promise.all(pages.map((p) => p.waitForSelector('#go')))
    console.log('Ready. Click Visit on either island. Click the visitor to greet or trade.')
    console.log('These are local demo accounts. Close both demo windows to finish.')
    if (verify) {
      await l.click('#go')
      await l.waitForFunction(() => document.querySelector('#go')?.textContent.includes('Run home'))
      await r.click('#bridge')
      await r.waitForSelector('[data-peer]')
      console.log('Two-context demo and actual handoff passed.')
    } else {
      await Promise.all(
        pages.map((p) => (p.isClosed() ? null : new Promise((resolve) => p.once('close', resolve)))),
      )
    }
  } finally {
    await browser.close()
  }
}
try {
  await ensureServer()
  if (pair) await demo()
  else {
    console.log('Crosslings is ready at ' + base)
    if (server && !verify)
      console.log('Keep this window open during play. Press Ctrl+C to stop the server.')
    openGame()
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  if (server && (verify || pair || process.exitCode)) await server.close()
}
