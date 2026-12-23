// Gallery photography uses the normal developer camera with a fixed time
// of day and a choice of viewpoint. The layout only resizes and tiles frames.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const shot = (view, face, dark = 0, rain = 0, climate = 'Clear') => ({ view, face, dark, rain, climate })
const itinerary = {
  Range: [
    shot('title'),
    shot('73:50:-.13:.03:5.1', 0.45, 0.84),
    shot('0:300:.31:.024:2.97', 3.8),
    shot('2', 0.65, 0.07),
  ],
  Jungle: [
    shot('365:-115:-.15:-.19:4.4', -0.72),
    shot('-62:158:-.1:-.074:4.6', -1.39, 0.69, 0.28, 'Showers'),
    shot('360:-122:.09:-.16:3.9', 0.47),
    shot('title'),
  ],
  Snow: [
    shot('-507:-552:.77:-.192:5.1', -0.19, 0.06, 0.21, 'Snowfall'),
    shot('0:300:.23:-.41:5.17', -0.86, 1, 0.18, 'Snowfall'),
    shot('0:300:.24:.075:3.94', -0.57, 0, 0, 'Snowfall'),
    shot('title'),
  ],
  Desert: [
    shot('-507:-552:.811:-.229:4.79', -0.139, 0.093),
    shot('743:120:-.29:.084:5.05', 0.93, 0.81),
    shot('-655:144:-.52:-.19:5', 1.57),
    shot('title'),
  ],
  Ocean: [
    shot('-11:193:.05:-.127:4.43', -0.16, 0.09),
    shot('-116:92:.228:.072:4.76', -0.41, 0.9),
    shot('-86:192:.31:.23:4.7', 0.55),
    shot('title'),
  ],
  Volcano: [
    shot('413:516:-.13:-.13:5.4', 0.56),
    shot('0:289:-.153:-.18:4.41', 0.65, 0.864),
    shot('-86:192:.035:-.147:4.94', -1.03, 0.101),
    shot('title'),
  ],
  Mushroom: [
    shot('-93:157:-.37:-.044:4.16', 0.61),
    shot('-70:156:.29:-.085:4.4', -0.77, 0.961),
    shot('-86:192:-.12:-.034:5.65', 0.95),
    shot('title'),
  ],
  Sky: [
    shot('0:300:-.061:-.289:5.41', -0.77, 0.086),
    shot('155:-622:.29:-.19:4.8', -0.62, 1),
    shot('0:300:.49:.018:3.9', 0.78),
    shot('title'),
  ],
  Swamp: [
    shot('-74:167:.286:.36:4.42', -0.31, 0.169),
    shot('0:300:-.135:.001:4.24', -0.73, 0.95),
    shot('-13:257:-.09:.01:5', 0.96),
    shot('title'),
  ],
}
const names = Object.keys(itinerary)
const root = 'test-results/visual/gallery'
if (!process.env.LAYOUT) {
  for (const stops of Object.values(itinerary))
    stops.forEach((view, i) => (view.name = ['day', 'night', 'detail', 'opening'][i]))
  process.env.CAMERAS = JSON.stringify(itinerary)
  process.env.MAPS = names.join(',')
  process.env.SIZE = '1680x1050'
  process.env.TAKE = 'gallery'
  process.env.FRAMES = '58'
  await import('../tests/visual.mjs')
}

const dest = 'docs/preview'
await mkdir(dest, { recursive: true })
async function place(file, selectors, w) {
  const sep = 6,
    h = Math.round(w * 0.625)
  const tiles = await Promise.all(
    names.map(async (name, index) => ({
      input: await sharp(root + '/' + name + '-' + selectors[index] + '.jpg')
        .resize(w, h)
        .png()
        .toBuffer(),
      left: (index % 3) * (w + sep),
      top: Math.floor(index / 3) * (h + sep),
    })),
  )
  const create = { width: w * 3 + 2 * sep, height: h * 3 + 2 * sep, channels: 3, background: '#0b181c' }
  await sharp({ create })
    .composite(tiles)
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(dest + '/' + file + '.jpg')
}
await place('regions', ['day', 'detail', 'day', 'day', 'day', 'detail', 'day', 'day', 'day'], 848)
await place(
  'twilight',
  names.map(() => 'night'),
  688,
)
