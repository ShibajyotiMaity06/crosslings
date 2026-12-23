import { range as R } from '../../shared/config'
import { byId, modal, toast } from '../ui'
import { raceTime as seconds, type TrailRecord } from './pace'
import { icon } from '../icons'
import './pace.css'

export function runBook(
  best: number,
  replay: TrailRecord | undefined,
  enabled: boolean,
  onToggle: (enabled: boolean) => void,
  onReset: () => boolean,
  onRace: () => void,
) {
  const times = replay?.gates
  const title = best ? 'Personal best' : 'Trail run'
  modal(
    title,
    `
       <div class="firstRun"><span> Pinewatch <i>→</i> Stag Point </span><b>${best ? seconds(best * 1000) : R.trailTime + ' s'}</b></div>
       ${
         times
           ? `<table>
        <thead><tr><th>Gate</th><th>Segment</th><th>Elapsed</th></tr></thead>
        <tbody>${times.map((t, i) => `<tr><th scope="row">${i + 1} ${i === times.length - 1 ? ' · Finish' : ''}</th><td>${seconds(t - (times[i - 1] || 0))}</td><td>${seconds(t)}</td></tr>`).join('')}</tbody>
       </table>`
           : ''
       }
       <p>${times ? 'A blue fox follows your fastest route. Check your lead or gap at each gate.' : 'Pass all six rings in order. On the next run you can race the blue fox along your best recorded route.'} Your route and time stay on this device.</p>
       <div class="wLinks">
        <button id="paceRun">${icon('Footprints', 17)} Start trail run</button>
        <button id="paceSwitch" aria-pressed="${enabled}"></button>
        ${best ? '<button id="paceClear">Forget this record</button>' : ''}
       </div>
   `,
    'paceBook',
  )
  byId('paceRun').onclick = onRace
  const toggle = byId('paceSwitch')
  function label() {
    toggle.setAttribute('aria-pressed', String(enabled))
    toggle.textContent = 'Race my best · ' + (enabled ? 'On' : 'Off')
  }
  label()
  toggle.onclick = () => {
    enabled = !enabled
    label()
    onToggle(enabled)
  }
  if (best) {
    const remove = byId('paceClear')
    let confirm = false
    remove.onclick = () => {
      if (!confirm) {
        confirm = true
        remove.textContent = 'Remove time and route?'
        return
      }
      if (!onReset()) {
        toast('Storage is unavailable. Try again.')
        return
      }
      runBook(0, undefined, enabled, onToggle, onReset, onRace)
    }
  }
}
