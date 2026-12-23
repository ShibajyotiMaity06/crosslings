import { type Wonder, wonders, wonderKeys } from '../shared/config'
import type { Save } from '../shared/life'
import { modal, art, tapLink, root, byId } from './ui'
import { note } from './audio'
import { icon } from './icons'
import './secrets.css'

function miniature(k: Wonder) {
  const motes = Array.from(
    { length: k === 'spores' ? 26 : 12 },
    (_, i) =>
      '<i style="--x:' +
      (((i * 37) % 66) + 17) +
      '%;--delay:-' +
      (i * 1.413).toFixed(2) +
      's;--speed:' +
      (2.2 + (i % 5) * 0.46) +
      's"></i>',
  ).join('')
  return '<div class="miniature ' + k + '">' + art('secret-' + k) + motes + '</div>'
}
function showWonder(k: Wonder, back: () => void) {
  const info = wonders[k]
  modal(
    info.name,
    miniature(k) +
      '<h3>' +
      info.pair.join(' + ') +
      '</h3><p>' +
      info.story +
      '</p><button id="backToSecrets" class="soft full">' +
      icon('BookOpen', 18) +
      ' Field Journal</button>',
    'foundSecret',
  )
  tapLink(byId('backToSecrets'), back)
}
export function revealWonder(k: Wonder, open: () => void) {
  byId('foundWonder')?.remove()
  const b = document.createElement('button')
  b.id = 'foundWonder'
  b.innerHTML =
    miniature(k) +
    '<span><small>Island secret</small>' +
    wonders[k].name +
    '</span>' +
    icon('ChevronRight', 19)
  root.appendChild(b)
  tapLink(b, () => {
    b.remove()
    showWonder(k, open)
  })
  note(415, 493, 0.05, 0.26)
  note(554, 660, 0.26, 0.44)
  note(k === 'frog' ? 145 : 830, k === 'frog' ? 83 : 995, 0.48, 0.51)
  setTimeout(() => b.remove(), 6700)
}
export function journalSecrets(s: Save) {
  const count = wonderKeys.filter((k) => s.secrets?.[k] !== undefined).length
  const tiles = wonderKeys.map((k) => {
    const info = wonders[k],
      got = s.secrets?.[k] !== undefined
    return (
      '<button data-wonder="' +
      k +
      '" ' +
      (got ? '' : 'disabled') +
      '>' +
      (got ? art('secret-' + k) : icon('Search', 26)) +
      '<span><b>' +
      (got ? info.name : 'Undiscovered') +
      '</b><small>' +
      info.pair.join(' + ') +
      '</small></span></button>'
    )
  })
  return (
    '<h3>Island secrets <small>' +
    count +
    ' / ' +
    wonderKeys.length +
    '</small></h3><div class="secretsGrid">' +
    tiles.join('') +
    '</div>' +
    '<p>Join these edges or connect to friends who have. Tap a discovery to see it again.</p>'
  )
}
export function bindSecrets(page: HTMLElement, open: () => void) {
  for (const k of wonderKeys) {
    const b = page.querySelector<HTMLButtonElement>('[data-wonder="' + k + '"]:enabled')
    if (b) tapLink(b, () => showWonder(k, open))
  }
}
