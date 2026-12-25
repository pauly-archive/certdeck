// Practice grade estimate for the OPIc mock. ACTFL does not publish how the
// grade is computed, so this is a rough rule of thumb, not an official score.
// It looks at how much was said and a few things test takers and coaches
// point to: past tense in past questions, questions and alternatives in
// roleplays, skipped questions, and repeated phrases. Sentence counts follow
// the unofficial OPIc Nojam experiment (IM2 about 7 sentences, IH about 10,
// AL more than 10 in one to one and a half minutes).

import type { OpicType } from './opic'

export const GRADES = ['NL', 'NM', 'NH', 'IL', 'IM1', 'IM2', 'IM3', 'IH', 'AL'] as const
export type Grade = typeof GRADES[number]

export interface Answer {
  no: number
  type: OpicType
  /** Recognized speech, or null when speech recognition was off */
  text: string | null
  /** Answer length in seconds, from the end of the question to Next */
  seconds: number
}

export interface Estimate {
  low: Grade
  high: Grade
  method: 'transcript' | 'time'
  basis: string[]
  tips: string[]
}

/** Words a transcript has, ignoring punctuation. */
export function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9'\s-]/g, ' ').split(/\s+/).filter(Boolean)
}

const IRREGULAR = new Set(('was were went had did saw got came made took said felt thought bought ate met left found told gave knew became began ' +
  'ran wrote spent paid lost broke chose drove forgot heard kept let lay meant put read rode sat slept spoke stood taught understood woke won wore ' +
  'brought caught fell flew grew hung hit hurt sang sold sent shut sold swam threw used decided tried stayed visited enjoyed').split(' '))

/** Share of words that look like past tense verbs. */
export function pastRatio(text: string): number {
  const w = words(text)
  if (!w.length) return 0
  return w.filter(x => IRREGULAR.has(x) || (x.length > 3 && x.endsWith('ed'))).length / w.length
}

const QUESTION = /\b(do you|does it|did you|can i|can you|could you|could i|is there|are there|is it|are you|how much|how long|how many|how about|what time|what kind|what is|what are|when is|when can|where is|where can|which|would it|would you|should i|may i)\b/g
const ALTERNATIVE = /\b(how about|what about|instead|alternatively|another option|or maybe|or i could|or we could|could i|can i|would it be possible|what if|maybe we can|maybe i can|is it possible)\b/g
const COMPARE = /\b(used to|in the past|back then|these days|nowadays|now|compared|than|before|anymore|today|when i was)\b/g
const LINKS = ['because', 'so', 'but', 'however', 'also', 'actually', 'for example', 'after that', 'and then', 'first', 'finally', 'anyway', 'especially', 'although']
const FILLERS = /\b(um+|uh+|you know|i mean|like like)\b/g

function count(text: string, re: RegExp): number {
  return (text.toLowerCase().match(re) ?? []).length
}

function repeatedShare(w: string[]): number {
  if (w.length < 30) return 0
  const seen = new Map<string, number>()
  for (let i = 0; i + 2 < w.length; i++) {
    const k = w.slice(i, i + 3).join(' ')
    seen.set(k, (seen.get(k) ?? 0) + 1)
  }
  let repeated = 0
  for (const n of seen.values()) if (n > 1) repeated += n - 1
  return repeated / (w.length - 2)
}

const at = (i: number): Grade => GRADES[Math.max(0, Math.min(GRADES.length - 1, i))]

/** Words per answer that put the lower grade at that index, from NM up. */
const WORD_STEPS: [number, number][] = [[130, 7], [100, 6], [75, 5], [50, 4], [25, 3], [15, 2], [0, 1]]
const TIME_STEPS: [number, number][] = [[80, 6], [60, 5], [40, 4], [20, 3], [8, 2], [0, 1]]

export function estimate(answers: Answer[]): Estimate | null {
  const main = answers.filter(a => a.type !== 'intro')
  if (!main.length) return null
  const heardNothing = main.some(a => a.text !== null) && main.every(a => !words(a.text ?? '').length)
  // Recognition that picked up nothing at all is treated as no recognition.
  const transcript = main.some(a => a.text !== null) && !heardNothing
  const basis: string[] = []
  if (heardNothing) basis.push('음성 인식이 말을 하나도 받지 못해 답변 시간만 봤습니다. 마이크 권한과 입력 장치를 확인합니다.')
  const tips: string[] = []
  const said = (a: Answer) => (transcript ? words(a.text ?? '').length >= 5 : a.seconds >= 8)
  const skipped = main.filter(a => !said(a)).map(a => a.no)
  const total = 14
  const missing = total - main.length
  let low: number
  let cap = GRADES.length - 1

  if (transcript) {
    const counts = main.map(a => words(a.text ?? '').length)
    const avg = counts.reduce((x, y) => x + y, 0) / main.length
    const secs = main.reduce((x, a) => x + a.seconds, 0)
    const wpm = secs > 0 ? Math.round(counts.reduce((x, y) => x + y, 0) / (secs / 60)) : 0
    low = WORD_STEPS.find(([n]) => avg >= n)![1]
    basis.push(`답한 문항당 평균 ${Math.round(avg)}단어, 문장으로 치면 약 ${Math.max(0, Math.round(avg / 11))}문장입니다. 오픽노잼 비공식 실험 기준으로 IM2는 약 7문장, IH는 약 10문장입니다.`)
    if (wpm) basis.push(`말하는 속도는 분당 약 ${wpm}단어입니다.`)
    if (avg < 75) tips.push('한 문항에 7문장 이상을 목표로 합니다. 메인 문장, 예시 두 개, 느낀 점 순서로 키워드만 정해 두고 말하면 길이가 늘어납니다.')
    else if (avg < 110) tips.push('IH를 노리면 한 문항에 10문장 안팎을 1분에서 1분 30초 사이에 말하는 연습을 합니다.')
    if (wpm && wpm < 70) tips.push('중간에 멈추는 시간이 깁니다. 막히면 Let me think 같은 연결 표현으로 이어 가고, 말하다 고치기보다 틀려도 이어 가는 편이 낫다는 후기가 많습니다.')

    const past = main.filter(a => (a.type === 'past' || a.type === 'experience') && said(a))
    if (past.length) {
      const r = past.reduce((x, a) => x + pastRatio(a.text ?? ''), 0) / past.length
      if (r < 0.04) {
        low -= 1
        cap = Math.min(cap, 6)
        basis.push('과거 경험 문항에서 과거 시제가 거의 들리지 않았습니다.')
        tips.push('과거 경험과 롤플레이 13번은 끝까지 과거 시제로 말합니다. went, was, -ed 끝소리를 또렷하게 발음합니다.')
      } else basis.push('과거 경험 문항에서 과거 시제를 썼습니다.')
    }

    const ask = main.find(a => a.type === 'ask')
    if (ask && said(ask)) {
      const n = count(ask.text ?? '', QUESTION)
      basis.push(`롤플레이 11번에서 질문 표현이 ${n}번 들렸습니다.`)
      if (n < 3) {
        if (n < 2) low -= 1
        tips.push('롤플레이 11번은 인사, 상황 설명 뒤에 질문 서너 개를 서로 다른 의문문으로 하고 감사 인사로 끝냅니다.')
      }
    }
    const solve = main.find(a => a.type === 'solve')
    if (solve && said(solve)) {
      const n = count(solve.text ?? '', ALTERNATIVE)
      basis.push(`롤플레이 12번에서 대안 표현이 ${n}번 들렸습니다.`)
      if (n < 2) {
        cap = Math.min(cap, 7)
        tips.push('롤플레이 12번은 문제를 먼저 설명하고 대안을 두세 개 제시합니다. How about, Or I could, Would it be possible 같은 표현을 씁니다.')
      }
    }
    const compare = main.filter(a => a.type === 'compare' && said(a))
    if (compare.length && compare.some(a => count(a.text ?? '', COMPARE) < 2)) {
      cap = Math.min(cap, 7)
      tips.push('비교 문항은 In the past, Nowadays 처럼 시점을 먼저 밝히고 차이를 두세 개 말합니다.')
    }

    const all = main.map(a => (a.text ?? '').toLowerCase()).join(' ')
    const linkCount = LINKS.filter(l => all.includes(l)).length
    if (linkCount < 4) tips.push('because, so, for example, after that 같은 연결어를 섞어 문장을 문단으로 묶습니다.')
    const fill = count(all, FILLERS)
    const allWords = words(all)
    if (allWords.length && fill / allWords.length > 0.03) tips.push('um, uh 같은 군말이 많습니다. 짧게 쉬고 이어 가는 편이 낫습니다.')
    if (repeatedShare(allWords) > 0.08) {
      cap = Math.min(cap, 7)
      tips.push('같은 표현이 여러 번 반복됩니다. 감정 표현과 마무리 문장을 문항마다 바꿔 말합니다. 외운 티가 나면 불리하다는 후기가 많습니다.')
    }
    // AL only when the answers are long and every check above passes.
    if (avg < 130 || cap < 8 || skipped.length) cap = Math.min(cap, 7)
  } else {
    const avg = main.reduce((x, a) => x + a.seconds, 0) / main.length
    low = TIME_STEPS.find(([n]) => avg >= n)![1]
    cap = 7
    basis.push(`음성 인식 없이 답변 시간만 봤습니다. 문항당 평균 ${Math.round(avg)}초입니다. 말한 내용은 보지 않으므로 대략적인 범위입니다.`)
    tips.push('음성 인식을 켜고 다시 보면 발화량과 시제와 롤플레이 질문 수까지 보고 범위를 좁힙니다.')
    if (avg < 60) tips.push('IH 이상을 노리면 한 문항에 1분에서 1분 30초를 채우는 연습을 합니다.')
  }

  if (skipped.some(n => n === 11 || n === 12)) {
    low -= 1
    tips.push('11번과 12번 롤플레이를 건너뛰면 등급이 크게 떨어진다는 후기가 많습니다. 짧게라도 답합니다.')
  }
  const hard = skipped.filter(n => n < 14 && n !== 11 && n !== 12)
  if (hard.length >= 2) low -= 1
  if (skipped.length) basis.push(`답이 거의 없던 문항: ${skipped.map(n => 'Q' + n).join(', ')}`)
  if (missing > 0) {
    low -= missing >= 4 ? 2 : 1
    basis.push(`${missing}문항을 풀지 않고 끝냈습니다.`)
  }
  // Always two neighbouring grades: the lower one and the next one up, kept under the cap.
  low = Math.max(0, Math.min(low, cap - 1))
  const high = low + 1
  if (!tips.length) tips.push('지금 방식을 유지하면서 돌발 주제와 14번, 15번 사회 이슈 문항을 더 연습합니다.')
  return { low: at(low), high: at(high), method: transcript ? 'transcript' : 'time', basis, tips }
}

/** TOEIC Speaking practice range from the self-rated raw total. ETS keeps the conversion table private. */
export function toeicRange(total: number, max: number): { low: number; high: number } {
  const scaled = Math.round((total / max) * 20) * 10
  const low = Math.max(0, Math.min(190, scaled - 10))
  return { low, high: low + 10 }
}
