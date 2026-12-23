import { moderation as M } from '../shared/config'
import type { Save } from '../shared/life'
import type { Encounter } from '../shared/safety'
import type { Island } from './isle'
import { byId, copy, close, errorLine, escapeText, modal, tapLink, toast } from './ui'
import { Conflict, request, rotate } from './store'
import { clearPrints } from './album-store'
import { icon } from './icons'
import './safety.css'

export function recoveryCode() {
  modal(
    'Recovery code',
    `<p>If you lost your code, make a new one here. This replaces your old code immediately.</p>
        <div role="alert" id="error"></div><button class="gold" id="renew">Replace code</button>`,
  )
  const renew = byId<HTMLButtonElement>('renew')
  renew.onclick = async () => {
    renew.disabled = true
    try {
      const code = await rotate()
      modal(
        'Save this private code',
        `<p>Keep it somewhere safe. Your previous code has expired.</p><code class="code">${code}</code>
          <button class="soft full" id="copy">${icon('Copy')} Copy code</button>`,
      )
      byId('copy').onclick = () => void copy(code, byId('copy'))
    } catch (e) {
      renew.disabled = false
      errorLine(e)
    }
  }
}
export function eggOptions(s: Save) {
  modal(
    'Island account',
    `<div class="stack">
 <a class="soft" target="_blank" rel="noopener noreferrer" href="/privacy">${icon('BookOpen')} Privacy notice</a>
 <button class="soft" id="resetCode">${icon('KeyRound')} Recovery code</button>
 <button class="soft danger" id="deleteAccount">Delete account</button>
 </div>`,
  )
  tapLink(byId('resetCode'), recoveryCode)
  tapLink(byId('deleteAccount'), () => deletion(s))
}
export const safetyLink =
  '<button class="soft" id="playerSafety">' + icon('ShieldCheck', 18) + ' Block or report</button>'
export function privacy(game: Island) {
  const { save: s } = game
  const users = [...(s.blocked || []), ...(s.recent || [])]
  const host = game.petData.visit
  if (host && !users.some((p) => p.id === host.host))
    users.push({ id: host.host, nick: host.nick, biome: host.biome })
  modal(
    'People & privacy',
    `
    <div class="stack" id="people">
      <a class="soft" href="/privacy" target="_blank" rel="noopener noreferrer">${icon('BookOpen', 18)} Privacy notice</a>
      <p>Tap a player to report, block or unblock them. A block keeps both islands out of the same meetup.</p>
      ${
        users.length
          ? users
              .map(
                (p, i) => `
        <button class="soft contactRow" data-contact="${i}">${icon(s.blocked?.some((k) => k.id === p.id) ? 'Ban' : 'UsersRound', 18)}
         <span>${escapeText(p.nick)} <small>${p.biome} island</small></span>
         <small>${s.blocked?.some((k) => k.id === p.id) ? 'Blocked' : 'Recent'}</small>
        </button>`,
              )
              .join('')
          : '<small>No visitors yet. Recent players will appear here.</small>'
      }
      <button class="soft danger" id="deleteAccount">Delete account</button>
    </div>`,
  )
  document
    .querySelectorAll<HTMLElement>('[data-contact]')
    .forEach((b, i) => tapLink(b, () => person(game, users[i])))
  tapLink(byId('deleteAccount'), () => deletion(game.save))
}
export function person(game: Island, other: Encounter) {
  const name = escapeText(other.nick),
    s = game.save
  const stopped = !!s.blocked?.some((p) => p.id === other.id)
  const live = () => game.visits.room?.members.some((p) => p.id === other.id)
  const d = modal(
    other.nick,
    `
   <p>${other.biome} island</p>
   <div class="stack">
   <button id="report" class="soft">${icon('Flag', 18)} Report player</button>
   <button id="stopPlayer" class="soft">${icon('Ban', 18)} ${stopped ? 'Unblock' : 'Block'} player</button>
   <small>Reports are private. Blocking also ends any visit between your islands.</small>
   </div>`,
  )
  tapLink(byId('report'), () => {
    if (!d.open) return
    const report = modal(
      'Report player',
      `
    <p>Report ${name} to the game operator. Choose a reason. Your report stays private.</p>
    <div class="stack">
     <label>Reason<select id="reason">${M.reasons.map((reason) => '<option>' + reason + '</option>').join('')}</select></label>
     <small>Stored for review on this game server. No live moderation is connected to this preview.</small>
     <button class="gold" id="sendReport">Send report</button>
    </div><div id="error" role="alert"></div>`,
    )
    const send = byId<HTMLButtonElement>('sendReport')
    send.onclick = async () => {
      send.disabled = true
      try {
        await request('safety', {
          kind: 'report',
          reason: byId<HTMLSelectElement>('reason').value,
          target: other.id,
        })
        if (report.open) person(game, other)
        toast('Report saved privately.')
      } catch (e) {
        if (report.open) errorLine(e)
        send.disabled = false
      }
    }
  })
  tapLink(byId('stopPlayer'), () => {
    const next = modal(
      stopped ? 'Unblock player?' : 'Block player?',
      `
    <p>${stopped ? 'Allow future visits and meetups with ' + name + '?' : 'You and ' + name + ' will no longer be able to meet or use visit links together. Any guests between these two islands will return home.'}</p>
    ${!stopped && live() ? '<p>You will also leave this meetup. Other visits follow normal stranding rules.</p>' : ''}
    <button class="gold" id="confirmBlock">${stopped ? 'Unblock' : 'Block'} ${name}</button><div id="error" role="alert"></div>`,
      'meetDialog',
    )
    const apply = byId<HTMLButtonElement>('confirmBlock')
    apply.onclick = async () => {
      if (!stopped && live()) {
        game.visits.send({ type: 'block', to: other.id })
        return
      }
      apply.disabled = true
      try {
        const { save } = await request('safety', {
          kind: stopped ? 'unblock' : 'block',
          target: other.id,
          revision: game.save.revision,
        })
        game.update(save)
        if (next.open) close()
        if (!stopped) void game.visits.guests()
        toast(stopped ? 'Island unblocked.' : 'Island blocked.')
      } catch (e) {
        if (e instanceof Conflict) game.update(e.save)
        if (next.open) errorLine(e)
        apply.disabled = false
      }
    }
  })
}

export function deletion(s: Save) {
  if (s.meeting || s.travelling) {
    modal(
      'Leave meetup first',
      '<p>Open Island bridges, leave the meetup and wait for your save to update before deleting this account.</p>',
    )
    return
  }
  const d = modal(
    'Delete account?',
    `
   <p>This permanently removes <b>${escapeText(s.nick)}</b>’s island, creatures, eggs, recovery code and progress. Guests go back to their owners. Your previous appearances in other players’ diaries and family trees may remain.</p>
   <p>The album on this browser will also be cleared. Save any pictures you want to keep first.</p>
   <div class="stack">
     <button class="gold" id="keepAccount">Keep my island</button>
     <button class="soft danger" id="erase">Permanently delete island</button>
   </div><div id="error" role="alert"></div>`,
  )
  byId('keepAccount').onclick = close
  const erase = byId<HTMLButtonElement>('erase')
  erase.onclick = async () => {
    erase.disabled = true
    const keep = byId<HTMLButtonElement>('keepAccount')
    keep.disabled = true
    try {
      const result = await request('safety', { kind: 'delete', confirm: s.id, revision: s.revision })
      if (!result.deleted) throw Error('Check your island and try again.')
    } catch (e) {
      if (d.open) errorLine(e)
      keep.disabled = erase.disabled = false
      return
    }
    let cleared = true
    try {
      for (const prefix of ['warm-', 'crosslings-range-1-', 'crosslings-help:island-'])
        localStorage.removeItem(prefix + s.id)
    } catch {
      cleared = false
    }
    try {
      await clearPrints(s.id)
    } catch {
      cleared = false
    }
    const result = modal(
      'Island deleted',
      `<p>Your account is gone. ${cleared ? '' : 'This browser could not erase some local data. Clear site data here to finish.'} Clear site data separately on your other devices.</p>
   <a class="soft full" href="/">Return to start</a>`,
      '',
      false,
    )
    result.addEventListener('close', () => location.replace('/'), { once: true })
  }
}
