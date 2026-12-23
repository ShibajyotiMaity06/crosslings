import { biomes, range as R, type Biome } from '../../shared/config'
import { byId, modal, toast } from '../ui'
import { icon } from '../icons'
import { prints, type Print } from '../album-store'
import { tripPrint } from './print'
import { environmentSound } from '../audio'
import type { World } from './world'
import { ground, places } from './land'
import './sightseeing.css'

const preview: Record<Biome, [string, string]> = {
  Sky: ['flowers', 'Hanging gardens'],
  Mushroom: ['glow', 'Luminous lagoon'],
  Ocean: ['sail', 'Anchorage'],
  Volcano: ['fire', 'Cinder ridge'],
  Jungle: ['forest', 'Whitewater'],
  Snow: ['ice', 'Glacier pass'],
  Desert: ['desert', 'Sandstone arch'],
  Swamp: ['fog', 'Mangrove shallows'],
}
const order = Object.keys(preview) as Biome[]
export function trailParameter(search: string) {
  const key = new URLSearchParams(search).get('trail')
  return biomes.find((x) => x.toLowerCase() === key)
}
export function journeyBook(b: Biome) {
  return 'landscape-' + b
}
export function landscapes(current?: Biome) {
  const d = modal(
    'Choose a landscape',
    `
  <p>Walk with the trail fox without changing your island. Keep a photo in each landscape to complete a travel print on this device.</p>
  <button hidden id="travelPrint"><span>${icon('Camera', 17)} My travel print</span><b></b>${icon('ArrowRight', 17)}</button>
  <div class="destinations">
    ${order
      .map(
        (
          b,
        ) => `<a class="country" data-region="${b}" href="/?trail=${b.toLowerCase()}" ${b === current ? 'aria-current="page"' : ''}>
    <img src="/visit/${preview[b][0]}.webp" alt="" draggable="false">
    <span><b>${b}</b><small>${preview[b][1]}</small></span>
    <i aria-hidden="true">${icon(b === current ? 'Check' : 'ArrowRight', 16)}</i>
    </a>`,
      )
      .join('')}
  </div>
  <div class="returnLinks"><a href="/">${icon('Footprints', 16)} Back to the range</a><a href="/?view=camp">${icon('House', 16)} Island camp</a></div>`,
    'countries',
  )
  const collection = new Map<Biome, Print>()
  const print = byId<HTMLButtonElement>('travelPrint')
  const urls: string[] = []
  d.addEventListener('close', () => urls.forEach((url) => URL.revokeObjectURL(url)), { once: true })
  print.onclick = async () => {
    print.disabled = true
    await tripPrint(order, new Map(collection))
    print.disabled = false
  }
  const pending = order.map(async (b) => {
    const button = d.querySelector<HTMLAnchorElement>('[data-region="' + b + '"]')!
    if (b === current)
      button.onclick = (e) => {
        e.preventDefault()
        d.close()
      }
    try {
      const items = await prints(journeyBook(b))
      if (!d.open || !items.length) return
      const latest = items.reduce((a, q) => (q.when > a.when ? q : a))
      collection.set(b, latest)
      const url = URL.createObjectURL(new Blob([latest.image], { type: 'image/jpeg' }))
      urls.push(url)
      button.querySelector('img')!.src = url
      const count = document.createElement('em')
      count.innerHTML = icon('Camera', 13) + ' ' + items.length + ' / ' + (places.length + 1)
      button.append(count)
    } catch {
      /* The landscape chooser works without browser storage. */
    }
  })
  void Promise.all(pending).then(() => {
    if (!d.open || !collection.size) return
    print.querySelector('b')!.textContent =
      collection.size + ' / ' + order.length + (collection.size === order.length ? ' ✓' : '')
    print.hidden = false
  })
}

export function arrive(w: World, b: Biome) {
  const v = R.overlooks[b]
  w.player.set(v.x, Math.max(-0.51, ground(v.x, v.z)), v.z)
  w.state.yaw = v.yaw
  w.pet.fox.rotation.y = v.heading
  w.state.pitch = v.pitch
  return v
}

export function conditions(w: World, b: Biome) {
  let dark: number = R.overlooks[b].light
  let climate = b === 'Swamp' ? 'Showers' : b === 'Snow' ? 'Snowfall' : b === 'Sky' ? 'Breezy' : 'Clear'
  function update() {
    w.sky.light(dark, climate === 'Showers' ? 0.67 : climate === 'Snowfall' ? 0.25 : 0)
    w.woods.light(dark)
    w.airborne.set(climate)
    environmentSound(b, climate, dark > 0.7)
  }
  update()
  const times = [
    ['Day', 0],
    ['Dusk', 0.46],
    ['Night', 1],
  ] as const
  function picker() {
    const d = modal(
      b + ' light',
      `
    <small>Time of day</small>
    <div class="lightingRow">${times.map(([title, v]) => `<button data-dark="${v}" aria-pressed="${Math.abs(v - dark) < 0.23}">${icon(v === 0 ? 'Sun' : v === 1 ? 'Moon' : 'CloudSun', 20)} ${title}</button>`).join('')}</div>
    <small>Weather</small><div class="lightingRow weatherRow">
     ${['Clear', 'Breezy', 'Showers', 'Snowfall'].map((x, i) => `<button data-weather="${x}" aria-pressed="${climate === x}">${icon((['Sun', 'Wind', 'CloudRain', 'Snowflake'] as const)[i], 20)} ${x}</button>`).join('')}
     </div>
    <p>This changes the view on this trip only.</p>
    <button id="applyLight">Return to the trail</button>`,
      'skyControls',
    )
    const choose = (attribute: string, apply: (s: string) => void) => {
      const options = d.querySelectorAll<HTMLButtonElement>('[' + attribute + ']')
      options.forEach(
        (o) =>
          (o.onclick = () => {
            for (const x of options) x.setAttribute('aria-pressed', String(o === x))
            apply(o.getAttribute(attribute)!)
            update()
          }),
      )
    }
    choose('data-dark', (x) => {
      dark = Number(x)
    })
    choose('data-weather', (x) => {
      climate = x
    })
    byId('applyLight').onclick = () => d.close()
  }
  const btt = byId('climateControl')
  btt.onclick = picker
  byId('chooseTrail').onclick = () => landscapes(b)
  btt.title = b + ' · Light and weather'
  toast(preview[b][1] + ' · ' + b, 2700)
  return { picker, name: preview[b][1] }
}
