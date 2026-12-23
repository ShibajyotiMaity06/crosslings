import { almanac, pageButton } from './almanac'
import { capacity, design } from '../shared/membership'
import { rescues, drawRescues } from './rescue'
import { journalSecrets, bindSecrets } from './secrets'
import { disposition, growth } from '../shared/memory'
import { biomes, nativeTrait, rules as R, inheritance as I } from '../shared/config'
import { coats, forms, ears, markings, personalities, eyeColors, tails } from '../shared/genes'
import { stage, age, active } from '../shared/life'
import type { Island } from './isle'
import { icon } from './icons'
import { portrait } from './creature'
import { palette } from './fur'
import { now, resume } from './store'
import { art, modal, close, byId, toast, fail, tapLink } from './ui'
import './journal.css'
type Tab = 'Friends' | 'Family' | 'Discoveries'
export class Journal {
  private nextCheck = 0
  private timer = 0
  constructor(private game: Island) {
    this.attach()
  }
  get s() {
    return this.game.save
  }
  attach() {
    const shelf = byId('side')
    if (!byId('journal')) {
      shelf.insertAdjacentHTML(
        'afterbegin',
        `<button class="round tile" id="journal" aria-label="Field Journal">${icon('BookOpen', 23)}</button>`,
      )
      tapLink(byId('journal'), () => this.open())
    }
    byId('journal').classList.toggle('hasEgg', !!this.s.eggs?.length)
  }
  check() {
    const egg = this.s.eggs?.[0],
      time = now()
    if (
      !egg ||
      time < this.nextCheck ||
      egg.ready > time ||
      this.s.pets.length >= capacity(this.s, time)
    )
      return
    this.nextCheck = time + 30000
    void resume()
      .then((fresh) => {
        if (fresh && fresh.pets.length > this.s.pets.length) {
          this.game.update(fresh)
          toast('A new friend hatched! Open the Field Journal.')
          if (byId('journalTabs')) this.open()
        }
      })
      .catch(fail)
  }
  open(tab: Tab = 'Friends', selected = this.s.active) {
    window.clearInterval(this.timer)
    const tabs: Tab[] = ['Friends', 'Family', 'Discoveries']
    const d = modal(
      'Field Journal',
      `<div id="journalTabs">${tabs.map((t) => `<button class="${t === tab ? 'picked' : ''}" aria-pressed="${t === tab}">${t}</button>`).join('')}</div>
     <section class="pages" id="pages"></section>`,
      'journal',
    )
    d.querySelectorAll<HTMLButtonElement>('#journalTabs button').forEach((b, i) =>
      tapLink(b, () => this.open(tabs[i])),
    )
    const box = byId('pages')
    if (tab === 'Friends') this.friends(box, selected)
    if (tab === 'Family') this.tree(box, selected)
    if (tab === 'Discoveries') this.index(box)
    const timer = this.timer
    d.addEventListener('close', () => window.clearInterval(timer), { once: true })
  }
  friends(box: HTMLElement, selected: string) {
    const s = this.s
    const limit = capacity(s, now()),
      over = s.pets.length > limit
    box.innerHTML = `<h3>On your island <small>${over ? s.pets.length + ' at home' : s.pets.length + ' / ' + limit}</small></h3>
      ${over ? '<p>Everyone stays. Eggs wait until fewer than ' + R.capacity + ' companions live here.</p>' : ''}
      <div class="lineup">${s.pets.map((p, i) => `<button data-friend="${i}" class="specimen ${p.id === s.active ? 'selected' : ''}"><span></span><b>${p.name}</b><small>${stage(p, now())} · Day ${age(p, now())}</small></button>`).join('')}
      ${Array.from({ length: Math.max(0, limit - s.pets.length) }, () => `<div class="specimen empty">${icon('Egg', 28)}<small>Free slot</small></div>`).join('')}</div>
      <div id="pageDetails"></div>
      <h3>Nursery</h3>
      ${s.eggs?.length ? s.eggs.map((e, i) => `<div class="incubating">${art('egg' + (e.genome.genes.coat % 3))}<div><b>Generation ${e.generation}</b><small id="countdown${i}"></small></div></div>`).join('') : '<p>Bridge with a friend when both creatures are adults and have three hearts together. If you both agree, you’ll each get an egg.</p>'}`
    const all = box.querySelectorAll<HTMLButtonElement>('[data-friend]')
    const show = (i: number) => {
      const p = s.pets[i],
        g = p.genes,
        current = p.id === s.active
      all.forEach((b, j) => b.classList.toggle('selected', j === i))
      byId('pageDetails').innerHTML =
        `<div class="detailHeader"><strong>${p.name}</strong><small>${p.location !== s.id ? 'Visiting' : p.hidden ? 'Hiding' : p.sleeping ? 'Napping' : current ? 'Active companion' : 'On your island'}</small></div>
        <p>${personalities[disposition(p)]} · ${nativeTrait[p.native || s.biome]} · Generation ${p.generation || 1}</p>
        <div class="traits">${[coats[g.coat] + ' coat', ears[g.ears] + ' ears', markings[g.pattern], forms[g.body], eyeColors[g.eyes] + ' eyes', tails[g.tail] + ' tail'].map((t) => `<span>${t}</span>`).join('')}</div>
        ${p.surprise ? '<small>A surprise trait appeared at hatching!</small>' : ''}
        <div class="lineActions">${!current ? '<button class="soft" id="selectFriend">Make active</button>' : ''}
        ${s.pets.length > 1 ? '<button class="soft" id="retire">Retire to wild</button>' : ''}</div>`
      if (byId('selectFriend'))
        byId('selectFriend').onclick = async () => {
          close()
          await this.game.do({ type: 'select', id: p.id })
        }
      if (byId('retire'))
        byId('retire').onclick = () => {
          modal(
            'Retire ' + p.name + '?',
            `<p>${p.name} will live in the wild permanently. You can still see them in the family tree. ${s.pets.length > capacity(s, now()) ? 'Your island will still be full.' : 'This opens one place on your island.'}</p>
          <button class="soft full" id="cancelRetire">Keep ${p.name}</button><button id="confirmRetire" class="gold">Retire to wild</button>`,
          )
          byId('cancelRetire').onclick = () => this.open()
          byId('confirmRetire').onclick = async () => {
            close()
            if (await this.game.do({ type: 'retire', id: p.id })) this.open()
          }
        }
    }
    all.forEach((b, i) => {
      const p = s.pets[i]
      b.querySelector('span')!.appendChild(
        portrait(p.genes, 220, {
          time: -1,
          native: p.native,
          thread: design(s, now()),
          changes: growth(p.memory),
        }),
      )
      tapLink(b, () => show(i))
    })
    show(
      Math.max(
        0,
        s.pets.findIndex((p) => p.id === selected),
      ),
    )
    if (s.eggs?.length) {
      const tick = () =>
        s.eggs?.forEach((e, i) => {
          const left = Math.ceil((e.ready - now()) / 60000)
          const el = byId('countdown' + i)
          if (el)
            el.textContent =
              left <= 0
                ? s.pets.length >= capacity(s, now())
                  ? 'Waiting for a free slot'
                  : 'Hatching…'
                : Math.floor(left / 60) + 'h ' + (left % 60) + 'm to hatch'
        })
      tick()
      this.timer = window.setInterval(tick, 5000)
    }
  }
  tree(box: HTMLElement, selected: string) {
    const family = this.s.family || {},
      members = Object.values(family)
    const root = family[selected] || family[this.s.active]
    if (!root) {
      box.textContent = 'Your family begins at hatching.'
      return
    }
    const children = members.filter((m) => m.parents.includes(root.id))
    const card = (id: string) => {
      const k = family[id]
      if (!k) return ''
      return `<button data-kin="${id}" class="kin"><span></span><b>${k.name}</b><small>${k.nick} · ${k.island}</small><small>Gen ${k.generation}${k.wild ? ' · Wild' : ''}</small></button>`
    }
    box.innerHTML = `<h3>Family tree <small>${Math.max(...members.map((m) => m.generation))} generations</small></h3>
      <div class="branched">${root.parents.length ? `<div class="tier parents">${root.parents.map(card).join('')}</div><div class="join"></div>` : '<small>Founding generation</small>'}
      <div class="tier focus">${card(root.id)}</div>
      ${children.length ? `<div class="join child"></div><div class="tier children">${children.map((c) => card(c.id)).join('')}</div>` : ''}</div>
      <small>Tap a relative to follow their branch.</small>
      <h3>All relatives</h3><div class="traits">${members
        .sort((a, b) => a.generation - b.generation)
        .map((k) => `<button class="soft" data-kin="${k.id}">${k.name} · G${k.generation}</button>`)
        .join('')}</div>`
    box.querySelectorAll<HTMLButtonElement>('[data-kin]').forEach((b) => {
      const m = family[b.dataset.kin!]
      if (b.querySelector('span'))
        b.querySelector('span')!.appendChild(portrait(m.genes, 188, { time: -1, native: m.native }))
      tapLink(b, () => this.open('Family', m.id))
    })
  }
  index(box: HTMLElement) {
    const s = this.s
    const seen = [
      ...(s.observed || []),
      ...Object.values(s.family || {}).map((p) => ({
        native: p.native,
        form: p.genes.body,
        coat: p.genes.coat,
        pattern: p.genes.pattern,
      })),
    ]
    const traits = new Set(seen.map((x) => x.native))
    const rows = (title: string, items: readonly string[], key: 'coat' | 'pattern' | 'form') => {
      const got = new Set(seen.map((x) => x[key]))
      return `<h3>${title}<small>${got.size} / ${items.length}</small></h3><div class="traits">${items.map((v, i) => `<span class="${got.has(i) ? '' : 'unknown'}">${key === 'coat' && got.has(i) ? `<i style="background:${palette({ ...active(s)!.genes, coat: i })[0]}"></i>` : ''}${v}</span>`).join('')}</div>`
    }
    box.innerHTML = `${pageButton(s)}${journalSecrets(s)}${rescues(s)}<h3>Native traits <small>${traits.size} / 8</small></h3><div class="biomes">
      ${biomes.map((b) => `<div class="biome ${traits.has(b) ? '' : 'unknown'}">${art(b.toLowerCase(), b)}<b>${b}</b><small>${traits.has(b) ? nativeTrait[b] : 'Undiscovered'}</small></div>`).join('')}</div>
      <p>Meet friends to spot new traits. Only family eggs bring a different island’s native trait into your line.</p>
      ${rows('Forms', forms, 'form')}${rows('Coats', coats, 'coat')}${rows('Markings', markings, 'pattern')}
      <h3>Souvenirs</h3><p>${s.souvenirs?.length ? s.souvenirs.join(' · ') : 'Reunite a stranded friend over a bridge to bring one home.'}</p>`
    tapLink(byId('yearbook'), () => almanac(this.game))
    drawRescues(s, box)
    bindSecrets(box, () => this.open('Discoveries'))
  }
}
