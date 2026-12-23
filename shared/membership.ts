import { rules, type Thread } from './config'
import type { Save } from './life'

// Private to the owner. Public profiles get only the currently worn design.
export type Membership = { source: 'preview' | 'test'; style: Thread; until: number }
export function design(s: Pick<Save, 'membership'>, t: number) {
  const m = s.membership
  return m && t < m.until ? m.style : undefined
}
export function capacity(s: Pick<Save, 'membership'>, t: number) {
  return design(s, t) ? rules.memberCapacity : rules.capacity
}
