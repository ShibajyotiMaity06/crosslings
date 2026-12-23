import { icon } from './icons'
import { modal, byId, scene, root, toast } from './ui'
import { note } from './audio'
import './snapshot.css'

export function campFrame() {
  return scene.app.renderer.extract.canvas({
    target: scene.app.stage,
    frame: scene.app.screen,
    resolution: Math.min(2, Math.sqrt(2600000 / (scene.width * scene.height))),
  }) as HTMLCanvasElement
}
function postcard(source: HTMLCanvasElement, title: string, framed: boolean) {
  const w = source.width,
    h = source.height
  const unit = Math.max(1, Math.min(w, h) / 680)
  const edge = framed ? Math.round(17 * unit) : 0
  const bottom = framed ? Math.round(78 * unit) : 0
  const canvas = document.createElement('canvas')
  canvas.width = w + edge * 2
  canvas.height = h + edge * 2 + bottom
  const c = canvas.getContext('2d')!
  if (framed) {
    const g = c.createLinearGradient(0, 0, w, h + bottom)
    g.addColorStop(0, '#193333')
    g.addColorStop(1, '#0c191f')
    c.fillStyle = g
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.strokeStyle = '#c4a56d'
    c.lineWidth = Math.max(1, unit)
    c.strokeRect(edge * 0.42, edge * 0.42, w + edge * 1.16, h + edge * 1.16 + bottom)
    const baseline = h + edge + bottom * 0.63
    c.textBaseline = 'middle'
    c.fillStyle = '#fff2d4'
    c.font = '400 ' + Math.round(29 * unit) + 'px Marcellus, Georgia, serif'
    c.fillText(title, edge * 1.6, baseline, w * 0.59)
    c.textAlign = 'right'
    c.fillStyle = '#d5b879'
    c.font = '600 ' + Math.round(17.5 * unit) + 'px "Manrope Variable", sans-serif'
    c.fillText('C R O S S L I N G S', w + edge * 0.4, baseline, w * 0.32)
  }
  c.drawImage(source, edge, edge)
  return canvas
}
let busy = false
// Capture the renderer's own pixels. UI, notification banners and account
// details live in the DOM and never enter the image. No upload endpoint.
export async function snapshot(
  source: () => HTMLCanvasElement | Promise<HTMLCanvasElement>,
  title: string,
  extra?: (d: HTMLDialogElement, frame: HTMLCanvasElement) => void,
) {
  if (busy) return
  busy = true
  const old = byId<HTMLDialogElement>('dialog')
  try {
    const frame = await source()
    if (!frame.width || !frame.height) throw Error('No frame')
    if (old && (!old.open || !old.isConnected)) return
    const d = modal(
      'Snapshot',
      `
    <div id="previewShot"></div>
    <div id="shotButtons">
    <button id="frameShot" aria-pressed="true">${icon('Check', 16)} Postcard</button>
    <a id="downloadShot" download="Crosslings.png">${icon('ArrowDownToLine', 18)} Save</a>
    <button id="shareShot" hidden>${icon('Send', 17)} Share</button>
    </div><small id="shareHint" role="status">Preparing image…</small>`,
      'snapshotPanel',
    )
    extra?.(d, frame)
    const target = byId('previewShot'),
      download = byId<HTMLAnchorElement>('downloadShot')
    const share = byId<HTMLButtonElement>('shareShot'),
      message = byId('shareHint')
    const border = byId('frameShot')
    let framed = true,
      current = '',
      serial = 0
    const release = () => {
      if (current) URL.revokeObjectURL(current)
      current = ''
    }
    d.addEventListener('close', release, { once: true })
    const render = () => {
      const revision = ++serial
      share.disabled = true
      download.removeAttribute('href')
      message.textContent = 'Preparing image…'
      const c = postcard(frame, title, framed)
      target.replaceChildren(c)
      c.toBlob((blob) => {
        if (!d.open || revision !== serial) return
        if (!blob) {
          message.textContent = 'Could not make the image. Try again.'
          return
        }
        release()
        current = URL.createObjectURL(blob)
        const img = document.createElement('img')
        img.alt = 'Crosslings · ' + title
        img.src = current
        target.replaceChildren(img)
        download.href = current
        const file = new File([blob], 'Crosslings.png', { type: blob.type })
        const data = { files: [file] }
        let supported = false
        try {
          supported = !!navigator.share && !!navigator.canShare?.(data)
        } catch {}
        share.hidden = !supported
        message.textContent = supported
          ? 'Ready to save or share.'
          : 'Save the picture or hold it to view more options.'
        share.disabled = false
        share.onclick = async () => {
          if (revision !== serial || !supported) return
          try {
            await navigator.share(data)
            message.textContent = 'Share sheet closed.'
          } catch (e) {
            if (!(e instanceof DOMException && e.name === 'AbortError'))
              message.textContent = 'Save the picture to share it from your device.'
          }
        }
      }, 'image/png')
    }
    border.onclick = () => {
      framed = !framed
      border.setAttribute('aria-pressed', String(framed))
      border.innerHTML = icon(framed ? 'Check' : 'Camera', 16) + ' Postcard'
      render()
    }
    note(1100, 490, 0, 0.041, 0.077, 'triangle')
    note(690, 282, 0.083, 0.09, 0.083, 'triangle')
    render()
  } catch {
    if (root.isConnected) toast('Could not capture the scene. Try again.')
  } finally {
    busy = false
  }
}
