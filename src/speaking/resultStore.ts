// Browser storage for speaking results, scoped like the rest of the local records.
import { recordPrefix } from '../lib/scope'
import { logProblem } from '../lib/status'
import { addResult, loadResults, removeResult, storeResults } from './results'
import type { SpeakingResult } from './results'

export const readSpeakingResults = (): SpeakingResult[] => loadResults(localStorage, recordPrefix())

export function saveSpeakingResult(r: SpeakingResult) {
  try {
    storeResults(localStorage, recordPrefix(), addResult(readSpeakingResults(), r))
  } catch (e) {
    logProblem('storage', '말하기 결과를 브라우저 저장 공간에 저장하지 못했습니다.')
    throw e
  }
}

export function deleteSpeakingResult(id: string): SpeakingResult[] {
  const next = removeResult(readSpeakingResults(), id)
  storeResults(localStorage, recordPrefix(), next)
  window.dispatchEvent(new Event("speaking-results:v1:changed"))
  return next
}
