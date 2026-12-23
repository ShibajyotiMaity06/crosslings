import { byId, close, modal, toast } from '../ui'
import { icon } from '../icons'
import { note } from '../audio'
import { filled, placePrint, prints, removePrint } from '../album-store'
import { range as R } from '../../shared/config'
import { places } from './land'
import './album.css'

const unavailable = 'Album unavailable. You can still save the picture to your device.'
export function pinHere(owner: string, id: number, name: string = places[id].name) {
  return async (dialog: HTMLDialogElement, frame: HTMLCanvasElement) => {
    const button = document.createElement('button')
    button.id = 'pinShot'
    button.disabled = true
    button.textContent = 'Album'
    dialog.querySelector('#dismiss')!.before(button)
    try {
      const exists = await filled(owner, id)
      if (!dialog.open) return
      button.innerHTML = icon('BookOpen', 16) + (exists ? 'Replace' : 'Keep')
      button.setAttribute('aria-label', (exists ? 'Replace ' : 'Keep ') + name + ' in album')
      button.disabled = false
      let confirm = false
      button.onclick = async () => {
        if (exists && !confirm) {
          confirm = true
          button.textContent = 'Replace?'
          return
        }
        button.disabled = true
        try {
          await placePrint(owner, id, frame, name)
          button.innerHTML = icon('Check', 16) + ' Kept'
          note(494, 494, 0, 0.27, 0.053)
          note(740, 740, 0.088, 0.36, 0.048)
          toast(name + ' added to your album')
        } catch {
          button.disabled = false
          toast(unavailable)
        }
      }
    } catch {
      button.remove()
      toast(unavailable)
    }
  }
}

export async function showAlbum(owner: string, choose: (site: number) => void, scenic = false) {
  const d = modal(
    'Photo album',
    '<p id="introAlbum">Opening your album…</p><div id="views"></div>',
    'viewsPanel',
  )
  try {
    const saved = await prints(owner)
    const bonus = R.photo.trailPrint
    const listOfPlaces = scenic ? [{ id: bonus, name: 'Off the path' }, ...places] : places
    if (!d.open) return
    const urls: string[] = []
    d.addEventListener('close', () => urls.forEach((url) => URL.revokeObjectURL(url)), { once: true })
    byId('introAlbum').innerHTML =
      '<b>' +
      saved.length +
      ' / ' +
      listOfPlaces.length +
      '</b> ' +
      (saved.length === listOfPlaces.length
        ? 'Collection complete.'
        : scenic
          ? 'Tap Keep at each landmark and once anywhere away from a landmark.'
          : 'At each landmark take a snapshot and tap Keep.') +
      ' One picture per place, saved on this device.'
    const list = byId('views')
    for (const q of listOfPlaces) {
      const print = saved.find((p) => p.id === q.id)
      const btn = document.createElement('button')
      btn.dataset.vista = String(q.id)
      const frame = document.createElement('span')
      if (print) {
        const img = new Image()
        img.alt = ''
        img.src = URL.createObjectURL(new Blob([print.image], { type: 'image/jpeg' }))
        urls.push(img.src)
        frame.append(img)
      } else frame.innerHTML = icon('Camera', 21)
      const name = document.createElement('b')
      const label = q.id === bonus && print?.caption ? print.caption : q.name
      name.textContent = label
      const copy = document.createElement('small')
      copy.textContent = print
        ? new Date(print.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
        : q.id === bonus
          ? 'Choose your own view'
          : 'Show on map'
      btn.append(frame, name, copy)
      list.append(btn)
      btn.onclick = () => {
        if (!print) {
          if (q.id === bonus) {
            close()
            toast('Step away from a landmark, take a photo and tap Keep.', 4500)
            return
          }
          choose(q.id)
          return
        }
        const review = modal(
          label,
          '<img id="albumPrint" alt=""><div class="wLinks"><button id="albumBack">Back to album</button><button id="discardPrint">Remove</button></div>',
          'printPanel',
        )
        // A fresh URL gives the review its own lifetime after the grid closes.
        const url = URL.createObjectURL(new Blob([print.image], { type: 'image/jpeg' }))
        review.addEventListener('close', () => URL.revokeObjectURL(url), { once: true })
        const pic = byId<HTMLImageElement>('albumPrint')
        pic.src = url
        pic.alt = label
        byId('albumBack').onclick = () => void showAlbum(owner, choose, scenic)
        const remove = byId<HTMLButtonElement>('discardPrint')
        let confirm = false
        remove.onclick = async () => {
          if (!confirm) {
            remove.textContent = 'Remove photo?'
            confirm = true
            return
          }
          remove.disabled = true
          try {
            await removePrint(owner, q.id)
            if (review.open) void showAlbum(owner, choose, scenic)
          } catch {
            remove.disabled = false
            toast('Could not remove this picture.')
          }
        }
      }
    }
  } catch {
    if (d.open) {
      close()
      toast(unavailable)
    }
  }
}
