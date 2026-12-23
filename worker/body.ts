import { requireRule } from '../shared/life'
// Bound the stream itself, including requests without a Content-Length.
export async function readBody(req: Request, limit: number) {
  const reader = req.body?.getReader()
  requireRule(reader, 'Missing request.')
  const out = new Uint8Array(limit)
  let used = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    if (used + chunk.value.byteLength > limit) {
      void reader.cancel().catch(() => {})
      return
    }
    out.set(chunk.value, used)
    used += chunk.value.byteLength
  }
  return out.subarray(0, used)
}
