import type { Genes } from '../shared/genes'
let audio: AudioContext | undefined
let output: GainNode | undefined
let muted = false
try {
  muted = localStorage.getItem('crosslings-muted') === '1'
} catch {}
function resumeAudio() {
  if (!audio || muted || document.hidden) return
  if (audio.state !== 'running') void audio.resume().catch(() => {})
}
function pauseAudio() {
  if (!audio) return
  void audio.suspend().catch(() => {})
}
function changeFocus() {
  if (document.hidden) pauseAudio()
  else resumeAudio()
}
export function isMuted() {
  return muted
}
export function mute(value: boolean) {
  muted = value
  try {
    localStorage.setItem('crosslings-muted', muted ? '1' : '0')
  } catch {}
  if (output) output.gain.value = muted ? 0 : 0.55
  if (muted) pauseAudio()
  else {
    unlock()
    environment?.(setting[0], setting[1], setting[2] === 'night')
  }
}
export function unlock() {
  if (muted || document.hidden) return
  try {
    if (!audio) {
      audio = new AudioContext()
      output = audio.createGain()
      output.gain.value = 0.55
      output.connect(audio.destination)
      document.addEventListener('visibilitychange', changeFocus)
      window.addEventListener('pagehide', pauseAudio)
      window.addEventListener('pageshow', changeFocus)
      window.setTimeout(livingAir, 6900)
    }
    if (!environment && setting[0]) environmentSound(setting[0], setting[1], setting[2] === 'night')
    resumeAudio()
  } catch {
    /* Play silently on devices without Web Audio. */
  }
}

// All beds and transients are synthesised locally from a shared noise buffer.
let sample: AudioBuffer | undefined,
  environment: ((region: string, climate: string, night: boolean) => void) | undefined
let setting = ['', '', '']
let lastStep = -1
function noise(ctx: AudioContext) {
  if (sample) return sample
  sample = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate)
  const data = sample.getChannelData(0)
  let seed = 318772
  for (let j = 0; j < data.length; j++) {
    seed = (1664525 * seed + 1013904223) >>> 0
    data[j] = seed / 0x80000000 - 1
  }
  return sample
}
function wind(ctx: AudioContext, bus: GainNode) {
  // Two slowly breaking waves in different frequency bands.
  function swell(offset: number, rate: number, depth: number, freq: number) {
    const source = ctx.createBufferSource()
    source.buffer = noise(ctx)
    source.loop = true
    source.playbackRate.value = 1 + offset * 0.031
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.69
    filter.frequency.value = freq
    const lfo = ctx.createOscillator(),
      shape = ctx.createGain(),
      wave = ctx.createGain(),
      level = ctx.createGain()
    lfo.frequency.value = rate
    shape.gain.value = depth
    lfo.connect(shape).connect(wave.gain)
    level.gain.value = 0
    source.connect(filter).connect(wave).connect(level).connect(bus)
    source.start(0, offset)
    lfo.start()
    return (hz: number, gain: number) => {
      filter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.73)
      level.gain.setTargetAtTime(gain, ctx.currentTime, 0.74)
    }
  }
  const low = swell(0.37, 0.118, 0.46, 206),
    high = swell(1.43, 0.193, 0.65, 895)
  return (region: string, climate: string, night: boolean) => {
    const sea = region === 'Ocean',
      fire = region === 'Volcano',
      sand = region === 'Desert'
    const rain = climate === 'Showers',
      gust = climate === 'Breezy'
    low(fire ? 118 : sea ? 315 : sand ? 414 : 248, fire ? 0.158 : sea ? 0.113 : gust ? 0.092 : 0.068)
    high(
      rain ? 2422 : sea ? 1227 : region === 'Snow' ? 675 : 1480,
      rain ? 0.039 : sea ? 0.025 : night ? 0.006 : gust ? 0.022 : 0.011,
    )
  }
}
export function environmentSound(region: string, climate: string, night: boolean) {
  const k = night ? 'night' : 'day'
  if (setting[0] === region && setting[1] === climate && setting[2] === k && (!audio || environment))
    return
  setting = [region, climate, k]
  if (!audio || !output || muted) return
  environment ??= wind(audio, output)
  environment(region, climate, night)
}

function livingAir() {
  if (!muted && !document.hidden && audio?.state === 'running' && setting[0]) {
    const [region, climate, hour] = setting
    const warm = ['Swamp', 'Jungle', 'Range'].includes(region)
    if (region === 'Sky' || region === 'Mushroom') {
      // Long inharmonic wind chimes.
      const f = region === 'Sky' ? 660 : 440
      for (const [i, pitch] of [1, 1.5, 2, 1.125].entries()) {
        note(f * pitch, f * pitch, i * 0.317, 2.34, 0.014)
        note(f * pitch * 2.71, f * pitch * 2.71, i * 0.317, 0.4, 0.005)
      }
    } else if (warm && hour === 'night') {
      for (let i = 0; i < 7; i++) note(3187, 3504, 0.088 * i, 0.056, 0.006)
    } else if (warm && climate !== 'Showers') {
      const f = region === 'Jungle' ? 1650 : 1250
      note(f, f * 1.31, 0, 0.184, 0.024)
      note(f * 1.35, f * 1.14, 0.166, 0.086, 0.015)
      for (let i = 0; i < 3; i++) note(f * 1.15, f * 0.91, 0.34 + 0.085 * i, 0.08, 0.015)
    } else if (region === 'Ocean') {
      note(195, 196, 0, 2.54, 0.017)
      note(294, 293, 0.1, 2.31, 0.009)
    }
  }
  window.setTimeout(livingAir, 13400 + Math.random() * 12100)
}
export function footfall(wet = false) {
  if (!audio || !output || muted || document.hidden || audio.state !== 'running') return
  const now = audio.currentTime
  // Pairs of paws land together. Sound one transient per pair.
  if (now - lastStep < (wet ? 0.27 : 0.117)) return
  lastStep = now
  const [region, climate] = setting
  const crunch = region === 'Snow' || region === 'Desert'
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    envelope = audio.createGain()
  source.buffer = noise(audio)
  filter.type = 'lowpass'
  const start = wet ? 2900 : crunch ? 3700 : climate === 'Showers' ? 2140 : 1150
  const duration = wet ? 0.245 : crunch ? 0.134 : 0.091
  source.playbackRate.value = 0.9 + 0.18 * Math.random()
  filter.frequency.setValueAtTime(start, now)
  filter.frequency.exponentialRampToValueAtTime(wet ? 420 : 219, now + duration)
  envelope.gain.setValueAtTime(0, now)
  envelope.gain.linearRampToValueAtTime(wet ? 0.18 : 0.103, now + 0.009)
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  source.connect(filter).connect(envelope).connect(output)
  source.start(now, Math.random() * 2)
  source.stop(now + duration)
  if (wet) note(332, 670, 0.049, 0.103, 0.033)
  else note(141, 72, 0, 0.091, 0.043)
}

export function note(
  hz: number,
  end: number,
  delay = 0,
  length = 0.2,
  level = 0.14,
  type: OscillatorType = 'sine',
) {
  if (!audio || !output || muted || document.hidden) return
  const at = audio.currentTime + delay
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(hz, at)
  osc.frequency.exponentialRampToValueAtTime(end, at + length * 0.8)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(level, at + 0.014)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain)
  gain.connect(output)
  osc.start(at)
  osc.stop(at + length + 0.02)
}
export function chirp(g: Genes) {
  unlock()
  const f = 300 + g.voice * 12 + g.body * 29
  for (let j = 0; j < 2 + (g.personality % 2); j++) {
    const at = j * (0.09 + 0.01 * g.legs),
      pitch = f * (1 + 0.26 * j)
    const end = pitch * (j === 0 ? 1.45 : 0.85 + 0.045 * g.ears)
    note(pitch, end, at, 0.18, 0.19, 'sine')
    note(pitch * 2.01, end * 2, at, 0.115, 0.05, g.voice % 2 ? 'triangle' : 'sine')
    note(pitch * 3, end * 3, at, 0.09, 0.02)
  }
}
