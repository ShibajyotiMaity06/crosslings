import { range as R } from '../../shared/config'
import { icon } from '../icons'
import { root, byId, close, toast } from '../ui'
import { unlock, note } from '../audio'
import type { World } from './world'
import './lens.css'

const limits = R.photo
const settings = {
  zoom: {
    label: 'Distance',
    min: limits.minDistance,
    max: limits.maxDistance,
    unit: 'm',
    step: limits.normalStep,
  },
  lens: { label: 'Lens', min: limits.wide, max: limits.tele, unit: '×', step: limits.normalStep },
  rise: {
    label: 'Height',
    min: limits.minRise,
    max: limits.maxRise,
    unit: 'm',
    step: limits.normalStep,
  },
  shift: {
    label: 'Frame',
    min: -limits.maxShift,
    max: limits.maxShift,
    unit: '%',
    step: limits.frameStep,
  },
}
type Setting = keyof typeof settings

// A viewfinder overlays the actual renderer. Dragging the world still turns
// the live camera. None of these changes become part of the server save.
export function photoMode(w: World, shot: () => void, reset: () => void) {
  const { state, pet } = w
  let el: HTMLElement | undefined
  let original = { pitch: state.pitch, yaw: state.yaw, zoom: state.zoom }
  const mainKey = 'zoom'
  let key: Setting = mainKey
  const label = (k: Setting) => settings[k].label
  function restore() {
    Object.assign(state, original, { lens: 1, shift: 0, rise: 0 })
    pet.fox.visible = true
  }
  function exit() {
    if (!el) return
    restore()
    reset()
    el.remove()
    el = undefined
    root.classList.remove('takingPhoto')
    byId('lensStart')?.focus({ preventScroll: true })
  }
  function choose(k: Setting) {
    key = k
    el?.querySelectorAll<HTMLButtonElement>('[data-lens]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lens === k))
    })
    const spec = settings[k],
      input = byId<HTMLInputElement>('lensSetting')
    input.min = String(spec.min)
    input.max = String(spec.max)
    input.step = String(spec.step)
    input.value = String(state[k])
    input.setAttribute('aria-label', spec.label)
    const update = () => {
      const value = state[k]
      const str =
        k === 'shift' ? Math.round(value * 100) + '%' : value.toFixed(2).replace(/0$/, '') + spec.unit
      byId('lensValue').textContent = str
      input.setAttribute('aria-valuetext', str)
    }
    update()
    input.oninput = () => {
      state[k] = input.valueAsNumber
      update()
    }
  }
  function change(delta: number) {
    if (!el) return
    const input = byId<HTMLInputElement>('lensSetting')
    state[key] = Math.min(
      Number(input.max),
      Math.max(Number(input.min), state[key] + settings[key].step * delta),
    )
    choose(key)
  }
  function enter() {
    if (el) return
    close()
    if (state.air > 0) {
      toast('Land first to use photo mode.')
      return
    }
    unlock()
    reset()
    original = { pitch: state.pitch, yaw: state.yaw, zoom: state.zoom }
    root.classList.add('takingPhoto')
    el = document.createElement('section')
    el.id = 'tripod'
    el.setAttribute('aria-label', 'Photo mode')
    el.innerHTML = `<div class="guideLines" hidden></div>
      <div id="lensTop">
        <button id="exitPhoto" aria-label="Leave photo mode">${icon('X', 19)}</button>
        <span>Drag to look around</span>
        <button id="ruleGrid" aria-label="Composition grid" aria-pressed="false"><svg width="19" height="19" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M8 2v20M16 2v20M2 8h20M2 16h20"/></svg></button>
        <button id="showFox" aria-pressed="true" aria-label="Show companion">${icon('Footprints', 19)}</button>
      </div>
      <div id="lensBottom">
       <div class="chooseLens" role="group" aria-label="Camera settings">
          ${(Object.keys(settings) as Setting[]).map((k) => `<button data-lens="${k}">${label(k)}</button>`).join('')}
       </div>
       <div id="lensSlider"><button id="lessLens" aria-label="Decrease value">−</button>
         <input type="range" id="lensSetting">
         <button id="moreLens" aria-label="Increase value">+</button>
         <output for="lensSetting" id="lensValue"></output>
       </div>
       <div id="captureBar">
         <button id="resetLens" aria-label="Reset camera">${icon('RefreshCw', 17)} Reset</button>
         <button id="captureLens" aria-label="Take photo">${icon('Camera', 24)}</button>
         <button id="clearLens" aria-label="Hide controls">${icon('Minimize', 17)} Hide</button>
       </div>
      </div>
      <button id="showLens" aria-label="Show camera controls">${icon('Settings', 18)}</button>`
    root.append(el)
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-lens]'))
      b.onclick = () => choose(b.dataset.lens as Setting)
    byId('lessLens').onclick = () => change(-1)
    byId('moreLens').onclick = () => change(1)
    byId('showFox').onclick = () => {
      pet.fox.visible = !pet.fox.visible
      byId('showFox').setAttribute('aria-pressed', String(pet.fox.visible))
    }
    byId('ruleGrid').onclick = () => {
      const grid = el!.querySelector<HTMLElement>('.guideLines')!
      grid.hidden = !grid.hidden
      byId('ruleGrid').setAttribute('aria-pressed', String(!grid.hidden))
    }
    byId('resetLens').onclick = () => {
      restore()
      byId('showFox').setAttribute('aria-pressed', 'true')
      choose(mainKey)
    }
    byId('exitPhoto').onclick = exit
    byId('captureLens').onclick = () => {
      note(600, 375, 0, 0.082)
      shot()
    }
    byId('clearLens').onclick = () => el?.classList.add('minimal')
    byId('showLens').onclick = () => el?.classList.remove('minimal')
    choose(mainKey)
    // Transfer focus away from the hidden HUD so Space works on entry.
    el.tabIndex = -1
    el.focus({ preventScroll: true })
  }
  function handleKey(e: KeyboardEvent) {
    if (!el) return false
    if (e.code === 'Escape' || e.code === 'KeyC') {
      if (!e.repeat) exit()
      return true
    }
    if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return true
    if ((e.code === 'Enter' || e.code === 'Space') && e.target instanceof HTMLButtonElement) return true
    if ((e.code === 'KeyP' || e.code === 'Space') && !e.repeat) {
      e.preventDefault()
      shot()
    }
    const step = limits.keyPan
    if (e.code === 'ArrowLeft') state.yaw -= step
    if (e.code === 'ArrowRight') state.yaw += step
    if (e.code === 'ArrowDown') state.pitch = Math.max(limits.minTilt, state.pitch - step)
    if (e.code === 'ArrowUp') state.pitch = Math.min(limits.maxTilt, state.pitch + step)
    return true
  }
  return {
    enter,
    handleKey,
    active: () => !!el,
    zoomChanged: () => {
      if (el && key === 'zoom') choose(key)
    },
  }
}
