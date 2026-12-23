import { eggOptions } from './safety'
import { saveHint } from './guide'
import { rules as R } from '../shared/config'
import { type Save, active } from '../shared/life'
import { personalities } from '../shared/genes'
import { portrait } from './creature'
import { icon } from './icons'
import { ui, scene, byId, art, tapLink, fail, clickSound } from './ui'
import { chirp, note, unlock } from './audio'
import { send, now, Conflict } from './store'

export function welcomeEgg(s: Save, enter: (next: Save) => void) {
  scene.title = false
  void scene.setBiome(s.biome)
  if (s.choice !== undefined) return warm(s, enter)
  const names = ['Sunheart', 'Tidepool', 'Stardust']
  ui.innerHTML = `<section class="eggStage">
    <div class="storyHeading"><span>Your first companion</span><h1>Choose an egg</h1></div>
    <div class="clutch">${names.map((n, i) => `<button data-choice="${i}">${art('egg' + i)}<b>${n}</b></button>`).join('')}</div>
    <div class="eggNote">Tap an egg to make it yours</div></section>
    <button id="eggOptions" class="eggSafety">Account</button>`
  tapLink(byId('eggOptions'), () => eggOptions(s))
  const buttons = ui.querySelectorAll<HTMLButtonElement>('[data-choice]')
  buttons.forEach(
    (button, i) =>
      (button.onclick = async () => {
        clickSound()
        buttons.forEach((b) => (b.disabled = true))
        try {
          warm(await send(s, { type: 'choose', egg: i }), enter)
        } catch (e) {
          if (e instanceof Conflict) {
            if (e.save.pets.length) enter(e.save)
            else welcomeEgg(e.save, enter)
            return
          }
          fail(e)
          buttons.forEach((b) => (b.disabled = false))
        }
      }),
  )
}
function warm(s: Save, enter: (next: Save) => void) {
  const key = 'warm-' + s.id
  let previous = 0
  try {
    previous = Number(localStorage.getItem(key)) || 0
  } catch {}
  function storeProgress() {
    try {
      localStorage.setItem(key, String(elapsed))
    } catch {
      /* Still hatch in memory. */
    }
  }
  let held = false,
    elapsed = Math.min(R.warm, Math.max(0, previous)),
    last = 0
  let hatching = false,
    saveSecond = -1
  ui.innerHTML = `<section class="eggStage">
    <div class="storyHeading"><span>A little warmth</span><h1>Hold your egg</h1></div>
    <button id="shell" aria-label="Hold to warm the egg">${art('egg' + s.choice)}
      <svg viewBox="0 0 100 100" class="crack"><path d="M 30,80 43,70 40,62 50,55 42,43 57,34 54,24 65,16" /></svg>
      ${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</button>
    <div class="warmPanel"><div class="progress"><div id="warmbar"></div></div>
      <strong id="timer" aria-live="polite"></strong><small id="warmhint">Keep your finger on the shell</small></div></section>`
  ui.insertAdjacentHTML('beforeend', '<button id="eggOptions" class="eggSafety">Account</button>')
  tapLink(byId('eggOptions'), () => eggOptions(s))
  const egg = byId('shell'),
    bar = byId('warmbar'),
    timer = byId('timer')
  const render = () => {
    const progress = elapsed / R.warm
    const sec = Math.max(0, Math.ceil((R.warm - elapsed) / 1000))
    bar.style.width = progress * 100 + '%'
    egg.style.setProperty('--heat', String(progress))
    timer.textContent = sec ? sec + 's to hatch' : 'Hatching…'
    egg.querySelector<SVGPathElement>('path')!.style.strokeDashoffset = String(
      130 - Math.max(0, progress - 0.55) * 268,
    )
    if (saveSecond !== sec) {
      if (sec % 4 === 0 && held) note(545 + progress * 625, 700 + progress * 625, 0, 0.32, 0.11)
      saveSecond = sec
      storeProgress()
    }
  }
  const start = () => {
    if (held || hatching) return
    unlock()
    held = true
    last = performance.now()
    egg.classList.add('warming')
    byId('warmhint').textContent = 'A little heartbeat…'
    requestAnimationFrame(tick)
  }
  const stop = () => {
    held = false
    egg.classList.remove('warming')
    if (byId('warmhint')) byId('warmhint').textContent = 'Hold again to keep warming'
    storeProgress()
  }
  const pauseWhenHidden = () => {
    if (document.hidden && held) stop()
  }
  document.addEventListener('visibilitychange', pauseWhenHidden)
  async function hatch() {
    hatching = true
    held = false
    egg.classList.add('breaking')
    byId('warmhint').textContent = 'Something is moving inside!'
    try {
      const wait = Math.max(790, (s.warming || 0) + R.warm - now() + 100)
      await new Promise((r) => setTimeout(r, wait))
      const next = await send(s, { type: 'hatch' }).catch((e) => {
        // A response may have been lost after the first request already hatched.
        if (e instanceof Conflict && e.save.pets.length) return e.save
        throw e
      })
      document.removeEventListener('visibilitychange', pauseWhenHidden)
      try {
        localStorage.removeItem(key)
      } catch {}
      const pet = active(next)!
      chirp(pet.genes)
      ;[523, 659, 784, 1047, 1319].forEach((hz, i) => note(hz, hz, i * 0.109, 0.66, 0.138))
      ui.innerHTML = `<section class="eggStage reveal"><div class="storyHeading"><span>${personalities[pet.genes.personality]} · Baby</span><h1>Meet ${pet.name}!</h1></div>
        <div class="burst"></div><button class="gold" id="enter">Explore island ${icon('ArrowRight')}</button></section>`
      const little = scene.companion(pet.genes, 530)
      const began = scene.t
      scene.advance = () => {
        const k = Math.min(1, (scene.t - began) * 2)
        little.place(
          0,
          128,
          (scene.width / scene.height < 0.85 ? 2.49 : 1.66) *
            (0.01 + 0.99 * Math.sin(k * Math.PI * 0.5)),
          {
            time: scene.t,
            native: pet.native,
            ...scene.look(0, 130),
            mood: scene.t - began < 1.45 ? 'happy' : 'idle',
          },
        )
      }
      tapLink(byId('enter'), () => {
        scene.advance = undefined
        little.destroy()
        saveHint('island-' + next.id, 'on')
        enter(next)
      })
    } catch (e) {
      hatching = false
      egg.classList.remove('breaking')
      stop()
      fail(e)
    }
  }
  function tick(t: number) {
    if (!held || hatching) return
    elapsed = Math.min(R.warm, elapsed + Math.max(0, Math.min(250, t - last)))
    last = t
    render()
    if (elapsed >= R.warm) {
      void hatch()
      return
    }
    requestAnimationFrame(tick)
  }
  egg.onpointerdown = (e) => {
    egg.setPointerCapture(e.pointerId)
    start()
  }
  egg.onlostpointercapture =
    egg.onpointerup =
    egg.onpointercancel =
      () => {
        if (!hatching) stop()
      }
  egg.oncontextmenu = (e) => e.preventDefault()
  egg.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      start()
    }
  }
  egg.onkeyup = () => {
    if (!hatching) stop()
  }
  egg.onblur = () => {
    if (held) stop()
  }
  render()
}
