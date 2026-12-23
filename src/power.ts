import { icon } from './icons'

const key = 'crosslings-power'
let reduced = false
try {
  const saved = localStorage.getItem(key)
  // Default to a lighter GPU load on phones that advertise limited memory.
  const ram = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  reduced = saved === null ? !!ram && ram <= 2 && matchMedia('(pointer:coarse)').matches : saved === '1'
} catch {
  /* Keep the choice for this tab when storage is unavailable. */
}
export const saving = () => reduced
const settings = new EventTarget()
export function onPowerChange(update: () => void) {
  settings.addEventListener('power', update)
}
export function campResolution() {
  const budget = reduced ? 860000 : 2750000
  return Math.min(
    devicePixelRatio,
    reduced ? 1.35 : 2,
    Math.max(reduced ? 0.73 : 1, Math.sqrt(budget / (innerWidth * innerHeight))),
  )
}
function caption() {
  return icon('Leaf', 18) + ' Battery saver ' + (reduced ? 'on' : 'off')
}
export function powerButton() {
  return '<button class="soft" id="powerSave" aria-pressed="' + reduced + '">' + caption() + '</button>'
}
export function connectPower() {
  const el = document.getElementById('powerSave')!
  el.onclick = () => {
    reduced = !reduced
    try {
      localStorage.setItem(key, reduced ? '1' : '0')
    } catch {}
    el.setAttribute('aria-pressed', String(reduced))
    el.innerHTML = caption()
    settings.dispatchEvent(new Event('power'))
  }
}
