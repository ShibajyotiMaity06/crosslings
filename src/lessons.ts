import { training as T } from '../shared/config'
import { circle, whistleLevel, type Skill } from '../shared/tricks'
import { modal, close, byId, art, tapLink, toast } from './ui'
import { icon } from './icons'
import { chirp, note } from './audio'
import type { Island } from './isle'
import { portrait } from './creature'
import { growth } from '../shared/memory'
import { clamp } from './paint'
import { now } from './store'
import { design } from '../shared/membership'
import './lessons.css'

// No recordings. Release a late permission grant too, even if the dialog
// has already closed or the player used the tap fallback while waiting.
function listen(dialog: HTMLDialogElement, message: (msg: string) => void, found: () => void) {
  let stream: MediaStream | undefined,
    context: AudioContext | undefined,
    raf = 0,
    done = false,
    tone = -1
  const b = byId<HTMLButtonElement>('whistle')
  const stop = () => {
    cancelAnimationFrame(raf)
    stream?.getTracks().forEach((track) => track.stop())
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    document.removeEventListener('visibilitychange', hide)
    dialog.removeEventListener('close', stop)
    done = true
    b.disabled = false
  }
  function hide() {
    if (document.hidden) {
      stop()
      message('Tap Call whenever you are ready.')
    }
  }
  async function start() {
    b.disabled = true
    message('Allow the microphone or tap Call.')
    document.addEventListener('visibilitychange', hide)
    dialog.addEventListener('close', stop, { once: true })
    try {
      context = new AudioContext()
      void context.resume().catch(() => {})
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false },
        video: false,
      })
      if (done || document.hidden || !dialog.open) return stop()
      const analyser = context.createAnalyser()
      analyser.fftSize = T.fft
      analyser.smoothingTimeConstant = 0.37
      context.createMediaStreamSource(stream).connect(analyser)
      const bins = new Uint8Array(analyser.frequencyBinCount)
      const rate = context.sampleRate
      message('Whistle a steady note now…')
      const stopAt = performance.now() + T.listenMs
      const poll = (stamp: number) => {
        if (done || document.hidden || !dialog.open) return stop()
        analyser.getByteFrequencyData(bins)
        if (whistleLevel(bins, rate)) {
          if (tone < 0) tone = stamp
          if (stamp - tone >= T.holdMs) {
            stop()
            found()
            return
          }
        } else tone = -1
        if (stamp >= stopAt) {
          stop()
          message('No clear whistle. Try again or tap Call.')
          return
        }
        raf = requestAnimationFrame(poll)
      }
      raf = requestAnimationFrame(poll)
    } catch {
      if (!done) message('Mic unavailable. Tap Call for the same lesson.')
      stop()
    }
  }
  void start()
  return stop
}

function trace(el: SVGSVGElement, accept: (points: number[]) => void) {
  let path: number[] = [],
    pointer = -1
  const ink = el.querySelector('polyline')!
  function sample(e: PointerEvent) {
    const rect = el.getBoundingClientRect()
    const x = Math.round(clamp((e.clientX - rect.x) / rect.width) * T.grid)
    const y = Math.round(clamp((e.clientY - rect.y) / rect.height) * T.grid)
    if (path.length && Math.hypot(x - path.at(-2)!, y - path.at(-1)!) < 3.4) return
    if (path.length > T.points * 12) return
    path.push(x, y)
    ink.setAttribute('points', path.join(' '))
  }
  el.onpointerdown = (e) => {
    if (pointer !== -1) return
    e.preventDefault()
    pointer = e.pointerId
    path = []
    el.setPointerCapture(pointer)
    sample(e)
  }
  el.onpointermove = (e) => {
    if (e.pointerId === pointer) sample(e)
  }
  el.onpointercancel = () => {
    pointer = -1
    path = []
    ink.removeAttribute('points')
  }
  el.onpointerup = (e) => {
    if (e.pointerId !== pointer) return
    pointer = -1
    sample(e)
    const length = path.length / 2
    const out =
      length <= T.points
        ? path
        : Array.from({ length: T.points }, (_, i) => {
            const n = 2 * Math.round(((length - 1) * i) / (T.points - 1))
            return [path[n], path[n + 1]]
          }).flat()
    accept(out)
  }
}

export function lessons(game: Island, skill: Skill = 'spin', response = '') {
  const p = game.petData
  const progress = p.tricks?.[skill] || 0
  const spin = skill === 'spin',
    learned = progress >= T.repeats
  const label = learned ? (spin ? 'Show spin' : 'Call') : spin ? 'Reward with a berry' : 'Call'
  const detail = spin
    ? learned
      ? 'Draw a circle or tap Show spin to watch the trick.'
      : 'Draw one circle around your friend, then give a berry.'
    : 'Whistle a steady note or tap Call. Sound stays on this phone.'
  const dialog = modal(
    'Teach tricks',
    `
  <div class="lessonTabs"><button data-skill="spin" aria-pressed="${spin}">${icon('RefreshCw', 16)} Spin</button><button data-skill="come" aria-pressed="${!spin}">${icon('Wind', 17)} Come</button></div>
  <div class="practice">
   <div id="trickFriend"></div>
   ${
     spin
       ? `<svg id="path" role="img" aria-label="Draw a circle" viewBox="0 0 ${T.grid} ${T.grid}">
    <circle cx="50%" cy="50%" r="40%" fill="none" stroke="#fee2a3" stroke-width="2" stroke-dasharray="6 6"/>
    <polyline stroke-linejoin="round" stroke-linecap="round" stroke="#82f7e4" fill="none" stroke-width="5"/>
   </svg>`
       : ''
   }
  </div>
  <div class="trickProgress">${Array.from({ length: T.repeats }, (_, i) => `<i class="${i < progress ? 'trained' : ''}">${icon('Star', 18)}</i>`).join('')}<b>${learned ? 'Learned' : progress + ' / ' + T.repeats}</b></div>
  <p id="lessonHint" role="status">${response || detail}</p>
  ${spin ? '' : '<button id="whistle" class="soft full">' + icon('Mic', 18) + ' Use microphone</button>'}
  <button id="teach" class="gold">${spin && !learned ? art('berries') : ''}${label}</button>
  ${spin && !learned ? '<small>Basket · ' + game.save.stock.berries + ' berries</small>' : ''}
  `,
    'teaching',
  )
  byId('trickFriend').appendChild(
    portrait(p.genes, 300, {
      native: p.native,
      thread: design(game.save, now()),
      changes: growth(p.memory),
      time: -1,
    }),
  )
  const button = byId<HTMLButtonElement>('teach')
  let busy = false,
    stopping: (() => void) | undefined,
    points: number[] = []
  const message = (s: string) => {
    if (dialog.open) byId('lessonHint').textContent = s
  }
  const update = () => {
    const ready = now() >= (p.tricks?.last ?? -T.pauseMs) + T.pauseMs
    button.disabled =
      busy || (!learned && (!ready || (spin && (!circle(points) || game.save.stock.berries < T.price))))
  }
  const timer = window.setInterval(update, 170)
  dialog.addEventListener(
    'close',
    () => {
      window.clearInterval(timer)
      stopping?.()
    },
    { once: true },
  )
  const practice = async () => {
    if (busy || !dialog.open) return
    stopping?.()
    if (
      game.petData.id !== p.id ||
      p.location !== game.save.id ||
      p.hidden ||
      p.sleeping ||
      game.save.travelling ||
      game.field.ball
    ) {
      message('Come home, finish play and wake up before practice.')
      return
    }
    if (learned) {
      close()
      if (spin) game.field.spin()
      else {
        note(945, 1350, 0, 0.37)
        game.field.come()
      }
      return
    }
    update()
    if (button.disabled) {
      message('Give your friend a moment, then try again.')
      return
    }
    busy = true
    update()
    const ok = await game.do(
      spin ? { type: 'teach', skill: 'spin', path: points } : { type: 'teach', skill: 'come' },
    )
    if (!dialog.open) return
    busy = false
    if (!ok) {
      message(byId('toast')?.textContent || 'Wait a moment and try again.')
      update()
      return
    }
    chirp(p.genes)
    const earned = game.petData.tricks?.[skill] === T.repeats
    if (earned) {
      close()
      toast(p.name + ' learned to ' + skill + '!')
      if (spin) game.field.spin()
      else game.field.come()
    } else
      lessons(
        game,
        skill,
        spin && game.save.stock.berries === 0
          ? 'Gather a berry from the bush before the next lesson.'
          : detail,
      )
  }
  if (spin)
    trace(dialog.querySelector('svg#path')!, (path) => {
      if (busy) return
      points = path
      const valid = circle(points)
      message(
        valid
          ? learned
            ? 'Perfect!'
            : game.save.stock.berries >= T.price
              ? 'Good circle! Reward ' + p.name + '.'
              : 'Gather berries for the reward.'
          : 'Try to join the ends of the circle.',
      )
      update()
      if (valid && learned) void practice()
    })
  else
    byId('whistle').onclick = () => {
      stopping = listen(dialog, message, () => void practice())
    }
  for (const tab of dialog.querySelectorAll<HTMLButtonElement>('[data-skill]')) {
    tapLink(tab, () => {
      if (!busy) lessons(game, tab.dataset.skill as Skill)
    })
  }
  tapLink(button, () => void practice())
  update()
}
