import { range as R } from '../shared/config'
// Only the player can add pictures. IndexedDB keeps one small still per
// destination on this device, outside the island save and service worker.
export interface Print {
  id: number
  when: number
  image: ArrayBuffer | Blob
  caption?: string
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('crosslings-album', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('pictures')
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('Close other tabs and retry.'))
    req.onsuccess = () => resolve(req.result)
  })
}
async function pictures<T>(mode: IDBTransactionMode, operation: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await database()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('pictures', mode)
      const request = operation(tx.objectStore('pictures'))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
const pages = (owner: string) => IDBKeyRange.bound([owner, 0], [owner, Number.MAX_SAFE_INTEGER])
export const clearPrints = (owner: string) => pictures('readwrite', (s) => s.delete(pages(owner)))
export const removePrint = (owner: string, id: number) =>
  pictures('readwrite', (s) => s.delete([owner, id]))
export const prints = (owner: string) => pictures<Print[]>('readonly', (s) => s.getAll(pages(owner)))
export const filled = (owner: string, id: number) => pictures('readonly', (s) => s.count([owner, id]))

export async function placePrint(owner: string, id: number, frame: HTMLCanvasElement, caption?: string) {
  const c = document.createElement('canvas')
  const scale = Math.min(1, R.photo.albumEdge / Math.max(frame.width, frame.height))
  c.width = Math.max(1, Math.round(frame.width * scale))
  c.height = Math.max(1, Math.round(frame.height * scale))
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(frame, 0, 0, c.width, c.height)
  const jpeg = await new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error())), 'image/jpeg', 0.89),
  )
  // Some WebKit stores abort transactions containing a Blob. Keep
  // the JPEG bytes in the record and reconstruct URLs only for display.
  const image = await jpeg.arrayBuffer()
  await pictures('readwrite', (s) => s.put({ id, when: Date.now(), image, caption }, [owner, id]))
}
