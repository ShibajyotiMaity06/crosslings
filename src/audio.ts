import type { Genes } from '../shared/genes'
let audio: AudioContext | undefined
let output: GainNode | undefined
let muted = localStorage.getItem('crosslings-muted') === '1'
export function isMuted() {
  return muted
}
export function mute(value: boolean) {
  muted = value
  localStorage.setItem('crosslings-muted', muted ? '1' : '0')
  if (output) output.gain.value = muted ? 0 : 0.55
}
export function unlock() {
  if (muted) return
  try {
    if (!audio) {
      audio = new AudioContext()
      output = audio.createGain()
      output.gain.value = 0.55
      output.connect(audio.destination)
    }
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    /* Play silently on devices without Web Audio. */
  }
}
export function note(
  hz: number,
  end: number,
  delay = 0,
  length = 0.2,
  level = 0.14,
  type: OscillatorType = 'sine',
) {
  if (!audio || !output || muted) return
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
