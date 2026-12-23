import type { Biome } from '../../shared/config'
import type { Print } from '../album-store'
import { snapshot } from '../snapshot'

// Reproduce the player's most recent print from each local landscape book.
// Only game-produced canvas bytes are decoded. The collage uses no files
// from the user's camera roll and does not need a network connection.
export function tripPrint(order: Biome[], collection: Map<Biome, Print>) {
  const count = order.filter((b) => collection.has(b)).length
  return snapshot(
    async () => {
      const canvas = document.createElement('canvas')
      const w = (canvas.width = 1712),
        h = (canvas.height = 1236)
      const c = canvas.getContext('2d')!
      c.imageSmoothingQuality = 'high'
      const paper = c.createLinearGradient(0, 0, w, h)
      paper.addColorStop(0, '#234842')
      paper.addColorStop(0.55, '#122e32')
      paper.addColorStop(1, '#0e2026')
      c.fillStyle = paper
      c.fillRect(0, 0, w, h)
      // Blind-embossed contour lines run behind the stamp mounts.
      c.lineWidth = 1
      c.strokeStyle = '#e8d49919'
      for (let k = 0; k < 130; k++) {
        c.beginPath()
        for (let x = 0; x <= w; x += 4) {
          const shift =
            Math.sin(x * 0.006 + k * 0.076) * 78 +
            Math.cos(x * 0.0024 - k * 0.094) * 102 +
            Math.sin(x * 0.016) * 12
          c.lineTo(x, k * 15 - 346 + shift)
        }
        c.stroke()
      }
      const ivory = '#fff3cf'
      const gold = '#e5bf80'
      c.strokeStyle = '#f4d499aa'
      c.lineWidth = 1.4
      c.strokeRect(23, 23, w - 46, h - 46)
      c.strokeStyle = '#f4d49966'
      c.strokeRect(30, 30, w - 60, h - 60)
      c.fillStyle = gold
      c.font = '700 19px "Manrope Variable",sans-serif'
      c.fillText('C R O S S L I N G S     /     F I E L D   N O T E S', 79, 93)
      c.fillStyle = ivory
      c.font = '400 76px Marcellus, Georgia,serif'
      c.fillText('Islands of the Northern Range', 74, 179)
      c.fillStyle = ivory
      c.textAlign = 'right'
      c.font = '400 50px Marcellus, Georgia,serif'
      c.fillText(
        String(count).padStart(2, '0') + '  /  ' + String(order.length).padStart(2, '0'),
        w - 226,
        128,
      )
      c.fillStyle = gold
      c.font = '600 20px "Manrope Variable",sans-serif'
      c.fillText(count === order.length ? 'COMPLETE' : 'COLLECTED', w - 227, 165)
      function compass(x: number, y: number, r: number, color: string) {
        c.save()
        c.translate(x, y)
        c.scale(r, r)
        c.strokeStyle = color
        c.lineWidth = 0.012
        for (const radius of [0.9, 0.74]) {
          c.beginPath()
          c.arc(0, 0, radius, 0, Math.PI * 2)
          c.stroke()
        }
        for (let tick = 0; tick < 48; tick++) {
          c.beginPath()
          c.moveTo(0.9, 0)
          c.lineTo(tick % 3 === 0 ? 0.79 : 0.855, 0)
          c.stroke()
          c.rotate(Math.PI / 24)
        }
        for (let i = 0; i < 8; i++) {
          const size = i % 2 === 0 ? 1.08 : 0.62
          c.beginPath()
          c.moveTo(-0.15, -0.18)
          c.lineTo(0, -size)
          c.lineTo(0.15, -0.18)
          c.lineTo(0, 0)
          c.closePath()
          c.stroke()
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(0, -size)
          c.lineTo(0.15, -0.18)
          c.fillStyle = color
          c.fill()
          c.rotate(Math.PI / 4)
        }
        c.restore()
      }
      compass(w - 136, 125, 72, gold)
      c.textAlign = 'left'
      for (const [i, name] of order.entries()) {
        const q = collection.get(name)
        c.save()
        c.translate(265 + 394 * (i % 4), 454 + 478 * Math.floor(i / 4))
        c.rotate([-0.009, 0.012, -0.014, 0.003, 0.013, -0.004, 0.008, -0.013][i])
        const sheet = c.createLinearGradient(-182, -220, 146, 204)
        sheet.addColorStop(0, q ? '#ffedd0' : '#25423e')
        sheet.addColorStop(1, q ? '#e5d2a8' : '#18323a')
        c.fillStyle = sheet
        c.shadowColor = '#030f12c4'
        c.shadowBlur = 14
        c.shadowOffsetY = 6
        c.fillRect(-181, -222, 362, 444)
        c.shadowColor = 'transparent'
        c.strokeStyle = q ? '#724e2f99' : '#e1c29673'
        c.lineWidth = 1.75
        c.setLineDash([3, 4])
        c.strokeRect(-174, -215, 348, 430)
        c.setLineDash([])
        const ink = q ? '#243d38' : '#ddc9a9a8'
        if (q) {
          const pic = new Image()
          const url = URL.createObjectURL(new Blob([q.image], { type: 'image/jpeg' }))
          try {
            pic.src = url
            await pic.decode()
            const scale = Math.min(pic.naturalWidth / 330, pic.naturalHeight / 344)
            c.drawImage(
              pic,
              (pic.naturalWidth - 330 * scale) / 2,
              (pic.naturalHeight - 344 * scale) / 2,
              330 * scale,
              344 * scale,
              -165,
              -206,
              330,
              344,
            )
          } finally {
            URL.revokeObjectURL(url)
          }
        } else {
          c.fillStyle = '#071e2370'
          c.fillRect(-165, -206, 330, 344)
          compass(0, -51, 74, '#e7d7b65e')
          c.fillStyle = '#e5d9c3b0'
          c.font = '600 16px "Manrope Variable",sans-serif'
          c.textAlign = 'center'
          c.fillText('T O   E X P L O R E', 0, 73)
        }
        c.textAlign = 'left'
        c.fillStyle = ink
        c.font = '400 35px Marcellus, Georgia,serif'
        c.fillText(name, -152, 188, 245)
        c.font = '700 21px "Manrope Variable",sans-serif'
        c.textAlign = 'right'
        c.fillText(String(i + 1).padStart(2, '0'), 151, 184)
        c.restore()
      }
      return canvas
    },
    count === order.length ? 'All eight landscapes' : 'My travel print',
  )
}
