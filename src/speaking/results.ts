// 저장 결과만 계정별로 분리하며 선택 동기화에 사용합니다.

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

/**
 * OPIc 롤플레이(11 ~ 13번)만 연습한 결과. 전체 등급은 없습니다. 이 형식을 모르는 예전 화면은
 * 이 항목을 읽지 않고 건너뜁니다.
 */
export interface RoleplayResult {
  test: 'opic-roleplay'
  id: string
  at: string
  /** 기본 연습 문항의 롤플레이 이름. 비공개 문항은 브라우저에 남기지 않아 null */
  topic: string | null
  answered: number
  method: 'transcript' | 'time'
  asks: number | null
  options: number | null
  past: boolean | null
}

export type SpeakingResult = ToeicResult | OpicResult | RoleplayResult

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
  if (r.test === 'opic-roleplay') {
    return (r.topic === null || (typeof r.topic === 'string' && r.topic.length <= 40)) && int(r.answered, 0, 3) && (r.method === 'transcript' || r.method === 'time') &&
      (r.asks === null || int(r.asks, 0, 99)) && (r.options === null || int(r.options, 0, 99)) && (r.past === null || typeof r.past === 'boolean')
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

/** 비로그인 기록을 복사할 때는 계정 쪽의 기록을 덮거나 자르지 않습니다. */
export function copyGuestResults(account: SpeakingResult[], guest: SpeakingResult[]): SpeakingResult[] {
  const ids = new Set(account.map(r => r.id))
  const next = [...account, ...guest.filter(r => !ids.has(r.id))]
  if (new Set(next.map(r => r.id)).size !== next.length || next.length > RESULT_LIMIT) throw new Error('기록 한도 또는 중복을 확인해 주세요. 기존 기록은 유지합니다.')
  return next.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

/** 읽을 수 없는 원본은 복사하면서 덮어쓰지 않습니다. */
export function readCompleteResults(raw: string | null): SpeakingResult[] {
  if (raw === null) return []
  const rows: unknown = JSON.parse(raw)
  if (!Array.isArray(rows) || rows.length > RESULT_LIMIT || !rows.every(validResult) || new Set(rows.map(r => r.id)).size !== rows.length) {
    throw new Error('저장한 기록 형식을 확인해 주세요. 기존 기록은 유지합니다.')
  }
  return rows
}
