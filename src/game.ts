import '@fontsource-variable/manrope/index.css'
import '@fontsource/marcellus/latin-400.css'
import './game.css'
import './story.css'
import { byId, ui, root, scene, modal, close, copy, tapLink, fail, errorLine } from './ui'
import { welcomeEgg } from './first'
import { create, resume, recover } from './store'
import { type Save } from '../shared/life'
import { island } from './isle'
import { wordmark } from './logo'
import { icon } from './icons'
import { mute, isMuted, note, unlock } from './audio'
import './camp.css'

export function soundToggle() {
  const b = byId('sound')
  const refresh = () => {
    b.innerHTML = icon(isMuted() ? 'VolumeX' : 'Volume2')
    b.setAttribute('aria-label', isMuted() ? 'Enable sound' : 'Mute sound')
  }
  refresh()
  b.onclick = () => {
    mute(!isMuted())
    refresh()
    unlock()
    note(580, 750)
  }
}
export async function start() {
  const connection = () => {
    if (navigator.onLine) byId('offline')?.remove()
    else if (!byId('offline'))
      root.insertAdjacentHTML(
        'beforeend',
        '<aside id="offline" role="alert">Offline · Reconnect to save and visit</aside>',
      )
  }
  window.addEventListener('online', connection)
  window.addEventListener('offline', connection)
  connection()
  ui.id = 'ui'
  root.appendChild(ui)
  ui.innerHTML = '<div class="loading"><span></span><b>Growing your island…</b></div>'
  const [, logo, saved] = await Promise.all([
    scene.init(root),
    wordmark(),
    resume().catch((e) => {
      fail(e)
      return undefined
    }),
  ])
  function load(s: Save) {
    if (s.pets.length) island(s)
    else welcomeEgg(s, island)
  }
  if (saved) return load(saved)
  const leave = scene.showFamily()
  ui.innerHTML = `<div class="opening">
    <button id="sound" class="round glass"></button>
    <h1></h1>
    <div class="welcome">
      <button id="play" class="gold">${icon('Play', 27)} Start playing</button>
      <button id="return" class="link">${icon('KeyRound', 18)} Recover island</button>
    </div></div>`
  ui.querySelector('h1')!.append(logo)
  soundToggle()
  function proceed(s: Save) {
    close()
    leave()
    load(s)
  }
  function account(returning: boolean) {
    const heading = returning ? 'Recover island' : 'What’s your nickname?'
    modal(
      heading,
      `<form id="nameForm">
      <p>${returning ? 'Enter your private recovery code to return to your island.' : 'Friends will see this name. Pick a nickname instead of your real name.'}</p>
      <a href="/privacy" target="_blank" rel="noopener noreferrer" class="notice">Privacy notice</a>
      <input id="playerName" autocapitalize="${returning ? 'characters' : 'words'}" autocomplete="off" required maxlength="${returning ? 48 : 15}" aria-label="${returning ? 'Recovery code' : 'Nickname'}" placeholder="${returning ? 'Recovery code' : 'Nickname'}">
      <div id="error" role="alert"></div>
      <button type="submit" class="gold">${returning ? 'Recover' : 'Continue'} ${icon('ArrowRight')}</button></form>`,
    )
    byId('nameForm').onsubmit = async (e) => {
      e.preventDefault()
      const button = byId('nameForm').querySelector('button')!
      button.disabled = true
      try {
        const input = byId<HTMLInputElement>('playerName').value.trim()
        if (returning) {
          proceed(await recover(input))
          return
        }
        const { save, code } = await create(input)
        if (!code) return proceed(save)
        modal(
          'Keep this code safe',
          `<p>Save this private code to recover your island on another device. Anyone with it can access your game.</p>
          <code class="code">${code}</code><button id="copy" class="soft full">${icon('Copy', 18)} Copy code</button>
          <button id="saved" class="gold">I saved it ${icon('Check')}</button>`,
          '',
          false,
        )
        byId('copy').onclick = () => void copy(code, byId('copy'))
        tapLink(byId('saved'), () => proceed(save))
      } catch (err) {
        errorLine(err)
        button.disabled = false
      }
    }
  }
  tapLink(byId('play'), () => account(false))
  tapLink(byId('return'), () => account(true))
  const entry = new URLSearchParams(location.search).get('entry')
  if (entry === 'create' || entry === 'recover') account(entry === 'recover')
}
