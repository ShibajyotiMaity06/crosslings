import type { Action, Save } from '../shared/life'
import { security, rules } from '../shared/config'

let offset = 0
export const now = () => Date.now() + offset
export class Conflict extends Error {
  constructor(
    message: string,
    readonly save: Save,
  ) {
    super(message)
  }
}
type Result = {
  mode?: 'off' | 'test' | 'preview'
  redirect?: string
  deleted?: boolean
  reported?: boolean
  save: Save
  now: number
  code: string
  error?: string
  guests?: import('../shared/meet').Profile[]
  link?: string
  preview?: import('../shared/away').BoardingPass
}
export async function request(path: string, data?: Record<string, unknown>): Promise<Result> {
  const start = Date.now()
  let response: Response
  const ac = new AbortController(),
    id = setTimeout(() => ac.abort(), security.timeoutMs)
  try {
    response = await fetch('/api/' + path, {
      signal: ac.signal,
      method: data ? 'POST' : 'GET',
      cache: 'no-store',
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify({ op: crypto.randomUUID(), ...data }) : undefined,
    })
  } catch {
    throw Error(
      navigator.onLine
        ? 'Cannot reach the island server. Please retry.'
        : 'Offline · Reconnect to save your game.',
    )
  } finally {
    clearTimeout(id)
  }
  const body: Result = await response.json().catch(() => ({}))
  if (Number.isFinite(body.now)) offset = body.now - (start + Date.now()) / 2
  if (response.status === 429) throw Error('Daily free limit reached. Try again after midnight UTC.')
  if (response.status === 409 && body.save)
    throw new Conflict(body.error || 'Island updated.', body.save)
  if (!response.ok || !body.now) throw Error(body.error || 'Server is unavailable. Please try again.')
  return body
}
export async function resume(): Promise<Save | undefined> {
  return (await request('state')).save || undefined
}
export const create = (nick: string) => request('create', { nick })
export const rotate = async () => (await request('rotate', {})).code
export async function recover(code: string) {
  return (await request('recover', { code })).save
}
export async function send(save: Save, a: Action) {
  const wait = save.changed + rules.minActionMs + 35 - now()
  if (wait > 0 && wait < 1000) await new Promise((resolve) => setTimeout(resolve, wait))
  return (await request('action', { revision: save.revision, action: a })).save
}
