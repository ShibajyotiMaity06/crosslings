import type { Island } from './isle'
import { modal, byId, tapLink, escapeText, errorLine, copy, close, toast, art } from './ui'
import { icon } from './icons'
import { request, now, Conflict } from './store'
import { design } from '../shared/membership'
import { meetup as M } from '../shared/config'
import { portrait } from './creature'
import { growth } from '../shared/memory'
import { chirp } from './audio'

export class Faraway {
  private current?: { ticket: string; url: string }
  private nextCheck = 0
  private waiting = false
  constructor(readonly game: Island) {
    this.nextCheck = now() + M.pollMs
    this.readInvite()
    window.addEventListener('hashchange', () => this.readInvite())
  }
  private readInvite() {
    if (!location.hash.startsWith('#visit=')) return
    const code = location.hash.slice(7)
    history.replaceState(null, '', location.pathname + '?view=camp')
    queueMicrotask(() => void this.preview(code))
  }
  tick(t: number) {
    // Refresh while the sender is present. Focus and reconnect refresh the
    // snapshot too. No live socket is needed for an asynchronous visit.
    if (
      this.game.save.trip &&
      t > this.nextCheck &&
      !this.waiting &&
      !document.hidden &&
      navigator.onLine
    ) {
      this.nextCheck = t + M.pollMs
      void this.check()
    }
  }
  private async check() {
    this.waiting = true
    try {
      const fresh = await request('state')
      const old = this.game.save.trip
      if (!fresh.save || fresh.save.revision < this.game.save.revision) return
      const pet = fresh.save.pets.find((p) => p.id === old?.pet)
      if (!fresh.save.trip || fresh.save.revision !== this.game.save.revision) {
        this.game.update(fresh.save)
        this.game.visits.badge()
        if (byId('departure')) this.open()
        if (pet?.visit?.faraway) toast(pet.name + ' is staying with ' + pet.visit.nick + ' today.')
      }
    } catch {
      /* The next foreground check retries this optional refresh. */
    } finally {
      this.waiting = false
    }
  }
  open() {
    const s = this.game.save,
      p = this.game.petData
    const pass = s.trip,
      guest = p.visit
    const visiting = guest?.faraway && guest.guestAt !== undefined
    const expires = visiting ? guest.guestAt! + M.returnMs : pass?.expires
    const until = expires
      ? new Date(expires).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
      : ''
    const url = pass?.ticket && pass.ticket === this.current?.ticket ? this.current.url : ''
    const d = modal(
      'Faraway visit',
      `
     <div class="petBio" id="departure"><div id="itinerary"></div><div><b>${p.name}</b><small>${visiting ? 'With ' + escapeText(guest.nick) + ' · ' + guest.biome : s.biome + ' island'}</small></div></div>
     ${
       visiting
         ? `<p>Back home ${until}. Your friend can feed, dress and photograph ${p.name}. Check your postcards during the trip.</p><button class="soft full" id="tripMail">${icon('MessageCircleHeart')} Postcards</button>`
         : `<p>Send a one-use link to a friend you trust. The first friend who accepts hosts ${p.name} for a day. No raids or eggs.</p>
      <div class="stack">
       ${
         url
           ? `<input readonly id="visitLink" aria-label="One-use visit link">
       <button class="gold" id="copyTrip">${icon('Copy', 18)} Copy visit link</button>`
           : ''
       }
       ${pass ? '<small>Expires ' + until + '. Making another link or joining a bridge closes this one.</small>' : ''}
       <button class="${pass ? 'soft' : 'gold'}" id="makeTrip">${icon('Send', 18)} ${pass ? 'Replace link' : 'Make visit link'}</button>
       ${pass ? '<button class="soft" id="stopTrip">Cancel invitation</button>' : ''}
      </div>`
     }
<div id="error" role="alert"></div>`,
      'passage',
    )
    byId('itinerary').appendChild(
      portrait(p.genes, 226, {
        time: -1,
        native: p.native,
        thread: design(this.game.save, now()),
        changes: growth(p.memory),
      }),
    )
    if (visiting) {
      tapLink(byId('tripMail'), () => this.game.visits.mail())
      return
    }
    if (url) {
      const input = byId<HTMLInputElement>('visitLink')
      input.value = url
      input.onclick = () => input.select()
      tapLink(byId('copyTrip'), async () => {
        input.select()
        await copy(url, byId('copyTrip'))
      })
    }
    const change = async (kind: 'issue' | 'cancel') => {
      const buttons = d.querySelectorAll('button')
      buttons.forEach((b) => (b.disabled = true))
      try {
        const r = await request('passage', { kind, revision: s.revision })
        this.game.update(r.save)
        if (r.link && r.save.trip) {
          const u = new URL('/?view=camp', location.origin)
          u.hash = 'visit=' + r.link
          this.current = { ticket: r.save.trip.ticket, url: u.href }
        } else this.current = undefined
        if (d.open) this.open()
      } catch (e) {
        if (e instanceof Conflict) this.game.update(e.save)
        if (d.open) errorLine(e)
      } finally {
        buttons.forEach((b) => (b.disabled = false))
      }
    }
    tapLink(byId('makeTrip'), () => void change('issue'))
    if (pass) tapLink(byId('stopTrip'), () => void change('cancel'))
  }
  async preview(link: string) {
    const loading = modal(
      'Faraway visit',
      '<p>Checking the invitation…</p><div id="error" role="alert"></div>',
      'passage',
    )
    let d = loading
    try {
      const result = await request('passage', { kind: 'check', link })
      if (!loading.open) return
      this.game.update(result.save)
      const info = result.preview!
      d = modal(
        'A visitor from ' + info.biome,
        `
        <div class="travelCard">${art(info.biome.toLowerCase())}</div>
        <p>${escapeText(info.nick)} would like you to host ${info.name} for one day. Feed them, choose an outfit or take a snapshot. No raids or eggs.</p>
        <div class="stack">
         <button class="gold" id="acceptTrip">${icon('House')} Welcome ${info.name}</button>
         <button class="soft" id="declineTrip">Maybe later</button>
        </div><div id="error" role="alert"></div>`,
        'passage',
      )
      tapLink(byId('declineTrip'), close)
      const accept = byId<HTMLButtonElement>('acceptTrip')
      tapLink(accept, async () => {
        accept.disabled = true
        try {
          const arrival = await request('passage', {
            kind: 'accept',
            link,
            revision: result.save.revision,
          })
          this.game.update(arrival.save)
          if (d.open) close()
          await this.game.visits.guests()
          toast(info.name + ' is visiting. Tap Bridge to look after them.')
          chirp(this.game.petData.genes)
        } catch (e) {
          if (e instanceof Conflict) this.game.update(e.save)
          if (d.open) errorLine(e)
          accept.disabled = false
        }
      })
    } catch (e) {
      if (d.open) {
        d.querySelector('p')!.textContent = 'Unable to open this invitation.'
        errorLine(e)
      }
    }
  }
}
