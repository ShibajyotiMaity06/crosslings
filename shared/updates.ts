import type { PublicRoom } from './meet'
import type { Save } from './life'

// A baseline belongs to exactly one live socket. It is created only after
// projecting the viewer's public game (including hide-and-seek redaction).
// Joining, reconnecting or waking a hibernated room starts from a full frame.
type Snapshot = { room: PublicRoom | null; save: Save }
type Patch<T> = { set: Partial<T>; drop?: (keyof T)[] }
type Delta = { base: [number, number]; room: Patch<PublicRoom>; save?: Patch<Save> }
type Packet = Snapshot | Delta
function difference<T extends object>(a: T, b: T): Patch<T> {
  const set: Partial<T> = {},
    drop: (keyof T)[] = []
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof T)[])
  for (const k of keys) {
    const old = a[k],
      next = b[k]
    if (old === next) continue
    if (next === undefined) drop.push(k)
    else if (typeof next !== 'object' || JSON.stringify(old) !== JSON.stringify(next)) set[k] = next
  }
  return drop.length ? { set, drop } : { set }
}
function merge<T extends object>(a: T, patch: Patch<T>) {
  const next = { ...a, ...patch.set }
  for (const k of patch.drop || []) delete next[k]
  return next
}
// Meters decay from the save timestamp on each phone. Skip sending new
// decimals from the same revision. Derived events like an overnight hatch,
// automatic guest return or an expired invitation must still be delivered.
function projection(s: Save) {
  return JSON.stringify([
    s.trip,
    s.membership,
    s.meeting,
    s.travelling,
    s.hollow?.phase,
    s.postcards?.at(-1)?.at,
    s.pets.map((p) => [p.id, p.location, p.hidden, p.sleeping, p.visit?.guestAt, p.visit?.posted]),
  ])
}
export class PackUpdates {
  private previous?: Snapshot
  pack(next: Snapshot): Packet {
    const last = this.previous
    if (!last?.room || !next.room || last.save.id !== next.save.id) {
      this.previous = next
      return next
    }
    const fresh =
      last.save.revision !== next.save.revision || projection(last.save) !== projection(next.save)
    const patch: Delta = {
      base: [last.room.sequence, last.save.revision],
      room: difference(last.room, next.room),
    }
    if (fresh) patch.save = difference(last.save, next.save)
    this.previous = { room: next.room, save: fresh ? next.save : last.save }
    return patch
  }
}
export class ReadUpdates {
  private previous?: Snapshot
  read(packet: Packet): Snapshot | undefined {
    if ('base' in packet) {
      const last = this.previous
      if (!last?.room || packet.base[0] !== last.room.sequence || packet.base[1] !== last.save.revision)
        return
      this.previous = {
        room: merge(last.room, packet.room),
        save: packet.save ? merge(last.save, packet.save) : last.save,
      }
    } else this.previous = { save: packet.save, room: packet.room }
    // The game updates timestamps and the visible party locally. Those writes
    // must never modify the reference used to reconstruct the next packet.
    return structuredClone(this.previous)
  }
}
