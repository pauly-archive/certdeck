// Browser storage for speaking results, scoped like the rest of the local records.
import { recordPrefix } from '../lib/scope'
import { addResult, loadResults, removeResult, storeResults } from './results'
import type { SpeakingResult } from './results'

export const readSpeakingResults = (): SpeakingResult[] => loadResults(localStorage, recordPrefix())

export function saveSpeakingResult(r: SpeakingResult) {
  storeResults(localStorage, recordPrefix(), addResult(readSpeakingResults(), r))
}

export function deleteSpeakingResult(id: string): SpeakingResult[] {
  const next = removeResult(readSpeakingResults(), id)
  storeResults(localStorage, recordPrefix(), next)
  return next
}
