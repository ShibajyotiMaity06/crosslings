import { membership as M, type Thread, rules as R, day } from '../shared/config'
import { design } from '../shared/membership'
import { growth } from '../shared/memory'
import { Critter } from './creature'
import { fabrics } from './thread'
import type { Island } from './isle'
import { byId, modal, tapLink, toast, errorLine, scene } from './ui'
import { icon } from './icons'
import { request, now, Conflict } from './store'
import './support.css'

type Mode = 'off' | 'test' | 'preview'
type Kind = 'status' | 'start' | 'refresh' | 'style' | 'end'

// A local fitting uses the same skeleton, coat and moving ribbons as camp.
// Only a successful response from the Worker changes the island wardrobe.
function fitting(game: Island, d: HTMLDialogElement, choice: () => Thread) {
  const c = byId<HTMLCanvasElement>('fitting').getContext('2d')!
  const p = game.petData
  const rig = new Critter(p.genes, 2.1)
  const pose = { native: p.native, changes: growth(p.memory) }
  let x = 0,
    y = 0,
    shown: Thread | undefined
  function draw() {
    if (!d.open || document.hidden || (scene.reduced && choice() === shown)) return
    c.setTransform(2, 0, 0, 2, 240, 446)
    c.clearRect(-120, -223, 240, 240)
    rig.draw(c, {
      ...pose,
      thread: choice(),
      time: scene.reduced ? -1 : performance.now() / 1000,
      lookX: x,
      lookY: y,
    })
    shown = choice()
  }
  if (!scene.reduced) {
    c.canvas.onpointermove = (e) => {
      const rect = c.canvas.getBoundingClientRect()
      x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      y = ((e.clientY - rect.top) / rect.height) * 2 - 1
    }
    c.canvas.onpointerleave = () => {
      x = y = 0
    }
  }
  const timer = window.setInterval(draw, scene.reduced ? 500 : 55)
  d.addEventListener('close', () => clearInterval(timer), { once: true })
  draw()
  return draw
}
export async function support(game: Island, check = false) {
  const d = modal(
    'Support Crosslings',
    `
 <div class="velvet">
   <div class="frameEtch" aria-hidden="true"><i></i><i></i><i></i></div>
   <canvas id="fitting" width="480" height="480" aria-label="Companion trying on a scarf"></canvas>
   <span id="fittingLabel">Fitting room</span>
 </div>
 <div class="clothList" role="group" aria-label="Scarf design">
 ${M.styles
   .map(
     (key) => `<button data-thread="${key}" aria-pressed="false">
    <img src="/wild/cloth/${key}.webp" alt=""><span>${fabrics[key].name}</span>${icon('Check', 13)}</button>`,
   )
   .join('')}
 </div>
 <div class="loftCopy"><b>Three scarves · ${R.memberCapacity} companion slots</b>
 <small>Free islands have ${R.capacity} places. Your companions stay if you cancel. Genes and raid strength are the same for everyone.</small></div>
 <div id="offer" aria-live="polite">Checking your island…</div>
 <div id="error" role="alert"></div>
 <a class="loftLink" href="/about#support" target="_blank" rel="noopener noreferrer">About this project ${icon('ArrowRight', 14)}</a>`,
    'tailor',
  )
  const area = byId('offer')
  const tiles = d.querySelectorAll<HTMLButtonElement>('[data-thread]')
  let chosen = game.save.membership?.style ?? M.styles[0]
  let mode: Mode | undefined
  let busy = false
  let confirm = false
  let checkout: URL | undefined
  const draw = fitting(game, d, () => chosen)
  const show = () => {
    if (!d.isConnected) return
    for (const button of tiles) {
      button.setAttribute('aria-pressed', String(button.dataset.thread === chosen))
      button.disabled = busy || confirm
    }
    draw()
    const m = game.save.membership
    const active = design(game.save, now())
    byId('fittingLabel').textContent = active === chosen ? 'Wearing now' : 'Fitting room'
    if (!mode) return
    const test = m ? m.source === 'test' : mode === 'test'
    const prompt = test ? 'Stripe sandbox · Use test details only' : 'Local preview · No charge'
    area.replaceChildren()
    function text(str: string) {
      const line = document.createElement('small')
      line.textContent = str
      area.appendChild(line)
    }
    function button(id: string, name: string, go: () => void, cls = 'soft full') {
      const b = document.createElement('button')
      b.id = id
      b.className = cls
      b.textContent = name
      b.disabled = busy
      tapLink(b, go)
      area.appendChild(b)
      return b
    }
    if (confirm) {
      text('Your scarves come off immediately. Eggs wait if the island is full.')
      button('keepStyle', 'Keep membership', () => {
        confirm = false
        show()
      })
      button(
        'confirmEnd',
        test ? 'End Stripe test' : 'End free preview',
        () => void send('end'),
        'loftEnd',
      )
    } else if (!m) {
      if (mode === 'off') text('Enjoy the fitting room. Membership is unavailable on this server.')
      else if (game.save.meeting || game.save.travelling)
        text('Finish your bridge visit to start a membership.')
      else {
        text(prompt)
        button(
          'joinClub',
          test ? 'Prepare test checkout' : 'Try free for ' + M.previewMs / day + ' days',
          () => void send('start'),
          'gold',
        )
        if (!test) text('No card. No automatic renewal.')
      }
    } else {
      if (active) {
        text(
          prompt +
            ' · Through ' +
            new Date(m.until).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
        )
        const b = button(
          'wearStyle',
          active === chosen ? 'Wearing ' + fabrics[chosen].name : 'Wear ' + fabrics[chosen].name,
          () => void send('style'),
          'gold',
        )
        if (active === chosen) b.disabled = true
      } else {
        text('Waiting for the server to verify your test membership.')
        if (test && checkout?.origin === 'https://checkout.stripe.com' && !busy) {
          const link = document.createElement('a')
          link.id = 'continueCheckout'
          link.className = 'gold'
          link.href = checkout.href
          link.rel = 'noreferrer noopener'
          link.textContent = 'Open Stripe test checkout'
          area.appendChild(link)
        }
      }
      if (test) button('checkPayment', 'Check test status', () => void send('refresh'))
      button(
        'endStyle',
        test ? 'Cancel Stripe test' : 'End preview',
        () => {
          confirm = true
          show()
        },
        'loftEnd',
      )
    }
  }
  async function send(kind: Kind) {
    if (busy || !d.isConnected) return
    busy = true
    byId('error').textContent = ''
    show()
    const oldSize = game.save.pets.length
    try {
      const result = await request('support', { kind, style: chosen, revision: game.save.revision })
      game.update(result.save)
      if (!d.isConnected) return
      mode = result.mode || 'off'
      checkout = mode === 'test' && result.redirect ? new URL(result.redirect) : undefined
      if (kind === 'end') toast('Membership ended. Everyone stays.')
      if (kind === 'style') toast(fabrics[chosen].name + ' equipped.')
      if (kind === 'start' && mode === 'preview') toast('Free preview started.')
      if (game.save.pets.length > oldSize) toast('A new friend hatched! Check your journal.')
      confirm = false
    } catch (e) {
      if (e instanceof Conflict) game.update(e.save)
      if (!d.isConnected) return
      errorLine(e)
      if (!mode) {
        area.innerHTML = '<button id="retryOffer" class="soft full">Try again</button>'
        tapLink(byId('retryOffer'), () => void send(kind))
      }
    } finally {
      busy = false
      show()
    }
  }
  for (const button of tiles)
    tapLink(button, () => {
      chosen = button.dataset.thread as Thread
      show()
    })
  await send(check ? 'refresh' : 'status')
}
