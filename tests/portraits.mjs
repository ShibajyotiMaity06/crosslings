// Contact sheet for inspecting coat/ear/eye combinations and poses.
import { launch, base } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  await p.route('**/portrait-samples', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0;background:linear-gradient(120deg,#526467,#1d2c37);display:grid;grid-template-columns:repeat(5,1fr)"></body>',
    }),
  )
  await p.goto(base + '/portrait-samples')
  await p.evaluate(async () => {
    const { mascot, randomGenes, seedRandom } = await import('/shared/genes.ts')
    const { portrait } = await import('/src/creature.ts')
    const random = seedRandom(4979)
    for (let i = 0; i < 20; i++) {
      const g = i
        ? { ...randomGenes(random), coat: i % 12, ears: i % 6, pattern: Math.floor(i * 0.63) % 6 }
        : mascot
      const pose = { time: i < 12 ? -1 : 0.65, mood: i === 14 ? 'sleep' : i === 15 ? 'happy' : 'idle' }
      if (i >= 12)
        pose.native = ['Jungle', 'Sky', 'Volcano', 'Mushroom', 'Snow', 'Ocean', 'Swamp', 'Desert'][
          i - 12
        ]
      document.body.append(portrait(g, 275, pose))
    }
  })
  await mkdir('test-results', { recursive: true })
  await p.screenshot({ path: 'test-results/portraits-' + (process.env.TAKE || 'study') + '.png' })
} finally {
  await browser.close()
}
