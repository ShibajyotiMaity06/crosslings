import { seedRandom } from '../shared/genes.ts'

// "Two shores" — a short, original piece for the local gameplay reel.
// The browser never synthesizes this score. Render a stereo WAV offline.
export function score() {
  const rate = 44100,
    n = rate * 30,
    tau = Math.PI * 2
  const ch = [new Float32Array(n), new Float32Array(n)]
  const random = seedRandom(1091)
  const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12)
  const wave = Math.sin,
    beat = 0.75
  function place(start, duration, az, level, osc) {
    const t0 = Math.round(start * rate),
      frames = Math.ceil(duration * rate)
    const left = level * Math.sqrt(0.5 - 0.5 * az),
      right = level * Math.sqrt(0.5 + 0.5 * az)
    for (let i = 0; i < frames && i + t0 < n; i++) {
      const t = i / rate,
        sample = osc(t, i) * Math.min(1, (frames - i) / 1100, i / 160)
      ch[0][i + t0] += sample * left
      ch[1][i + t0] += sample * right
    }
  }
  function harp(start, pitch, amp, side = 0) {
    const w = tau * hz(pitch)
    const color = 1 + random() * 0.002
    place(start, 3.8, side, amp, (t) => {
      const a = w * t
      return (
        (wave(a + 0.22 * Math.exp(-14 * t)) +
          0.35 * wave(a * color) +
          (0.57 * wave(a * 2.001) + 0.26 * wave(a * 3.003) + 0.13 * wave(a * 4.015)) *
            Math.exp(-3.8 * t) +
          0.057 * (random() - 0.5) * Math.exp(-48 * t)) *
        Math.exp(-1.83 * t)
      )
    })
  }
  function flute(start, pitch, beats, amp) {
    const w = tau * hz(pitch),
      duration = beats * beat
    place(start, duration + 0.66, 0.24, amp, (t) => {
      const a = w * t + 0.17 * wave(5 * t) * wave(31 * t) - 0.64 * Math.exp(-32 * t)
      return (
        (0.96 * wave(a) +
          0.134 * wave(2 * a + 0.12) +
          0.045 * wave(3 * a + 0.52) +
          0.014 * (random() - 0.5)) *
        (1 - Math.exp(-18 * t)) *
        Math.exp(-Math.max(0, t - duration + 0.12) * 7.5)
      )
    })
  }
  function bell(start, pitch, v, az) {
    const w = tau * hz(pitch)
    place(
      start,
      4.6,
      az,
      v,
      (t) =>
        (wave(t * w) + 0.26 * wave(t * w * 2.028) + 0.19 * wave(t * w * 3.97) * Math.exp(-1.4 * t)) *
        Math.exp(-1.25 * t),
    )
  }
  function strings(start, pitch, amp, side) {
    const w = tau * hz(pitch)
    const phase = tau * random()
    place(start, 4, side, amp, (t) => {
      const a = w * t + wave(t * 24 + phase) * 0.046
      return (
        (wave(a) +
          0.4 * wave(2 * a) +
          0.11 * wave(3 * a) +
          0.21 * wave(4 * a) +
          0.055 * wave(5 * a) +
          0.62 * wave(a * 1.003 + phase)) *
        Math.min(1, t * 2.28) *
        Math.min(1, (4 - t) * 0.85)
      )
    })
  }
  const harmony = [
    [38, 57, 62, 66, 69],
    [35, 54, 59, 62, 66],
    [31, 55, 59, 62, 69],
    [33, 52, 57, 62, 64],
    [30, 54, 57, 62, 66],
    [31, 55, 59, 62, 67],
    [35, 54, 59, 62, 66],
    [28, 55, 59, 64, 67],
    [33, 52, 57, 61, 69],
    [38, 54, 57, 62, 66],
  ]
  for (const [bar, chord] of harmony.entries()) {
    const start = bar * 3
    for (const [i, pitch] of chord.entries()) {
      strings(start, pitch, i === 0 ? 0.147 : 0.039, i === 0 ? 0 : i % 2 ? -0.61 : 0.58)
    }
    harp(start, chord[0] + 12, 0.19, -0.25)
    const pattern = [1, 2, 3, 4, 2, 3, 4, 3]
    for (const [j, index] of pattern.entries()) {
      if (bar === 9 && j > 3) break
      harp(
        start + 0.011 + random() * 0.008 + j * beat * 0.5,
        chord[index],
        j % 4 ? 0.095 : 0.18,
        -0.38 + 0.11 * index,
      )
    }
    if ([0, 2, 3, 6, 8, 9].includes(bar)) bell(start + 0.062, chord[4] + 12, 0.09, 0.58)
    if (bar >= 1 && bar < 9) {
      for (const b of [0, 2.5]) {
        place(
          start + b * beat,
          0.93,
          0,
          0.17,
          (t) => wave(t * tau * (52 + 37 * Math.exp(-19 * t))) * Math.exp(-6 * t),
        )
      }
    }
  }
  const phrase = [
    [2, 69, 1],
    [3, 74, 0.5],
    [3.5, 76, 0.5],
    [4, 78, 2],
    [6, 76, 1],
    [7, 74, 1],
    [8, 71, 1.5],
    [9.5, 69, 0.5],
    [10, 67, 1],
    [11, 69, 1],
    [12, 76, 2.6],
    [15, 74, 1],
    [16, 69, 2],
    [18, 66, 1.5],
    [19.5, 64, 0.5],
    [20, 62, 1.9],
    [22, 67, 1],
    [23, 69, 1],
    [24, 71, 1.6],
    [25.5, 74, 0.5],
    [26, 78, 0.9],
    [27, 81, 0.76],
    [28, 79, 1.9],
    [30, 78, 0.5],
    [30.5, 76, 1.5],
    [32, 73, 1.3],
    [33.5, 69, 0.45],
    [34, 76, 1.6],
    [36, 74, 2.2],
  ]
  for (const [b, note, length] of phrase) flute(b * beat, note, length, 0.184)
  for (const [i, note] of [78, 81, 83, 86].entries())
    bell(10.78 + i * 0.132, note, 0.083, -0.66 + 0.41 * i)
  for (const [i, note] of [81, 78, 74].entries()) bell(16.25 + i * 0.175, note, 0.063, 0.52 - 0.45 * i)

  // Diffuse taps mix from a copy to avoid feedback between the stereo channels.
  const dry = ch.map((x) => x.slice())
  for (let j = 0; j < 12; j++) {
    const lag = Math.floor((0.031 + 0.027 * j + 0.011 * random()) * rate)
    const amp = 0.142 * Math.exp(-0.16 * j)
    for (const side of [0, 1])
      for (let k = lag; k < n; k++) ch[side][k] += amp * dry[(side + j) % 2][k - lag]
  }
  let peak = 0,
    rms = 0
  for (let i = 0; i < n; i++)
    for (const data of ch) {
      data[i] = Math.tanh(1.08 * data[i]) * Math.min(1, i / (0.23 * rate), (n - 1 - i) / (1.35 * rate))
      peak = Math.max(peak, Math.abs(data[i]))
      rms += data[i] ** 2
    }
  const gain = Math.min(0.86 / peak, 0.146 / Math.sqrt(rms / (2 * n)))
  const wav = Buffer.alloc(44 + n * 4)
  wav.write('RIFF')
  wav.writeUInt32LE(36 + 4 * n, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 4, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(4 * n, 40)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 2; j++) wav.writeInt16LE(Math.round(32767 * gain * ch[j][i]), 44 + 4 * i + 2 * j)
  return wav
}
