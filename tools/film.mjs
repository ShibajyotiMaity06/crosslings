import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { score } from './score.mjs'

const dir = 'test-results/duet/'
const publicDir = 'public/visit/'
await mkdir(publicDir, { recursive: true })
const { marks: m, sizes } = JSON.parse(await readFile(dir + 'marks.json', 'utf8'))
const ff = (...params) => {
  const run = spawnSync(
    process.env.FFMPEG || 'ffmpeg',
    ['-loglevel', 'error', '-y', ...params.map(String)],
    { stdio: 'inherit', windowsHide: true },
  )
  if (run.error) throw run.error
  assert.equal(run.status, 0)
}
// Preserve the centre seam. Trim only the water above and below the
// islands to fit the two actual browser viewports side-by-side at 16:9.
assert(
  sizes.every(([width, height, offset]) => width === 856 && height === 1440 && Math.abs(offset) < 33),
)
const capture = dir + 'both.mp4'
const compose = [
  '[0:v]fps=30,crop=856:964:0:238[left]',
  '[1:v]fps=30,crop=856:964:0:238[right]',
  '[left][right]hstack,setsar=1,format=yuv420p',
].join(';')
ff(
  '-i',
  dir + '0.webm',
  '-i',
  dir + '1.webm',
  '-filter_complex',
  compose,
  '-threads',
  4,
  '-c:v',
  'libx264',
  '-crf',
  14,
  '-preset',
  'veryfast',
  capture,
)
const middle = (m.visit + m.arrived) / 2000
ff(
  '-ss',
  middle,
  '-i',
  capture,
  '-frames:v',
  1,
  '-vf',
  'scale=1376:774:flags=lanczos',
  '-q:v',
  90,
  publicDir + 'cross.webp',
)
// Ten bars, 80 bpm. The five-second break is cut for length. The full
// length two-screen clip is kept alongside the original recordings.
const tour = 'test-results/Crosslings.webm'
const cuts = [
  [tour, 0.25, 3],
  [tour, 4.5, 3],
  [tour, 32.4, 3],
  [capture, Math.max(0, m.visit / 1000 - 0.88), 4.5],
  [capture, m.broken / 1000 - 0.6, 3],
  [tour, 21.69, 1.5],
  [tour, 56.35, 3],
  [tour, 72.36, 3],
  [tour, 84.35, 3],
  [tour, 92.6, 3],
]
const tracks = []
for (const [i, [file, time, duration]] of cuts.entries()) {
  const filter = ['fps=30', 'scale=1280:720:flags=lanczos', 'setsar=1', 'format=yuv420p']
  if (!i) filter.push('fade=t=in:d=0.36')
  if (i === cuts.length - 1) filter.push('fade=t=out:st=2.28:d=0.7')
  const name = 'shot-' + i + '.mp4'
  ff(
    '-ss',
    time,
    '-i',
    file,
    '-an',
    '-vf',
    filter.join(','),
    '-frames:v',
    duration * 30,
    '-threads',
    4,
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '19',
    '-maxrate',
    '2900k',
    '-bufsize',
    '3500k',
    '-g',
    '60',
    dir + name,
  )
  tracks.push("file '" + name + "'")
  console.log('Scene', i + 1, 'of', cuts.length)
}
await writeFile(dir + 'inputs.txt', tracks.join('\n'))
const wav = score()
await writeFile(dir + 'score.wav', wav)
ff(
  '-f',
  'concat',
  '-safe',
  1,
  '-i',
  dir + 'inputs.txt',
  '-i',
  dir + 'score.wav',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-movflags',
  '+faststart',
  '-t',
  30,
  publicDir + 'journey.mp4',
)
