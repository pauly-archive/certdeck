import { progressStorageKey, type State } from '../model.ts'
export const APP = 'certdeck'
export const PREFIX = APP + ':'
export const OWNER_KEY = PREFIX + 'active-owner'
const CHANGE = APP + ':changed'
export const REPLACE = APP + ':replaced'
export const owner = () => typeof localStorage === 'undefined' ? null : localStorage.getItem(OWNER_KEY)
export const recordPrefix = (id = owner()) => id ? PREFIX + 'account:' + encodeURIComponent(id) + ':' : PREFIX
export const progressKey = (id = owner()) => id ? recordPrefix(id) + 'aice:v1' : progressStorageKey
export function selectOwner(id: string | null) {
  if (id) localStorage.setItem(OWNER_KEY, id)
  else localStorage.removeItem(OWNER_KEY)
  window.dispatchEvent(new Event(REPLACE))
}
type Progress = Omit<State, 'cards'>
export function validProgress(value: unknown): value is Progress {
  const p = value as Progress
  return !!p && Array.isArray(p.answers) && p.answers.every(a => !!a && Number.isSafeInteger(a.cardId) && a.cardId > 0 && typeof a.known === 'boolean' && typeof a.at === 'string' && Number.isFinite(Date.parse(a.at))) &&
    !!p.settings && typeof p.settings.dark === 'boolean' && typeof p.settings.shuffle === 'boolean'
}
export function readProgress(id = owner()): Progress | null {
  const raw = localStorage.getItem(progressKey(id))
  if (raw === null) return null
  const data = JSON.parse(raw) as unknown
  if (!validProgress(data)) throw new Error('학습 기록 형식이 맞지 않습니다. 기존 기록을 유지합니다.')
  return data
}
export function saveProgress(data: Progress, id = owner()) {
  if (id !== owner()) throw new Error('계정이 변경되었습니다.')
  if (!validProgress(data)) throw new Error('학습 기록 형식이 맞지 않습니다.')
  localStorage.setItem(progressKey(id), JSON.stringify(data))
  window.dispatchEvent(new CustomEvent(CHANGE, { detail: 'progress' }))
}
export function records(id = owner()): Record<string, unknown> {
  const data = readProgress(id)
  return data ? { progress: data } : {}
}
export function validateRecords(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('서버 기록 형식이 맞지 않습니다.')
  const x = v as Record<string, unknown>
  if (Object.keys(x).some(key => key !== 'progress') || ('progress' in x && !validProgress(x.progress))) throw new Error('서버 기록 형식이 맞지 않습니다.')
  return x
}
export function replaceLocal(data: Record<string, unknown>, _keep?: Set<string>) {
  validateRecords(data)
  const key = progressKey()
  if (data.progress !== undefined) localStorage.setItem(key, JSON.stringify(data.progress))
  else localStorage.removeItem(key)
  window.dispatchEvent(new Event(REPLACE))
}
/** 기록을 통째로 바꾼 뒤(가져오기 등) 자동 동기화가 올리도록 알립니다. */
export function notifyChange(detail: string) {
  window.dispatchEvent(new CustomEvent(CHANGE, { detail }))
}
export function onLocalChange(fn: (key: string) => void) {
  const h = (e: Event) => fn(String((e as CustomEvent).detail))
  window.addEventListener(CHANGE, h)
  return () => window.removeEventListener(CHANGE, h)
}
