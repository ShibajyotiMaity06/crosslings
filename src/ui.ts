import { icon } from './icons'
import { note, unlock } from './audio'
import { Scene } from './scene'
export const root = document.getElementById('game')!
export const scene = new Scene()
export const ui = document.createElement('div')
export function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T
}
export function escapeText(s: string) {
  const tmp = document.createElement('span')
  tmp.textContent = s
  return tmp.innerHTML
}
export function clickSound() {
  unlock()
  note(490, 685, 0, 0.102, 0.068)
  note(890, 1080, 0.038, 0.089, 0.039)
}
export function art(name: string, alt = '', cl = '') {
  return `<img class="${cl}" draggable="false" alt="${escapeText(alt)}" src="/art/${name}.webp">`
}
let toastTimer = 0
export function toast(text: string, duration = 2400) {
  clearTimeout(toastTimer)
  let tip = byId('toast')
  if (!tip) {
    tip = document.createElement('div')
    tip.id = 'toast'
    tip.setAttribute('role', 'status')
    root.appendChild(tip)
  }
  tip.textContent = text
  toastTimer = window.setTimeout(() => tip.remove(), duration)
}
export function fail(e: unknown) {
  toast(e instanceof Error ? e.message : 'Please try again.', 3600)
}
export function close() {
  const d = byId<HTMLDialogElement>('dialog')
  d?.close()
  d?.remove()
}
export function modal(title: string, body: string, className = '', dismiss = true) {
  close()
  const d = document.createElement('dialog')
  d.id = 'dialog'
  d.className = className
  d.setAttribute('aria-labelledby', 'dialogTitle')
  d.innerHTML = `<div class="paper"><div class="dialogTop"><h2 id="dialogTitle">${escapeText(title)}</h2>
    ${dismiss ? `<button id="dismiss" class="round close" aria-label="Close">${icon('X')}</button>` : ''}</div>
    <div class="dialogBody">${body}</div></div>`
  root.appendChild(d)
  if (dismiss) {
    byId('dismiss').onclick = close
    d.addEventListener('click', (e) => {
      if (e.target === d) close()
    })
  } else d.oncancel = (e) => e.preventDefault()
  d.addEventListener('close', () => d.remove())
  d.showModal()
  document.querySelector<HTMLElement>('#dialog input')?.focus()
  return d
}
export function errorLine(e: unknown) {
  const line = byId('error')
  if (!line) return fail(e)
  line.textContent = e instanceof Error ? e.message : 'Please try again.'
}
export function label(s: string) {
  return s[0].toUpperCase() + s.slice(1)
}
export async function copy(value: string, el: HTMLElement) {
  try {
    await navigator.clipboard.writeText(value)
    el.textContent = 'Copied'
  } catch {
    el.textContent = 'Select the code above'
  }
}
export function tapLink(el: HTMLElement, fn: () => void) {
  el.onclick = () => {
    clickSound()
    fn()
  }
}
