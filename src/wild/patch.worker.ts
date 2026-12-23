import { patch, type RequestPatch } from './patch'

// Transfer each buffer to WebGL's thread. There is never more than one
// outstanding job, so changing course discards no large queue of work.
self.onmessage = ({ data }: MessageEvent<RequestPatch>) => {
  const result = patch(data)
  self.postMessage(
    { id: data.id, step: data.step, result },
    { transfer: Object.values(result).map((a) => a.buffer) },
  )
}
