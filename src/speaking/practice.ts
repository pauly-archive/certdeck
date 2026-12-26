// 말하기 연습 기능의 계산. 화면 문구는 새 화면이라 해요체입니다.
// 저장은 practiceStore.ts 가 계정별 브라우저 저장 키에 합니다. 문항 글은 저장하지 않습니다.

import { surveyTopics } from './opic.ts'
import type { BankTopic, BankType, OpicBank, OpicType } from './opic.ts'

// ---- 유형 맞히기 ----

export type QuizType = 'describe' | 'habit' | 'past' | 'compare' | 'ask' | 'solve' | 'issue'
export const QUIZ_TYPES: QuizType[] = ['describe', 'habit', 'past', 'compare', 'ask', 'solve', 'issue']
export const QUIZ_LABELS: Record<QuizType, string> = { describe: '묘사', habit: '습관', past: '과거 경험', compare: '비교', ask: '질문하기', solve: '문제 해결', issue: '이슈' }

/** 문항 유형을 맞힐 답으로 바꿉니다. 롤플레이 13번 관련 경험은 과거 경험으로 맞히고 자기소개는 내지 않습니다. */
export function quizAnswer(type: OpicType): QuizType | null {
  if (type === 'intro') return null
  return type === 'experience' ? 'past' : type
}

const hasFinal = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 }
/** '습관이에요', '묘사예요' 처럼 받침에 맞춰 붙입니다. */
export const itIs = (w: string) => w + (hasFinal(w) ? '이에요' : '예요')
/** '습관이었어요', '묘사였어요' */
export const itWas = (w: string) => w + (hasFinal(w) ? '이었어요' : '였어요')

/** 맞힌 뒤 덧붙이는 설명. 롤플레이 문항은 몇 번에 나오는지 알려 줍니다. */
export const QUIZ_WHERE: Partial<Record<OpicType, string>> = {
  ask: '롤플레이 11번에 나오는 유형이에요.',
  solve: '롤플레이 12번에 나오는 유형이에요.',
  experience: '롤플레이 13번 관련 경험 질문이에요.',
  issue: '이 앱의 모의고사에서는 3단계 이상일 때 14번과 15번에 나와요.',
}

export interface QuizItem { type: OpicType; answer: QuizType; text: string; topic: string }

/** 문항 묶음의 서베이, 돌발, 롤플레이 문항을 모두 모읍니다. 탭 메모리에만 둡니다. */
export function quizPool(bank: OpicBank): QuizItem[] {
  const out: QuizItem[] = []
  for (const t of bank.topics) {
    for (const [type, list] of Object.entries(t.questions) as [BankType, string[] | undefined][]) {
      for (const text of list ?? []) out.push({ type, answer: quizAnswer(type), text, topic: t.name })
    }
  }
  for (const r of bank.roleplays) {
    for (const type of ['ask', 'solve', 'experience'] as const) out.push({ type, answer: quizAnswer(type), text: r[type], topic: r.name })
  }
  return out.filter(x => x.text && x.answer)
}

/** 답 유형을 먼저 고르게 뽑고 그 안에서 문항을 뽑습니다. 문항 수가 많은 유형만 나오지 않게 합니다. 바로 전 문항은 피합니다. */
export function drawQuiz(pool: QuizItem[], rand: () => number, last = ''): QuizItem | null {
  const types = QUIZ_TYPES.filter(t => pool.some(x => x.answer === t && x.text !== last))
  if (!types.length) return pool[0] ?? null
  const type = types[Math.floor(rand() * types.length) % types.length]
  const list = pool.filter(x => x.answer === type && x.text !== last)
  return list[Math.floor(rand() * list.length) % list.length]
}

export type TipSource = 'actfl' | 'review' | 'guide' | 'practice'
export const TIP_SOURCES: Record<TipSource, string> = { actfl: 'ACTFL 기준', review: '응시 후기', guide: 'TalkDrill', practice: '연습용 기준' }
export interface Tip { text: string; source: TipSource }

/**
 * 유형별 답변 구조 요령. docs/speaking.md 의 출처(ACTFL 등급 설명과 OPIc 등급 설명, 응시 후기, TalkDrill)에 있는 것만
 * 그 출처로 표시하고, 순서나 표현처럼 이 앱이 정한 것은 연습용 기준으로 표시합니다.
 */
export const QUIZ_TIPS: Record<QuizType, Tip[]> = {
  describe: [
    { text: '큰 그림을 한 문장으로 말하고 세부 두세 가지와 내 느낌이나 의견으로 마무리해요.', source: 'practice' },
    { text: '모양, 분위기, 특징을 서로 다른 형용사로 말해요. OPIc 등급 설명에서 AL은 다양한 형용사를 쓰는 단계예요.', source: 'actfl' },
    { text: 'and, because, so 같은 연결어로 문장을 이어 말해요. ACTFL 고급은 생각을 이어 문단 길이로 말하는 단계예요.', source: 'actfl' },
  ],
  habit: [
    { text: '일상 활동과 취향은 현재 시제로 말해요. ACTFL IM은 자신과 가족, 집, 일상 활동, 관심사에 관한 정보를 주고받을 수 있는 단계예요.', source: 'actfl' },
    { text: '언제, 누구와, 어디서, 무엇을 하는지 순서로 말하고 usually, often 같은 빈도 표현을 넣어요.', source: 'practice' },
  ],
  past: [
    { text: '과거 시제를 끝까지 유지해요. ACTFL IH는 주요 시제로 서술하지만 끝까지 이어 가지 못할 때가 있는 단계이고, OPIc 등급 설명에서 AL은 시제를 일관되게 관리해요.', source: 'actfl' },
    { text: '언제, 어디서, 무슨 일이 있었고 어떻게 끝났는지, 느낀 점 순서로 말해요.', source: 'practice' },
    { text: '이 연습에서는 롤플레이 13번 관련 경험도 과거 경험으로 맞혀요. 앞의 상황과 비슷했던 실제 경험을 과거 시제로 말해요.', source: 'practice' },
  ],
  compare: [
    { text: '과거와 현재를 나눠 말하고 각 부분에서 시제를 섞지 않아요. ACTFL 고급은 과거, 현재, 미래의 주요 시제로 서술하고 묘사하는 단계예요.', source: 'actfl' },
    { text: 'in the past, these days 같은 말로 비교하는 두 시점을 분명히 하고 차이 두세 가지를 말해요.', source: 'practice' },
    { text: '어느 쪽이 좋은지 내 생각으로 마무리해요.', source: 'practice' },
  ],
  ask: [
    { text: '상황에 맞는 인사와 전화한 까닭으로 시작해요.', source: 'practice' },
    { text: '필요한 정보를 묻는 질문을 여러 개 해요. ACTFL IM은 필요한 정보를 얻으려고 여러 질문을 할 수 있는 단계예요.', source: 'actfl' },
    { text: 'TalkDrill 안내는 롤플레이에서 질문을 세 개 하라고 해요.', source: 'guide' },
    { text: '응시 후기는 질문 서너 개를 권해요.', source: 'review' },
    { text: 'Do you, Is there, How much, What time 처럼 의문문 모양을 바꿔 가며 묻고 감사 인사로 끝내요.', source: 'practice' },
  ],
  solve: [
    { text: '먼저 무슨 문제가 생겼는지 설명해요.', source: 'practice' },
    { text: '대안을 제시해 문제를 풀어요. ACTFL AL은 뜻밖의 문제가 생긴 상황을 적절히 처리하는 단계예요.', source: 'actfl' },
    { text: 'TalkDrill 안내는 대안을 두 개 이상 내라고 해요.', source: 'guide' },
    { text: '응시 후기는 대안 두세 개를 권해요.', source: 'review' },
    { text: 'How about, Or I could, Would it be possible 같은 표현으로 대안을 말해요.', source: 'practice' },
  ],
  issue: [
    { text: '이슈를 한 문장으로 정리하고 원인, 영향, 내 의견 순서로 말해요.', source: 'practice' },
    { text: 'ACTFL 고급은 지역 사회와 나라 안팎의 관심사를 말하고 토론에서 자기 관점을 말할 수 있는 단계예요.', source: 'actfl' },
    { text: '잘 모르는 이슈는 직접 겪거나 아는 사례로 좁혀 말해요.', source: 'practice' },
    { text: '14번과 15번은 넘기고도 IH가 나왔다는 후기가 많아요. 그래도 아는 만큼은 말해 봐요.', source: 'review' },
  ],
}

/** 질문에서 그 유형을 알려 주는 말. 이 앱이 정한 목록이라 연습용 기준입니다. */
const CUES: Record<QuizType, string[]> = {
  describe: ['describe', 'what does it look like', 'what kinds of', 'what is it like', 'favorite'],
  habit: ['usually', 'typically', 'normally', 'how often', 'routine', 'on weekdays', 'on weekends'],
  past: ["that's the end of the situation", 'have you ever', 'a time when', 'memorable', 'the last time', 'the first time', 'what happened', 'left a strong impression'],
  compare: ['compare', 'changed', 'different', 'differences', 'as a child', 'since you were younger'],
  ask: ['ask three or four questions', 'ask questions', 'act out', 'call'],
  solve: ['problem', 'resolve', 'alternatives', 'suggest'],
  issue: ['issue', 'concerns', 'worried', 'worry', 'in the news', 'people in your country'],
}

export function quizCues(text: string, type: QuizType): string[] {
  const t = text.toLowerCase().replace(/[’`]/g, "'")
  return CUES[type].filter(c => new RegExp(`(^|[^a-z])${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(t))
}

export interface QuizStat { right: number; total: number }
export type QuizStats = Partial<Record<QuizType, QuizStat>>

const count = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0

/** 저장한 정답 기록을 읽습니다. 모양이 맞지 않는 항목은 버립니다. */
export function parseQuizStats(raw: string | null): QuizStats {
  let v: unknown
  try { v = raw ? JSON.parse(raw) : {} } catch { return {} }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: QuizStats = {}
  for (const t of QUIZ_TYPES) {
    const s = (v as Record<string, unknown>)[t] as QuizStat | undefined
    if (s && count(s.right) && count(s.total) && s.right <= s.total) out[t] = { right: s.right, total: s.total }
  }
  return out
}

export function addQuizAnswer(stats: QuizStats, type: QuizType, correct: boolean): QuizStats {
  const s = stats[type] ?? { right: 0, total: 0 }
  return { ...stats, [type]: { right: s.right + (correct ? 1 : 0), total: s.total + 1 } }
}

/** 정답률(0 ~ 100, 정수). 푼 적이 없으면 null */
export const quizRate = (s?: QuizStat) => (s && s.total ? Math.round(s.right / s.total * 100) : null)

// ---- 주제별 답변 키워드 메모 ----

/** 주제 하나에 적을 수 있는 글자 수 */
export const NOTE_MAX = 300
const NOTE_LIMIT = 300
const NOTE_ID = /^[a-z0-9:_-]{1,60}$/i
export type Notes = Record<string, string>

/** 저장한 메모를 읽습니다. 주제 식별자 모양이 아니거나 글이 아닌 항목은 버리고 너무 긴 글은 자릅니다. */
export function parseNotes(raw: string | null): Notes {
  let v: unknown
  try { v = raw ? JSON.parse(raw) : {} } catch { return {} }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Notes = Object.create(null)
  for (const [id, text] of Object.entries(v as Record<string, unknown>).slice(0, NOTE_LIMIT)) {
    if (NOTE_ID.test(id) && typeof text === 'string' && text.trim()) out[id] = text.slice(0, NOTE_MAX)
  }
  return { ...out }
}

/** 메모 하나를 바꿉니다. 비우면 지웁니다. */
export function setNote(notes: Notes, id: string, text: string): Notes {
  if (!NOTE_ID.test(id)) return notes
  const next = { ...notes }
  const t = text.slice(0, NOTE_MAX)
  if (t.trim()) next[id] = t
  else delete next[id]
  return next
}

/** 최근 서베이에서 고른 항목(survey.ts 의 선택지 id). 모양이 맞는 것만 남깁니다. */
export function parseSurveyPicks(raw: string | null): string[] {
  let v: unknown
  try { v = raw ? JSON.parse(raw) : [] } catch { return [] }
  if (!Array.isArray(v)) return []
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && /^[a-z0-9_-]{1,40}$/i.test(x)))].slice(0, 60)
}

export interface NoteGroups { recent: BankTopic[]; survey: BankTopic[]; unexpected: BankTopic[] }

/** 메모 화면의 주제 순서. 최근 서베이에서 고른 주제를 먼저 두고 나머지 서베이 주제와 돌발 주제를 둡니다. */
export function noteTopics(bank: OpicBank, picks: string[]): NoteGroups {
  const recent = picks.length ? surveyTopics(bank, picks) : []
  const seen = new Set(recent.map(t => t.id))
  return {
    recent,
    survey: bank.topics.filter(t => t.kind === 'survey' && !seen.has(t.id)),
    unexpected: bank.topics.filter(t => t.kind === 'unexpected' && !seen.has(t.id)),
  }
}
