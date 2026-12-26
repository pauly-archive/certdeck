// 음성 인식 진단 기록. 말한 내용은 남기지 않고 사건 종류, 오류 코드, 단어 수, 시각만 이 탭에 남깁니다.
// 마이크 테스트 화면에서 복사해 문제를 알려 줄 때 씁니다. 서버로 보내지 않고 동기화하지 않습니다.
export interface SpeechEvent { at: number; e: string; d?: string }

const KEY = 'certdeck:speech-log'
const MAX = 300

function load(): SpeechEvent[] {
  try {
    const raw = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) as unknown : []
    return Array.isArray(list) ? list.filter((x): x is SpeechEvent => typeof x?.at === 'number' && typeof x?.e === 'string').slice(-MAX) : []
  } catch { return [] }
}

let events: SpeechEvent[] = load()
let saving: ReturnType<typeof setTimeout> | null = null

export function logSpeech(e: string, d?: string | number): void {
  events.push(d === undefined ? { at: Date.now(), e } : { at: Date.now(), e, d: String(d) })
  if (events.length > MAX) events = events.slice(-MAX)
  if (saving || typeof sessionStorage === 'undefined') return
  saving = setTimeout(() => {
    saving = null
    try { sessionStorage.setItem(KEY, JSON.stringify(events)) } catch { /* 저장 공간이 가득 차면 메모리에만 둡니다 */ }
  }, 500)
}

export const speechEvents = (): SpeechEvent[] => events.slice()

export function clearSpeechLog(): void {
  events = []
  try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(KEY) } catch { /* 무시 */ }
}

const has = (name: string) => typeof window !== 'undefined' && name in window

/** 복사해 붙여 넣기 좋은 평문. 말한 내용은 들어가지 않습니다. */
export function speechDiagnostics(lines: Record<string, string>, now = Date.now()): string {
  const list = events.slice(-120)
  const first = list[0]?.at ?? now
  const head = [
    'CertDeck 음성 인식 진단',
    '만든 시각: ' + new Date(now).toISOString(),
    ...Object.entries(lines).map(([k, v]) => `${k}: ${v}`),
    `지원: SpeechRecognition ${has('SpeechRecognition') ? '있음' : '없음'}, webkitSpeechRecognition ${has('webkitSpeechRecognition') ? '있음' : '없음'}, MediaRecorder ${typeof MediaRecorder === 'undefined' ? '없음' : '있음'}`,
    `사건 ${list.length}개 (첫 사건 ${new Date(first).toISOString()} 기준 초)`,
  ]
  return [...head, ...list.map(x => `+${((x.at - first) / 1000).toFixed(1)}s ${x.e}${x.d ? ' ' + x.d : ''}`)].join('\n')
}
