import type { Island } from './isle'
import { root, byId, scene, close } from './ui'
import { note } from './audio'
import { type Resource, rules } from '../shared/config'
import { canBuild, type Action } from '../shared/life'
import { icon, type Icon } from './icons'
import './guide.css'

export function readHint(key: string) {
  try {
    return localStorage.getItem('crosslings-help:' + key) ?? ''
  } catch {
    return ''
  }
}
export function saveHint(key: string, value: string) {
  try {
    localStorage.setItem('crosslings-help:' + key, value)
  } catch {
    /* Hints may repeat in private browsing. */
  }
}

function prompt(skip: () => void, style: string) {
  const el = document.createElement('aside')
  el.id = 'firstSteps'
  el.className = style
  el.innerHTML =
    '<span></span><b role="status"></b><button aria-label="Skip tips">' + icon('X', 17) + '</button>'
  el.querySelector('button')!.onclick = skip
  root.appendChild(el)
  return (text: string, i: Icon, visible = true) => {
    if (!text) {
      el.remove()
      return
    }
    el.hidden = !visible
    const title = el.querySelector('b')!
    if (title.textContent !== text) {
      el.querySelector('span')!.innerHTML = icon(i, 19)
      title.textContent = text
    }
  }
}
type Tip = 'feed' | 'play' | 'wood' | 'build' | 'games'
const order: Tip[] = ['feed', 'play', 'wood', 'build', 'games']
export class FirstSteps {
  private done = new Set<Tip>()
  private current?: Tip
  private draw?: ReturnType<typeof prompt>
  private marker = document.createElement('i')
  private marked?: HTMLElement
  private key: string
  constructor(private game: Island) {
    this.key = 'island-' + game.save.id
    const saved = readHint(this.key)
    if (!saved || saved === 'off') return
    this.done = new Set(order.filter((k) => saved.split('/').includes(k)))
    this.begin()
  }
  start() {
    close()
    this.done.clear()
    this.begin()
  }
  private begin() {
    this.end()
    const s = this.game.save
    if (s.built.includes('nest')) {
      this.done.add('wood')
      this.done.add('build')
    }
    if (canBuild(s, 'nest')) this.done.add('wood')
    if (s.last.feed) this.done.add('feed')
    if (s.last.play) this.done.add('play')
    this.draw = prompt(() => this.end(), 'campGuide')
    this.marker.className = 'tipMarker'
    root.appendChild(this.marker)
    this.next()
  }
  private end() {
    this.draw?.('', 'Check')
    this.draw = undefined
    this.marked?.classList.remove('guided')
    this.marker.remove()
    saveHint(this.key, 'off')
  }
  private next() {
    this.current = order.find((k) => !this.done.has(k))
    if (!this.current) {
      this.end()
      return
    }
    saveHint(this.key, 'on/' + [...this.done].join('/'))
    this.frame()
  }
  private complete(tip: Tip) {
    if (!this.draw || this.done.has(tip)) return
    this.done.add(tip)
    if (tip === this.current) note(831, 988, 0.12, 0.23, 0.068)
    this.next()
  }
  action(a: Action) {
    if (!this.draw) return
    if (a.type === 'feed' || a.type === 'giveFruit') this.complete('feed')
    if (a.type === 'play') this.complete('play')
    if (a.type === 'gather' && canBuild(this.game.save, 'nest')) this.complete('wood')
    if (a.type === 'build' && a.kind === 'nest') {
      this.complete('wood')
      this.complete('build')
    }
  }
  games() {
    this.complete('games')
  }
  frame() {
    if (!this.draw || !this.current) return
    const game = this.game,
      s = game.save,
      pet = game.petData
    const visible = !byId('dialog') && !byId('toast') && !game.visits.room && pet.location === s.id
    let id: string = this.current,
      label = '',
      glyph: Icon = 'Leaf',
      spot: Resource | undefined
    if (pet.sleeping) {
      id = 'sleep'
      label = 'Wake ' + pet.name
      glyph = 'Sun'
    } else
      switch (this.current) {
        case 'feed':
          if (s.stock.berries === 0) {
            label = 'Pick berries'
            spot = 'berries'
            glyph = 'Sprout'
          } else {
            label = 'Feed ' + pet.name
            glyph = 'Utensils'
          }
          break
        case 'play':
          label = game.field.playing ? 'Tap the grass' : 'Play catch'
          if (game.field.playing) id = ''
          glyph = 'Gamepad2'
          break
        case 'wood':
          label = 'Tap the logs'
          glyph = 'Hand'
          spot = 'wood'
          break
        case 'build':
          label = 'Build a nest'
          glyph = 'Hammer'
          break
        case 'games':
          label = 'Find the games'
          glyph = 'Sparkles'
          id = 'activities'
          break
      }
    const node = visible && !spot && id ? byId(id) : undefined
    if (node !== this.marked) {
      this.marked?.classList.remove('guided')
      this.marked = node
      node?.classList.add('guided')
    }
    this.marker.hidden = !spot || !visible
    if (visible && spot) {
      const [x, y] = rules.spots[spot]
      this.marker.style.left = scene.cx + x * scene.scale + 'px'
      this.marker.style.top = scene.cy + (y - 17) * scene.scale + 'px'
    }
    this.draw(label, glyph, visible)
  }
}

export function trailHints() {
  const key = 'path'
  let index = 0,
    finished = readHint(key) === 'off'
  let draw: ReturnType<typeof prompt> | undefined
  const touch = matchMedia('(pointer: coarse)').matches
  const steps = [
    [touch ? 'Drag the left stick' : 'Move with WASD', 'Footprints'],
    ['Drag to look around', 'Hand'],
    [touch ? 'Tap to jump' : 'Space to jump', 'ArrowUpFromLine'],
    [touch ? 'Tap the map' : 'Open map with M', 'Map'],
  ] as const
  function advance() {
    if (finished) return
    if (!draw) draw = prompt(stop, 'trailGuide')
    const [label, i] = steps[index]
    draw(label, i)
  }
  function stop() {
    finished = true
    saveHint(key, 'off')
    draw?.('', 'Check')
  }
  advance()
  return {
    act(i: number) {
      if (!finished && (i === index || i === steps.length - 1)) {
        index = i + 1
        if (index === steps.length) stop()
        else advance()
      }
    },
    stop,
    again() {
      finished = false
      index = 0
      saveHint(key, 'on')
      advance()
    },
  }
}
