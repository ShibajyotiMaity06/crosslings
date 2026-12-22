// Run with the local Vite dev server open. Draw our own rig on a lagoon gradient.
import { base, launch, phone } from '../tests/browser.mjs'
import { writeFile } from 'node:fs/promises'
const browser = await launch()
try {
  const p = await phone(browser)
  await p.goto(base)
  await p.waitForSelector('#play', { timeout: 24000 })
  const icons = await p.evaluate(async () => {
    const { Critter } = await import('/src/creature.ts')
    const { mascot } = await import('/shared/genes.ts')
    const { canvas, glow, gradient, oval } = await import('/src/paint.ts')
    const rig = new Critter(mascot, 3.25)
    return [512, 192, 180, 64].map((n) => {
      const c = canvas(n)
      c.scale(n / 512, n / 512)
      c.fillStyle = gradient(c, 0, 0, 140, 512, '#33eff0', '#1bc3be', '#107db2', '#05487e')
      c.fillRect(0, 0, 512, 512)
      glow(c, 94, 60, 376, 354, '#ffffacb5')
      for (let i = 0; i < 18; i++) {
        const x = (i * 173) % 528,
          y = (i * 73) % 530
        oval(c, x, y, 6 + (i % 7), 6 + (i % 7), '#fbfff13f')
      }
      for (const [x, y, s] of [
        [57, 320, 21],
        [448, 113, 18],
        [410, 76, 11],
        [101, 153, 12],
      ]) {
        c.save()
        c.translate(x, y)
        c.fillStyle = '#fffcc1'
        c.beginPath()
        c.moveTo(0, -s)
        for (let i = 0; i < 4; i++) {
          c.quadraticCurveTo(s * 0.12, -s * 0.1, s, 0)
          c.rotate(Math.PI / 2)
        }
        c.fill()
        c.restore()
      }
      c.translate(256, 602)
      c.scale(3.02, 3.02)
      rig.draw(c, { time: -1, lookX: 0.08, lookY: 0, native: 'Jungle' })
      return [n, c.canvas.toDataURL('image/png').split(',')[1]]
    })
  })
  for (const [n, data] of icons)
    await writeFile('public/crosslings-' + n + '.png', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
