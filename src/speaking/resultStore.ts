// Browser storage for speaking results, scoped like the rest of the local records.
import { owner, recordPrefix } from '../lib/scope'
import { logProblem } from '../lib/status'
import { addResult, copyGuestResults, loadResults, readCompleteResults, removeResult, RESULTS_NAME, storeResults } from './results'
import type { SpeakingResult } from './results'
import { copyGuestReview, removeReview } from './reviewArchive'

export const readSpeakingResults = (): SpeakingResult[] => loadResults(localStorage, recordPrefix())

export function saveSpeakingResult(r: SpeakingResult, scope = owner()) {
  try {
    if (scope !== owner()) throw new Error('계정이 변경되었습니다.')
    storeResults(localStorage, recordPrefix(scope), addResult(readSpeakingResults(), r))
    window.dispatchEvent(new Event(RESULTS_NAME + ':changed'))
  } catch (e) {
    logProblem('storage', '말하기 결과를 브라우저 저장 공간에 저장하지 못했습니다.')
    throw e
  }
}

export function deleteSpeakingResult(id: string): SpeakingResult[] {
  const next = removeResult(readSpeakingResults(), id)
  storeResults(localStorage, recordPrefix(), next)
  removeReview(id)
  window.dispatchEvent(new Event("speaking-results:v1:changed"))
  return next
}

export function guestResultCount(): number {
  try {
    if (!owner()) return 0
    const current = new Set(readSpeakingResults().map(r => r.id))
    return readCompleteResults(localStorage.getItem(recordPrefix(null) + RESULTS_NAME)).filter(r => !current.has(r.id)).length
  } catch { return 0 }
}
export function importGuestSpeakingResults(expectedOwner: string): SpeakingResult[] {
  if (!expectedOwner || owner() !== expectedOwner) throw new Error('계정이 변경되었습니다.')
  const prefix = recordPrefix(expectedOwner)
  const original = readCompleteResults(localStorage.getItem(prefix + RESULTS_NAME))
  const guest = readCompleteResults(localStorage.getItem(recordPrefix(null) + RESULTS_NAME))
  const next = copyGuestResults(original, guest)
  if (owner() !== expectedOwner) throw new Error('계정이 변경되었습니다.')
  for (const r of guest) if (!original.some(x => x.id === r.id) && next.some(x => x.id === r.id)) copyGuestReview(r.id,expectedOwner)
  storeResults(localStorage, prefix, next)
  window.dispatchEvent(new Event(RESULTS_NAME + ':changed'))
  return next
}
