import { randomGenes, forms, coats, ears, personalities, mascot } from '../shared/genes'
import { portrait } from './creature'
import { chirp } from './audio'
import '@fontsource-variable/nunito'
import './gallery.css'
export function gallery() {
  const root = document.getElementById('game')!
  root.innerHTML = `<section class="gallery"><header><a href="/">‹ Crosslings</a><h1>Creature study</h1>
    <button>Shuffle 50</button></header><div></div></section>`
  const rack = root.querySelector('div')!
  let epoch = 0
  function shuffle() {
    const n = ++epoch
    rack.replaceChildren()
    const draw = (i: number) => {
      if (n !== epoch || i >= 50) return
      const g = randomGenes()
      const button = document.createElement('button')
      button.appendChild(portrait(g, 300))
      button.insertAdjacentHTML(
        'beforeend',
        `<b>${coats[g.coat]} ${ears[g.ears]}</b><span>${personalities[g.personality]} · ${forms[g.body]}</span>`,
      )
      button.onclick = () => {
        chirp(g)
        button
          .querySelector('canvas')!
          .animate([{ transform: 'translateY(-10%) rotate(-4deg)' }, { transform: 'none' }], 300)
      }
      rack.appendChild(button)
      if (i % 4 === 3) requestAnimationFrame(() => draw(i + 1))
      else draw(i + 1)
    }
    draw(0)
  }
  root.querySelector('header button')!.addEventListener('click', shuffle)
  shuffle()
}
