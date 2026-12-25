// Speaking mock test results. They stay in this browser only (inside the
// account prefix when signed in) and are never sent to the server or synced.

export interface ToeicResult {
  test: 'toeic'
  id: string
  at: string
  setId: string
  title: string
  total: number
  max: number
  rated: number
}

export interface OpicResult {
  test: 'opic'
  id: string
  at: string
  level: number
  second: number | null
  answered: number
  checks: string[]
  /** Practice estimate shown on the review screen. Older results have none */
  estimate?: { low: string; high: string; method: 'transcript' | 'time' }
}

export type SpeakingResult = ToeicResult | OpicResult

export const RESULT_LIMIT = 50
export const RESULTS_NAME = 'speaking-results:v1'

const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const date = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v))

const GRADE_NAMES = ['NL', 'NM', 'NH', 'IL', 'IM1', 'IM2', 'IM3', 'IH', 'AL']
function validEstimate(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false
  const e = v as Record<string, unknown>
  return GRADE_NAMES.includes(e.low as string) && GRADE_NAMES.includes(e.high as string) && (e.method === 'transcript' || e.method === 'time')
}

export function validResult(x: unknown): x is SpeakingResult {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false
  const r = x as Record<string, unknown>
  if (typeof r.id !== 'string' || !date(r.at)) return false
  if (r.test === 'toeic') {
    return typeof r.setId === 'string' && typeof r.title === 'string' && int(r.max, 1, 100) && int(r.total, 0, r.max as number) && int(r.rated, 0, 11)
  }
  if (r.test === 'opic') {
    return int(r.level, 1, 6) && (r.second === null || int(r.second, 1, 6)) && int(r.answered, 0, 15) &&
      Array.isArray(r.checks) && r.checks.every(c => typeof c === 'string') && (r.estimate === undefined || validEstimate(r.estimate))
  }
  return false
}

/** Reads the stored list. Broken JSON or unknown entries are skipped. */
export function parseResults(raw: string | null): SpeakingResult[] {
  if (!raw) return []
  try {
    const data = JSON.parse(raw) as unknown
    return Array.isArray(data) ? data.filter(validResult).slice(0, RESULT_LIMIT) : []
  } catch {
    return []
  }
}

/** Newest first, capped at RESULT_LIMIT. */
export function addResult(list: SpeakingResult[], r: SpeakingResult): SpeakingResult[] {
  return [r, ...list.filter(x => x.id !== r.id)].slice(0, RESULT_LIMIT)
}

export function removeResult(list: SpeakingResult[], id: string): SpeakingResult[] {
  return list.filter(x => x.id !== id)
}

/** Best TOEIC raw total per set among results where every question was rated. */
export function bestToeic(list: SpeakingResult[]): Record<string, number> {
  const best: Record<string, number> = {}
  for (const r of list) if (r.test === 'toeic' && r.rated === 11) best[r.setId] = Math.max(best[r.setId] ?? 0, r.total)
  return best
}

export function loadResults(storage: Pick<Storage, 'getItem'>, prefix: string): SpeakingResult[] {
  return parseResults(storage.getItem(prefix + RESULTS_NAME))
}

export function storeResults(storage: Pick<Storage, 'setItem'>, prefix: string, list: SpeakingResult[]) {
  storage.setItem(prefix + RESULTS_NAME, JSON.stringify(list))
}
