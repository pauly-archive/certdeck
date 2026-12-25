// 기록 파일: 내보내기, 가져오기, 충돌 사본. 파일 모양은 pauly-archive 공통 형식입니다(common.ts).
// data 는 동기화가 서버에 올리는 기록과 같고 지금 보고 있는 저장 공간(로그인한 계정 또는 로그인 전)만 담습니다.
import { APP, notifyChange, recordPrefix, records, replaceLocal, validProgress } from './scope.ts'
import { BACKUP_FORMAT, backupFileName, backupText, makeBackup, parseBackup } from './common.ts'

type Data = Record<string, unknown>
const isObj = (x: unknown): x is Data => typeof x === 'object' && x !== null && !Array.isArray(x)

/** 가져올 수 있는 기록 이름과 그 이름의 기존 검사 함수. 동기화가 올리는 기록도 이것뿐입니다. */
const CHECKS = new Map<string, (v: unknown) => boolean>([['progress', validProgress]])

export interface BackupText { name: string; text: string }

export const conflictKey = () => recordPrefix() + 'conflict-backup'

/** 지금 기록을 충돌 사본으로 남깁니다. 계정 공간마다 하나이고 새로 남기면 바뀝니다. */
export function preserve(data: Data, now = new Date()) {
  localStorage.setItem(conflictKey(), backupText(makeBackup(APP, data, 'conflict-backup', now)))
}

/** 예전 충돌 백업 모양 { app: 'certdeck', exportedAt, data } 를 공통 data 로 바꿉니다. */
export function legacyData(raw: Data): Data | null {
  return raw.format === undefined && raw.app === APP && isObj(raw.data) ? raw.data : null
}

const validDate = (s: string | null) => (s && Number.isFinite(Date.parse(s)) ? new Date(s) : null)

/** 남아 있는 충돌 사본을 공통 형식 파일로 돌려줍니다. 예전 모양도 바꿔 주고, 깨진 사본은 내용을 그대로 줍니다. */
export function conflictFile(now = new Date()): BackupText | null {
  let raw: string | null = null
  try { raw = localStorage.getItem(conflictKey()) } catch { return null }
  if (!raw) return null
  const parsed = parseBackup(raw, APP, legacyData)
  if (!parsed.ok) return { name: backupFileName(APP, 'conflict-backup', now), text: raw }
  const at = validDate(parsed.exportedAt) ?? now
  return { name: backupFileName(APP, 'conflict-backup', at), text: backupText(makeBackup(APP, parsed.data, 'conflict-backup', at)) }
}

/** 지금 저장 공간의 기록을 내보낼 파일로 만듭니다. */
export function exportFile(now = new Date()): BackupText {
  return { name: backupFileName(APP, 'export', now), text: backupText(makeBackup(APP, records(), 'export', now)) }
}

export type ImportRead =
  | { ok: true; data: Data; dropped: number; legacy: boolean; exportedAt: string | null }
  | { ok: false; error: string }

/** 파일 안 기록 이름 수. 공통 형식 거르기에서 빠진 이름까지 셉니다. */
function rawCount(text: string): number {
  try {
    const raw = JSON.parse(text) as unknown
    if (!isObj(raw)) return 0
    const data = raw.format === BACKUP_FORMAT ? raw.data : legacyData(raw)
    return isObj(data) ? Object.keys(data).length : 0
  } catch { return 0 }
}

/** 가져올 파일을 읽고 기록마다 기존 검사 함수로 확인합니다. 모르는 이름과 모양이 틀린 기록은 버리고 그 수를 셉니다. */
export function readImport(text: string): ImportRead {
  const parsed = parseBackup(text, APP, legacyData)
  // strict 가 꺼져 있어 === false 로 좁힙니다.
  if (parsed.ok === false) return { ok: false, error: parsed.error }
  const data: Data = {}
  for (const [key, value] of Object.entries(parsed.data)) {
    const check = CHECKS.get(key)
    if (check && check(value)) data[key] = value
  }
  const kept = Object.keys(data).length
  const dropped = Math.max(0, rawCount(text) - kept)
  if (!kept) return { ok: false, error: dropped ? `가져올 수 있는 기록이 없어요. 모양이 맞지 않는 항목 ${dropped}개를 버렸어요.` : '파일에 기록이 없어요.' }
  return { ok: true, data, dropped, legacy: parsed.legacy, exportedAt: parsed.exportedAt }
}

/**
 * 지금 기록을 충돌 사본으로 남긴 뒤 파일 기록을 이름 단위로 합칩니다. 같은 이름은 파일이 이기고 나머지는 그대로 둡니다.
 * 로그인 중이면 평소 자동 동기화가 올립니다.
 */
export function applyImport(data: Data, now = new Date()) {
  const current = records()
  preserve(current, now)
  replaceLocal({ ...current, ...data })
  notifyChange('import')
}
