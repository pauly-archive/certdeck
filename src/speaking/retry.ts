// 문항별 다시 풀기의 전과 뒤 비교. 화면 문구는 새 기능이라 해요체입니다.
// 다시 푼 답은 예상 등급, 합계, 결과 저장에 넣지 않고 비교에만 씁니다.
import { alternativeCount, estimate, linkCount, questionCount, sentences, staysPast, words } from './estimate.ts'
import type { Answer, Basis, Estimate } from './estimate.ts'

/** 다시 푼 답 저장 칸. 처음 녹음과 겹치지 않게 문항 번호에 더합니다. */
export const RETRY_KEY = 100
export const retryKey = (no: number) => RETRY_KEY + no

export interface Side { words: number | null; sentences: number | null; seconds: number | null }

/** 인식한 글이 없으면(인식을 껐거나 받지 못함) 단어 수와 문장 수는 null 입니다. */
export function side(text: string | null | undefined, seconds: number | null = null): Side {
  const t = text ?? ''
  return { words: t.trim() ? words(t).length : null, sentences: t.trim() ? sentences(t) : null, seconds }
}

export interface Measure { label: string; before: string; after: string }

/** 문항 유형에 맞는 근거 하나. 질문하기는 질문 수, 문제 해결은 대안 수, 경험은 과거 시제, 그 밖은 연결어 수입니다. */
export function typeMeasure(type: Answer['type'], before: string | null, after: string | null): Measure | null {
  if (!before?.trim() && !after?.trim()) return null
  const show = (t: string | null, f: (x: string) => string) => (t?.trim() ? f(t) : '인식 없음')
  if (type === 'ask') return { label: '질문 표현', before: show(before, t => questionCount(t) + '번'), after: show(after, t => questionCount(t) + '번') }
  if (type === 'solve') return { label: '대안 표현', before: show(before, t => alternativeCount(t) + '번'), after: show(after, t => alternativeCount(t) + '번') }
  if (type === 'past' || type === 'experience') return { label: '과거 시제', before: show(before, t => (staysPast(t) ? '유지함' : '섞임')), after: show(after, t => (staysPast(t) ? '유지함' : '섞임')) }
  if (type === 'intro') return null
  return { label: '연결어', before: show(before, t => linkCount(t) + '개'), after: show(after, t => linkCount(t) + '개') }
}

export interface OpicChange { before: Estimate | null; after: Estimate | null; added: Basis[]; removed: Basis[] }

/** 그 문항 답만 다시 푼 답으로 바꾸면 예상 등급과 근거가 어떻게 달라지는지 봅니다. */
export function opicChange(answers: Answer[], retry: Answer): OpicChange {
  const before = estimate(answers)
  const swapped = answers.some(a => a.no === retry.no) ? answers.map(a => (a.no === retry.no ? retry : a)) : [...answers, retry].sort((a, b) => a.no - b.no)
  const after = estimate(swapped)
  const was = new Set((before?.basis ?? []).map(b => b.text))
  const now = new Set((after?.basis ?? []).map(b => b.text))
  return { before, after, added: (after?.basis ?? []).filter(b => !was.has(b.text)), removed: (before?.basis ?? []).filter(b => !now.has(b.text)) }
}

export const rangeText = (e: Estimate | null) => (e ? (e.low === e.high ? e.low : `${e.low} ~ ${e.high}`) : '낼 수 없음')
