// 저장 상태 화면에 쓰는 값: 최근 문제 기록과 같은 주소의 앱별 브라우저 저장 공간 사용량.
// 최근 문제는 이 기기에만 두고(동기화하지 않음) 계정이 아니라 앱 전체에 하나입니다.
import { APP } from './scope.ts'
import { STORAGE_REFERENCE_CHARS, createStatusLog, storageUsage, totalChars } from './common.ts'
import type { StatusKind, UsageRow } from './common.ts'

export const STATUS_LOG_KEY = APP + ':status-log'

/** 저장소를 막아 둔 브라우저에서는 localStorage 를 읽기만 해도 오류가 나므로 감쌉니다. */
function local(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export const statusLog = createStatusLog(STATUS_LOG_KEY, local())

/** 기존 오류 처리 자리에서 부릅니다. 기록하다 실패해도 화면 흐름은 막지 않습니다. */
export function logProblem(kind: StatusKind, message: string) {
  try { statusLog.add(kind, message) } catch { /* 기록은 보조 기능입니다 */ }
}

export interface UsageView { rows: UsageRow[]; total: number; percent: number; mine: UsageRow }

/** 앱별 사용량과 합계와 5,242,880자 대비 비율. 저장 공간을 읽지 못하면 null 입니다. */
export function usageView(storage: Pick<Storage, 'length' | 'key' | 'getItem'> | null = local()): UsageView | null {
  if (!storage) return null
  try {
    const rows = storageUsage(storage)
    const total = totalChars(rows)
    return { rows, total, percent: Math.round((total / STORAGE_REFERENCE_CHARS) * 1000) / 10, mine: rows.find(r => r.app === APP) }
  } catch {
    return null
  }
}

/** QuotaExceededError 는 브라우저마다 이름과 코드가 조금씩 다릅니다. */
export function isQuotaError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const x = e as { name?: string; code?: number }
  return x.name === 'QuotaExceededError' || x.name === 'NS_ERROR_DOM_QUOTA_REACHED' || x.code === 22 || x.code === 1014
}
