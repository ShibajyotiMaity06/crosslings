// Stitch actual phone-sized screenshots at the centers of their shared edges.
// Run after tests/festival.mjs with COUNT=5 and SEATS=4.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

await mkdir('docs/preview', { recursive: true })
const path = (stem) => 'test-results/table/' + stem + '.png'
async function strip(target, stems, width, gap) {
  const cards = await Promise.all(
    stems.map((s) => sharp(path(s)).resize({ width }).png().toBuffer({ resolveWithObject: true })),
  )
  const height = Math.max(...cards.map((x) => x.info.height)) + gap * 2
  const outer = sharp({
    create: { width: (width + gap) * cards.length + gap, height, channels: 3, background: '#0b1a23' },
  })
  const row = cards.map(({ data, info }, i) => ({
    input: data,
    left: gap + i * (width + gap),
    top: Math.floor((height - info.height) / 2),
  }))
  await outer
    .composite(row)
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile('docs/preview/' + target + '.jpg')
}
await strip('hollow', ['hollow4-0', 'hollow4-1', 'hollow4-2', 'hollow4-3'], 314, 6)
await strip(
  'track',
  Array.from({ length: 5 }, (_, i) => 'race5-' + i),
  302,
  5,
)
await strip('festival', ['spin', 'hide-0', 'rescue-0', 'rescue-open'], 320, 8)
