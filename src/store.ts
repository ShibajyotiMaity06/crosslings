import { transition, createSave, type Action, type Save } from '../shared/life'
const key = 'crosslings-v1-preview'
export const now = () => Date.now()
export async function resume(): Promise<Save | undefined> {
  const data = localStorage.getItem(key)
  if (data) return JSON.parse(data)
}
export async function create(nick: string) {
  const save = createSave(crypto.randomUUID(), nick, now())
  localStorage.setItem(key, JSON.stringify(save))
  return { save, code: '' }
}
export async function recover(_code: string): Promise<Save> {
  throw Error('Recovery will be available when server saves are connected.')
}
export async function send(save: Save, a: Action) {
  const next = transition(save, a, now())
  localStorage.setItem(key, JSON.stringify(next))
  return next
}
