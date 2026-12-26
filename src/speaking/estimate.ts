// Practice grade estimate for the OPIc mock. ACTFL does not publish how the
// grade is computed, so this is not an official score. What it checks comes
// from three kinds of source, and each line of the result says which:
// - actfl: the ACTFL Proficiency Guidelines 2024 (Speaking), linked from the
//   OPIc site, and the OPIc site's own grade descriptions.
// - review: numbers test takers and coaches report (IL about 3 sentences an
//   answer, IM2 about 7, IH and AL 10 or more in 1 to 1.5 minutes, what
//   skipping 11, 12, 14 or 15 did to their grade).
// - practice: thresholds no source gives, chosen for this app.
// docs/speaking.md lists every rule with its source.

import type { OpicType } from './opic'

export const GRADES = ['NL', 'NM', 'NH', 'IL', 'IM1', 'IM2', 'IM3', 'IH', 'AL'] as const
export type Grade = typeof GRADES[number]

export type Source = 'actfl' | 'review' | 'practice'
export const SOURCE_NAMES: Record<Source, string> = { actfl: 'ACTFL 기준', review: '응시 후기', practice: '연습용 기준' }

export interface Basis {
  text: string
  source: Source
}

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
  basis: Basis[]
  tips: string[]
}

const norm = (text: string) => text.toLowerCase().replace(/[\u2018\u2019]/g, "'")

/** Words a transcript has, ignoring punctuation. */
export function words(text: string): string[] {
  return norm(text).replace(/[^a-z0-9'\s-]/g, ' ').split(/\s+/).filter(Boolean)
}

function count(text: string, re: RegExp): number {
  return (norm(text).match(re) ?? []).length
}

// Speech recognition gives no full stops, so a sentence is counted where a
// subject starts a clause. Close to a person's count for spoken answers, not exact.
const CLAUSE = /\b(?:i|i'm|i've|i'd|i'll|we|we're|we've|we'd|they|they're|they've|he|she|he's|she's|there's|it's|that's)\b|\b(?:there|it|that)\s+(?:is|are|was|were|has|had|will|would|felt|feels|looked|looks|made|makes|took|takes|seemed|seems)\b/g

/** Estimated number of sentences in an answer. */
export function sentences(text: string): number {
  const w = words(text).length
  if (w < 4) return 0
  const marks = (text.match(/[.?!](\s|$)/g) ?? []).length
  const marked = marks >= 2 ? text.split(/[.?!](?:\s|$)/).filter(s => words(s).length >= 3).length : 0
  const n = Math.max(marked, count(text, CLAUSE))
  return Math.max(1, Math.min(n, Math.floor(w / 4)))
}

const IRREGULAR = new Set(('was were went had did saw got came made took said felt thought bought ate met left found told gave knew became began ' +
  'ran wrote spent paid lost broke chose drove forgot heard kept let meant put read rode sat slept spoke stood taught understood woke won wore ' +
  'brought caught fell flew grew hung hit hurt sang sold sent shut swam threw didn\'t wasn\'t weren\'t').split(' '))
const PRESENT = new Set(('am is are i\'m you\'re we\'re they\'re it\'s that\'s there\'s he\'s she\'s do does don\'t doesn\'t have has ' +
  'go goes get gets like likes love loves want wants think thinks feel feels need needs live lives work works').split(' '))

/** Past and present verb forms in a transcript. */
export function tenses(text: string): { past: number; present: number } {
  let past = 0
  let present = 0
  for (const w of words(text)) {
    if (IRREGULAR.has(w) || (w.length > 3 && w.endsWith('ed'))) past++
    else if (PRESENT.has(w)) present++
  }
  return { past, present }
}

/** An answer that stays in the past: more past forms than present ones. */
export function staysPast(text: string): boolean {
  const t = tenses(text)
  return t.past >= 2 && t.past >= t.present
}

const QUESTION = /\b(do you|does it|does the|did you|can i|can you|can we|could you|could i|is there|are there|is it|are you|are they|do they|how much|how long|how many|how often|how about|how do|what time|what kind|what is|what are|what's|when is|when can|when do|where is|where can|where do|which|would it|would you|should i|may i|will it|will you)\b/g
const ALTERNATIVE = /\b(how about|what about|instead|alternatively|another option|or maybe|or i could|or we could|or you could|could i|can i|would it be possible|what if|maybe we can|maybe i can|maybe we could|is it possible|if that doesn't work|the other option)\b/g
const LINK = /\b(because|so|but|however|also|actually|for example|for instance|after that|and then|first|finally|anyway|especially|although|while|since|that's why|on top of that|in the end|at first|looking back|besides|plus|then)\b/g
/** 11번 질문 표현 수: ASK_MIN 보다 적으면 IM2 위로 올리지 않고(ACTFL IM), ASK_GOOD 보다 적으면 보완할 점(후기: 서너 개) */
export const ASK_MIN = 2
export const ASK_GOOD = 3
/** 12번 대안 표현 수: 0이면 IM3 위로(OPIc 등급 설명), 1이면 IH 위로 올리지 않고 SOLVE_GOOD 보다 적으면 보완할 점(후기: 두세 개) */
export const SOLVE_GOOD = 2
export const questionCount = (text: string) => count(text, QUESTION)
export const alternativeCount = (text: string) => count(text, ALTERNATIVE)
export const linkCount = (text: string) => count(text, LINK)
/** 답한 것으로 보는 기준: 인식한 글이 있으면 5단어 이상, 없으면 8초 이상 */
export const saidEnough = (a: Answer, transcript: boolean) => (transcript ? words(a.text ?? '').length >= 5 : a.seconds >= 8)

const ADJECTIVES = new Set(('beautiful big small huge tiny quiet noisy loud crowded busy peaceful calm relaxing comfortable cozy clean dirty modern old new ' +
  'traditional fancy simple convenient inconvenient expensive cheap reasonable affordable delicious tasty spicy sweet bitter salty sour fresh healthy ' +
  'hot cold warm cool humid sunny rainy windy bright dark colorful spacious narrow wide tall long fast slow easy difficult hard tough exciting ' +
  'excited boring bored interesting interested amazing awesome wonderful fantastic terrible awful horrible scary nervous anxious worried happy sad ' +
  'upset angry annoyed frustrated disappointed embarrassed surprised shocked proud grateful thankful tired exhausted sleepy energetic friendly kind ' +
  'nice rude polite helpful funny hilarious serious strict popular famous special unique memorable unforgettable impressive incredible stressful ' +
  'refreshing satisfying pleasant unpleasant gorgeous lovely cute pretty safe dangerous useful important perfect awkward weird strange unusual ' +
  'typical common rare smooth heavy light soft crispy greasy packed empty messy neat tidy organized cheerful gloomy chilly freezing breathtaking ' +
  'stunning cramped lively reliable confusing complicated thrilling').split(' '))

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
const g = (name: Grade) => GRADES.indexOf(name)

/** Sentences per answer that put the lower grade of the range at that grade. */
const VOLUME: [number, Grade][] = [[10, 'IH'], [8, 'IM3'], [7, 'IM2'], [5, 'IM1'], [3, 'IL'], [2, 'NH'], [1, 'NM'], [0, 'NL']]
/** Seconds of speech counted as one sentence when there is no transcript: 10 sentences in 70 to 90 seconds. */
const SECONDS_PER_SENTENCE = 8

function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function estimate(answers: Answer[]): Estimate | null {
  const main = answers.filter(a => a.type !== 'intro')
  if (!main.length) return null
  const heardNothing = main.some(a => a.text !== null) && main.every(a => !words(a.text ?? '').length)
  // Recognition that picked up nothing at all is treated as no recognition.
  const transcript = main.some(a => a.text !== null) && !heardNothing
  const basis: Basis[] = []
  const tips: string[] = []
  let cap = g('AL')
  const limit = (grade: Grade) => { cap = Math.min(cap, g(grade)) }
  if (heardNothing) basis.push({ text: '음성 인식이 말을 하나도 받지 못해 답변 시간만 봤습니다. 마이크 권한과 입력 장치를 확인합니다.', source: 'practice' })

  const said = (a: Answer) => saidEnough(a, transcript)
  const done = new Set(main.map(a => a.no))
  const missing = Array.from({ length: 14 }, (_, i) => i + 2).filter(n => !done.has(n))
  const skipped = [...main.filter(a => !said(a)).map(a => a.no), ...missing].sort((a, b) => a - b)
  // Skipping 13 to 15 is commonly reported without a lower grade, so those do not count as zero.
  const counted = main.filter(a => said(a) || a.no < 13)
  const per = (a: Answer) => (!said(a) ? 0 : transcript ? sentences(a.text ?? '') : Math.round(a.seconds / SECONDS_PER_SENTENCE))
  const s = Math.round(median(counted.map(per)))
  let low = g(VOLUME.find(([n]) => s >= n)![1])
  const secs = Math.round(median(main.filter(said).map(a => a.seconds)))

  if (transcript) {
    basis.push({ text: `답한 문항의 문장 수 중앙값은 약 ${s}문장입니다. 후기 기준으로 IL은 약 3문장, IM2는 약 7문장, IH와 AL은 10문장 이상입니다. 인식한 글의 주어 수로 어림한 값입니다.`, source: 'review' })
  } else {
    basis.push({ text: `${heardNothing ? '' : '음성 인식 없이 답변 시간만 봤습니다. '}답변 시간 중앙값 ${secs}초를 ${SECONDS_PER_SENTENCE}초에 한 문장으로 쳐서 약 ${s}문장으로 봅니다. 10문장을 1분 10초 ~ 1분 30초에 말했다는 후기에서 정한 값입니다.`, source: 'review' })
    limit('IH')
    basis.push({ text: '말한 내용을 볼 수 없어 시제와 롤플레이를 확인하지 못하므로 IH 위로 올리지 않습니다.', source: 'practice' })
    tips.push('음성 인식을 켜고 다시 보면 문장 수와 시제와 롤플레이 질문 수까지 보고 범위를 좁힙니다.')
  }
  if (s < 7) tips.push('한 문항에 7문장 이상을 목표로 합니다. 메인 문장, 예시 두 개, 느낀 점 순서로 키워드만 정해 두고 말하면 길이가 늘어납니다.')
  else if (s < 10) tips.push('IH를 노리면 한 문항에 10문장 안팎을 1분에서 1분 30초 사이에 말하는 연습을 합니다.')
  if (secs > 120) tips.push(`답변 시간 중앙값이 ${secs}초입니다. 연습 때보다 시험장에서 더 길어진다는 후기가 있어 1분 30초 안에 끊는 연습을 합니다.`)

  if (transcript) {
    const answered = main.filter(said)
    const total = answered.reduce((x, a) => x + words(a.text ?? '').length, 0)
    const time = answered.reduce((x, a) => x + a.seconds, 0)
    const wpm = time > 0 ? Math.round(total / (time / 60)) : 0
    if (wpm && wpm < 70) {
      basis.push({ text: `말하는 속도가 분당 약 ${wpm}단어로 멈춤이 깁니다. ACTFL IH는 어휘와 문장 통제로 멈춤과 고쳐 말하기가 줄어든 단계입니다.`, source: 'actfl' })
      tips.push('막히면 Let me think 같은 연결 표현으로 이어 갑니다. 생각이 안 나도 필러로 멈춤을 메우고 주제로 빨리 돌아오라는 AL 후기가 있습니다.')
    }

    const past = main.filter(a => (a.type === 'past' || a.type === 'experience') && said(a))
    if (past.length) {
      const kept = past.filter(a => staysPast(a.text ?? '')).length
      if (kept === 0) {
        limit('IM3')
        basis.push({ text: `과거 경험 문항 ${past.length}개에서 과거 시제로 이어 말한 답이 없었습니다. ACTFL IH는 과거와 현재 같은 주요 시제로 서술하고 묘사할 수 있는 단계라 IM3 위로 올리지 않습니다.`, source: 'actfl' })
      } else if (kept < Math.ceil((past.length * 2) / 3)) {
        limit('IH')
        basis.push({ text: `과거 경험 문항 ${past.length}개 중 ${kept}개만 과거 시제를 유지했습니다. AL은 사건을 서술할 때 시제를 일관되게 관리하는 단계라(OPIc 등급 설명) IH 위로 올리지 않습니다.`, source: 'actfl' })
      } else basis.push({ text: `과거 경험 문항 ${past.length}개 중 ${kept}개에서 과거 시제를 유지했습니다.`, source: 'actfl' })
      if (kept < past.length) tips.push('과거 경험과 13번은 끝까지 과거 시제로 말합니다. went, was, -ed 끝소리를 또렷하게 발음합니다. 시제는 틀리면 고쳐 말하는 편이 낫다는 후기가 있습니다.')
    }

    const ask = main.find(a => a.type === 'ask')
    if (ask && said(ask)) {
      const n = questionCount(ask.text ?? '')
      if (n < ASK_MIN) {
        limit('IM2')
        basis.push({ text: `11번에서 질문 표현이 ${n}번 들렸습니다. ACTFL IM은 필요한 정보를 얻으려고 여러 질문을 할 수 있는 단계라 IM2 위로 올리지 않습니다.`, source: 'actfl' })
      } else basis.push({ text: `11번에서 질문 표현이 ${n}번 들렸습니다. 후기는 질문 서너 개를 권합니다.`, source: 'review' })
      if (n < ASK_GOOD) tips.push('롤플레이 11번은 인사, 상황 설명 뒤에 질문 서너 개를 서로 다른 의문문으로 하고 감사 인사로 끝냅니다.')
    }
    const solve = main.find(a => a.type === 'solve')
    if (solve && said(solve)) {
      const n = alternativeCount(solve.text ?? '')
      if (n === 0) {
        limit('IM3')
        basis.push({ text: '12번에서 대안 표현이 들리지 않았습니다. IH는 예상하지 못한 복잡한 상황에서도 문제를 해결하는 단계라(OPIc 등급 설명) IM3 위로 올리지 않습니다.', source: 'actfl' })
      } else if (n === 1) {
        limit('IH')
        basis.push({ text: '12번에서 대안 표현이 한 번 들렸습니다. ACTFL AL은 뜻밖의 상황을 적절히 처리하는 단계이고 후기는 대안 두세 개를 권하므로 IH 위로 올리지 않습니다.', source: 'review' })
      } else basis.push({ text: `12번에서 대안 표현이 ${n}번 들렸습니다.`, source: 'review' })
      if (n < SOLVE_GOOD) tips.push('롤플레이 12번은 문제를 먼저 설명하고 대안을 두세 개 제시합니다. How about, Or I could, Would it be possible 같은 표현을 씁니다.')
    }

    const links = answered.length ? answered.reduce((x, a) => x + count(a.text ?? '', LINK), 0) / answered.length : 0
    if (links < 3) {
      limit('IH')
      basis.push({ text: `연결어가 문항당 평균 ${links.toFixed(1)}개입니다. ACTFL AL은 문장을 이어 문단 길이로 말하는 단계라 3개 미만이면 IH 위로 올리지 않습니다.`, source: 'practice' })
      tips.push('because, so, for example, after that, at first 같은 연결어를 섞어 문장을 문단으로 묶습니다. 서론, 본론, 결론 순서로 말하고 IH가 나왔다는 후기가 있습니다.')
    }
    const allWords = words(answered.map(a => a.text ?? '').join(' '))
    const adjectives = new Set(allWords.filter(w => ADJECTIVES.has(w))).size
    if (adjectives < 15) {
      limit('IH')
      basis.push({ text: `서로 다른 묘사 형용사가 ${adjectives}개 들렸습니다. OPIc AL 설명은 다양한 형용사를 쓰는 단계라 15개 미만이면 IH 위로 올리지 않습니다.`, source: 'practice' })
      tips.push('장소와 사람과 감정을 묘사할 형용사를 주제별로 몇 개씩 정해 둡니다. AL은 풍부한 형용사가 중요하다는 후기가 있습니다.')
    }
    const compare = main.filter(a => a.type === 'compare' && said(a))
    if (compare.some(a => count(a.text ?? '', /\b(used to|in the past|back then|these days|nowadays|compared|than|before|anymore|when i was)\b/g) < 2))
      tips.push('비교 문항은 In the past, Nowadays 처럼 시점을 먼저 밝히고 차이를 두세 개 말합니다.')
    if (repeatedShare(allWords) > 0.08) {
      basis.push({ text: '같은 표현이 여러 번 반복됩니다. 외운 답 감점은 후기 의견이 엇갈려 등급에는 반영하지 않습니다.', source: 'review' })
      tips.push('감정 표현과 마무리 문장을 문항마다 바꿔 말합니다. 외운 티가 나면 불리하다는 후기가 많습니다.')
    }
  }

  if (skipped.length) basis.push({ text: `답이 거의 없던 문항: ${skipped.map(n => 'Q' + n).join(', ')}`, source: 'practice' })
  if (skipped.some(n => n === 11 || n === 12)) {
    limit('IM2')
    basis.push({ text: '롤플레이 11번이나 12번을 놓치고 IM2가 나왔다는 후기가 있어 IM2 위로 올리지 않습니다.', source: 'review' })
    tips.push('11번과 12번 롤플레이는 대체할 문항이 없어 건너뛰면 등급이 깎인다는 후기가 많습니다. 짧게라도 답합니다.')
  }
  if (skipped.length >= 6) {
    limit('IL')
    basis.push({ text: `${skipped.length}문항을 넘겼습니다. 짧게 답하고 6문항을 넘겨 IL이 나왔다는 후기가 있어 IL 위로 올리지 않습니다.`, source: 'review' })
  } else if (skipped.length >= 4) {
    limit('IH')
    basis.push({ text: `${skipped.length}문항을 넘겼습니다. 4 ~ 5문항을 넘기고 IH가 나온 후기는 있지만 AL은 2 ~ 3문항 이하라는 후기라 IH 위로 올리지 않습니다.`, source: 'review' })
  } else if (skipped.length && skipped.every(n => n >= 13)) {
    basis.push({ text: '13 ~ 15번만 넘겼습니다. 14번과 15번은 넘기고도 IH가 나왔다는 후기가 많아 등급을 내리지 않습니다.', source: 'review' })
  }
  if (skipped.some(n => n < 11)) tips.push('콤보 문항은 짧게라도 답합니다. 넘긴 문항은 0문장으로 쳐서 발화량이 줄어듭니다.')

  // Two neighbouring grades: the volume grade and the next one up, pushed down under the cap.
  const high = Math.max(1, Math.min(low + 1, cap))
  low = high - 1
  if (!tips.length) tips.push('지금 방식을 유지하면서 돌발 주제와 14번, 15번 사회 이슈 문항을 더 연습합니다.')
  return { low: at(low), high: at(high), method: transcript ? 'transcript' : 'time', basis, tips }
}

/** TOEIC Speaking practice range from the self-rated raw total. ETS keeps the conversion table private. */
export function toeicRange(total: number, max: number): { low: number; high: number } {
  const scaled = Math.round((total / max) * 20) * 10
  const low = Math.max(0, Math.min(190, scaled - 10))
  return { low, high: low + 10 }
}
