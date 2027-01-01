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
  prompt?: string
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

// Count distinct predicate-bearing units, including unpunctuated speech.
const VERBS = new Set(('walk run play enjoy visit cook travel ride listen see watch eat drink buy take start end stay remember prefer ' +
  'meet spend use bring make find keep help change call ask study drive swim plan learn pay talk open close cost look sound ' +
  'seem try carry sit relax wait order arrive happen move stop share choose leave catch return miss save offer serve sell ' +
  'provide read write tell believe understand know mean hope suggest recommend give wear dance sing sleep build turn put').split(' '))
const ERROR = /\b(i (?:is|are|has|goes|does)|(?:we|they|you) (?:is|was|has|does|goes)|(?:he|she|it) (?:are|have|do|go|like|want|work)|(?:did|didn't|can|will|to) (?:went|saw|ate|took|bought|played)|(?:am|is|are|was|were) (?:go|went|play|eat|visit))\b/
const AUX = /^(?:am|is|are|was|were|do|does|did|can|could|will|would|should|have|has|had)$/

function units(text: string) {
  const parts = norm(text).replace(/\b(um+|uh+|er+)\b/g, ' ').trim()
    .split(/[.!?]+|(?<!\b(?:can|could|would|should|will|may|is|are|do|did|does))\s+(?=(?:i|we|they|he|she|it|there(?=\s+(?:is|are|was|were))|that(?=\s+(?:is|was)))\b)/)
    .map(part => part.replace(/(?:\s+(?:and|but|so|because|then|after that|finally))+\s*$/, ''))
    .map(part => words(part).join(' ')).filter(part => part && !/^(at first|then|finally|after that|so|well|and|but|because)$/.test(part))
  const complete = new Set<string>()
  let errors = 0
  for (const part of parts) {
    const w = part.split(' ')
    if (ERROR.test(part) || /\b(?:did|didn't|does|doesn't|can|could|will|should) (?:goes|likes|wants|works|has|was|were|made|got|had|visited)\b/.test(part)) {
      errors++
      continue
    }
    if (w.length < 2 || /\b(?:to|the|a|an|because|with|my|in|at|for|of|and|but|or|very|really|can|would)$/.test(part)) continue
    const question = questionCount(part) && w.length >= 3
    const verb = w.findIndex((v, i) => i > 0 && i < 8 && (PRESENT.has(v) || IRREGULAR.has(v) ||
      AUX.test(v) || VERBS.has(v.replace(/s$/, '')) || /^[a-z]{3,}ed$/.test(v)))
    if (question || /^(i'm|we're|it's|he's|she's|they're|there's|that's) /.test(part) ||
        (verb > 0 && (!AUX.test(w[verb]) || verb < w.length - 1))) complete.add(part)
  }
  return { clauses: [...complete], n: complete.size, errors, total: Math.max(1, parts.length) }
}

export function sentences(text: string): number {
  return units(text).n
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

const GENERIC = new Set(('what when where which describe tell about your yours usually often like most favorite favourite please ' +
  'that this there have does with from were give some would could people think time remember experience happened explain ' +
  'details detail much many first last past these days specific typical talk things more different made make feel near place around visit').split(' '))
function keywords(text: string) {
  return words(text).filter(w => (w.length >= 4 || ['gym', 'bus', 'car', 'dog', 'cat', 'job', 'art', 'pet'].includes(w)) && !GENERIC.has(w)).map(w => w.replace(/s$/, ''))
}

function quality(a: Answer) {
  const text = a.text ?? ''
  const { clauses, errors, total } = units(text)
  const prompt = words(a.prompt ?? '').join(' ')
  const evidence = clauses.filter(c => c !== prompt)
  const n = evidence.length
  const usable = evidence.join(' ')
  const w = words(text)
  const topic = keywords(a.prompt ?? '')
  const vocabulary = new Set(keywords(usable))
  const unmatched = topic.length > 0 && !topic.some(k => vocabulary.has(k))
  const isolated = unmatched && topic.some(k => keywords(text).includes(k))
  const comparison = /\b(than|unlike|compared (?:to|with)|whereas|in contrast|on the other hand)\b/.test(usable) ||
    (n >= 2 && (/\b(while|but|however)\b/.test(norm(text)) ||
      (/\b(now|nowadays|these days|today)\b/.test(norm(text)) &&
        (/\b(used to|before|back then|in the past)\b/.test(norm(text)) || tenses(usable).past > 0))))
  const explanation = n >= 2 && /\b(because|since|so that|as a result|for example|for instance|leads? to|causes?|affects?|means|reason|therefore|due to|that's why)\b/.test(norm(text))
  const task = a.type === 'ask' ? questionCount(text) >= ASK_MIN :
    a.type === 'solve' ? alternativeCount(text) > 0 :
    a.type === 'past' || a.type === 'experience' ? staysPast(text) :
    a.type === 'compare' ? comparison :
    a.type === 'issue' ? explanation : true
  const clarity = Math.min(1, vocabulary.size / 18) * (linkCount(text) ? 1 : 0.65)
  const development = Math.min(1, n / 7)
  const integrity = n / total * (1 - 0.8 * errors / total)
  const score = (45 * integrity + (25 * clarity + 30 * development) * Math.sqrt(integrity)) *
    Math.min(1, n / 3) * (1 - repeatedShare(w)) * (task ? 1 : 0.65) * (unmatched ? 0.48 : 1)
  return { no: a.no, score, type: a.type, task, unmatched, isolated, errors, n }
}

function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function estimate(answers: Answer[]): Estimate | null {
  const eligible = answers.filter(a => a.type !== 'intro' && a.no >= 2 && a.no <= 15)
  const main = [...new Map(eligible.map(a => [a.no, a])).values()]
  const basis: Basis[] = []
  const tips: string[] = []
  let cap = g('AL')
  const limit = (grade: Grade) => { cap = Math.min(cap, g(grade)) }
  const said = (a: Answer) => saidEnough(a, true)
  const done = new Set(main.map(a => a.no))
  const missing = Array.from({ length: 14 }, (_, i) => i + 2).filter(n => !done.has(n))
  const skipped = [...main.filter(a => !said(a)).map(a => a.no), ...missing].sort((a, b) => a - b)
  const secs = Math.round(median(main.filter(said).map(a => a.seconds)))
  const results = main.filter(said).map(quality)
  if (results.length < 4 || main.filter(a => a.seconds >= 8 && !words(a.text ?? "").length).length >= 7) return null
  // 실제 OPIc 은 문항 점수를 더하거나 평균 내지 않고, 답한 표본 전체에서 꾸준히 유지한 수준(floor)과
  // 무너지는 수준(ceiling)을 찾아 종합 판정합니다(ACTFL OPI Familiarization Guide 2024).
  // 그래서 넘긴 문항을 0점으로 평균에 넣지 않고, 답한 문항의 수준 분포로 범위를 정합니다.
  const levelOf = (x: number) => [6, 16, 30, 45, 62, 76, 90].filter(t => x >= t).length
  const levels = results.map(r => levelOf(r.score)).sort((a, b) => a - b)
  const pick = (q: number) => levels[Math.min(levels.length - 1, Math.floor(q * (levels.length - 1) + 0.5))]
  const floor = pick(0.3), ceiling = pick(0.7)
  let low = floor
  basis.push({ text: `답한 ${results.length}문항을 하나씩 수준으로 바꿔 보면 ${levels.map(at).join(', ')}입니다. 실제 시험처럼 평균을 내지 않고, 대부분의 답에서 유지한 수준을 아래쪽(${at(floor)}), 답이 무너지기 시작하는 수준을 위쪽(${at(ceiling)})으로 봅니다.`, source: 'actfl' })
  {
    const misses = results.filter(r => r.unmatched).length
    const errors = results.filter(r => r.errors).length
    basis.push({ text: `14문항 중 답변 ${results.length}개, 기본 문법 오류가 의심되는 답변 ${errors}개, 질문과 공통 핵심어를 찾지 못한 답변 ${misses}개입니다. 완성된 절과 과제 수행, 설명의 구체성, 반복을 함께 봅니다.`, source: 'practice' })
    for (const [label, rows] of [
      ['두 대상이나 시점의 차이를 확인하기 어려운 문항', results.filter(r => r.type === 'compare' && !r.task)],
      ['이유나 영향, 예시를 확인하기 어려운 문항', results.filter(r => r.type === 'issue' && !r.task)],
      ['기본 동사 형태나 주어와 동사의 일치를 확인할 문항', results.filter(r => r.errors)],
      ['주제어가 불완전한 구절이나 질문 반복에서만 감지된 문항', results.filter(r => r.isolated)],
      ['완성된 절이 세 개 미만인 문항', results.filter(r => r.n < 3)],
    ] as const) {
      if (rows.length) basis.push({ text: label + '은 ' + rows.map(r => 'Q' + r.no).join(', ') + '입니다.', source: 'practice' })
    }
    if (misses) tips.push('첫 문장에서 질문의 주제를 직접 언급하고 관련 경험을 덧붙입니다. 다른 표현으로 같은 뜻을 말하면 인식하지 못할 수 있습니다.')
    if (errors || results.some(r => r.n < 3)) tips.push('주어에 맞는 동사와 시제를 확인하고 한 가지 생각을 끝까지 말한 뒤 이유를 설명합니다.')
  }
  if (secs > 120) tips.push(`답변 시간 중앙값이 ${secs}초입니다. 연습 때보다 시험장에서 더 길어진다는 후기가 있어 1분 30초 안에 끊는 연습을 합니다.`)

  {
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
    if (results.some(r => r.type === 'compare' && !r.task))
      tips.push('두 대상을 같은 기준으로 비교합니다. 예를 들어 비용이나 이동 시간이 어떻게 다른지 말합니다.')
    if (results.some(r => r.type === 'issue' && !r.task))
      tips.push('의견을 말한 뒤 왜 그런지 설명하고 구체적인 사례나 영향을 덧붙입니다.')
    if (repeatedShare(allWords) > 0.08) {
      basis.push({ text: '같은 표현이 반복됩니다. 한 답변 안의 반복은 전달력 평가에 반영합니다.', source: 'practice' })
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
  }
  if (skipped.length) tips.push('넘긴 문항은 평균을 깎지는 않지만 판단할 표본이 줄어듭니다. 많이 넘기면 낮은 등급이 나왔다는 후기가 있으니, 모르는 주제라도 비슷한 경험으로 바꿔 짧게 답합니다.')

  const high = Math.max(1, Math.min(Math.max(low + 1, Math.min(ceiling, low + 2)), cap))
  low = Math.min(low, high - 1)
  if (!tips.length) tips.push('지금 방식을 유지하면서 돌발 주제와 14번, 15번 사회 이슈 문항을 더 연습합니다.')
  return { low: at(low), high: at(high), method: 'transcript', basis, tips }
}

/** TOEIC Speaking practice range from the self-rated raw total. ETS keeps the conversion table private. */
export function toeicRange(total: number, max: number): { low: number; high: number } {
  const scaled = Math.round((total / max) * 20) * 10
  const low = Math.max(0, Math.min(190, scaled - 10))
  return { low, high: low + 10 }
}

/* ---------- 문항별 피드백 (돌아보기와 기록 보기에서 씀) ---------- */

export type Verdict = 'good' | 'fair' | 'weak' | 'none'
export interface AnswerFeedback {
  no: number
  verdict: Verdict
  /** 0 ~ 100. 예상 등급 계산과 같은 점수 */
  score: number
  stats: { words: number; clauses: number; fillers: number; fillerShare: number; restarts: number; wps: number; broken: number }
  good: string[]
  fix: string[]
}

const FILLER = /\b(um+|uh+|umm+|er+|ah+|oh|hmm+|sorry|you know|i mean|like)\b/g
const TASK_TEXT: Partial<Record<OpicType, { ok: string; miss: string }>> = {
  describe: { ok: '묘사할 대상을 직접 언급했습니다.', miss: '무엇을 묘사하는지 첫 문장에서 직접 말합니다. 예: My neighborhood is quiet and green.' },
  habit: { ok: '현재 습관으로 말했습니다.', miss: '언제, 누구와, 무엇을 하는지 현재 시제로 말합니다.' },
  past: { ok: '과거 시제를 유지했습니다.', miss: '과거 경험은 went, was, -ed 처럼 과거 시제로 끝까지 말합니다.' },
  experience: { ok: '과거 시제로 경험을 말했습니다.', miss: '13번 관련 경험은 과거 시제로 언제, 무슨 일이, 어떻게 해결했는지 순서대로 말합니다.' },
  compare: { ok: '두 대상이나 시점을 비교했습니다.', miss: '두 대상을 같은 기준으로 나란히 말합니다. 예: In the past ..., but now ... / A is cheaper than B.' },
  issue: { ok: '이유나 영향을 설명했습니다.', miss: '걱정하는 점을 한 문장으로 말한 뒤 because 로 이유를, for example 로 사례를 붙입니다.' },
  ask: { ok: '질문을 여러 개 했습니다.', miss: '서로 다른 의문문을 서너 개 합니다. 예: When does it start? How much is a ticket? Is there a student discount?' },
  solve: { ok: '대안을 제시했습니다.', miss: '문제를 설명한 뒤 대안을 두세 개 냅니다. 예: Could I change it to tomorrow? Or could I get a refund?' },
}

/** 한 문항의 인식 글을 기준대로 살펴 잘한 점과 고칠 점을 냅니다. 인식 글이 없으면 미응답으로 봅니다. */
export function answerFeedback(a: Answer): AnswerFeedback {
  const text = a.text ?? ''
  const w = words(text)
  const fillers = count(text, FILLER)
  const restarts = (norm(text).match(/\b(\w+)(?:[\s,.]+\1\b)+/g) ?? []).length
  // 인식기가 찍은 마침표 앞이 관사, 전치사, 접속사로 끝나면 문장이 중간에 끊긴 것으로 봅니다.
  const broken = norm(text).split(/[.?!]+/).map(x => x.trim()).filter(x => /\b(?:the|a|an|to|in|of|for|with|and|or|but|so|that|my|on|at|is|are|was)$/.test(x)).length
  const stats = { words: w.length, clauses: 0, fillers, fillerShare: w.length ? fillers / w.length : 0, restarts, wps: a.seconds ? w.length / a.seconds : 0, broken }
  if (!saidEnough(a, true)) {
    return { no: a.no, verdict: 'none', score: 0, stats, good: [],
      fix: [a.no === 1 ? '자기소개는 채점에 들어가지 않지만 이름, 하는 일, 관심사를 서너 문장으로 말하며 긴장을 풉니다.' :
        a.type === 'ask' || a.type === 'solve' ? '롤플레이는 대체 문항이 없어 건너뛰면 등급이 깎인다는 후기가 많습니다. 한두 문장이라도 답합니다.' :
        '넘긴 문항은 판단할 표본에서 빠집니다. 모르는 주제라도 비슷한 경험으로 바꿔 세 문장 이상 말하면 수준을 보여 줄 기회가 됩니다.'] }
  }
  const q = quality(a)
  stats.clauses = q.n
  const good: string[] = []
  const fix: string[] = []
  const t = TASK_TEXT[a.type]
  if (a.type === 'intro') { /* 자기소개는 주제어를 보지 않습니다 */ }
  else if (q.unmatched) fix.push('질문의 핵심어가 답에 들리지 않았습니다. 질문에 나온 주제 단어를 첫 문장에 넣고 그 주제로만 이어 갑니다.')
  else good.push('질문의 주제와 같은 단어로 답했습니다.')
  if (a.type === 'ask') {
    const n = questionCount(text)
    if (n >= ASK_GOOD) good.push(`질문 표현이 ${n}번 들렸습니다.`)
    else fix.push(`질문 표현이 ${n}번 들렸습니다. ${t!.miss}`)
  } else if (a.type === 'solve') {
    const n = alternativeCount(text)
    if (n >= SOLVE_GOOD) good.push(`대안 표현이 ${n}번 들렸습니다.`)
    else fix.push(`대안 표현이 ${n}번 들렸습니다. ${t!.miss}`)
  } else if (t && !(q.unmatched && (a.type === 'describe' || a.type === 'habit'))) (q.task ? good : fix).push(q.task ? t.ok : t.miss)
  if (q.n >= 6 && broken <= 2) good.push(`주어와 동사를 갖춘 문장이 ${q.n}개입니다.`)
  else if (q.n < 3) fix.push(`주어와 동사가 갖춰진 문장이 ${q.n}개뿐입니다. 한 생각을 I think ... because ... 처럼 끝까지 말합니다.`)
  else if (q.n < 6) fix.push(`완성된 문장이 ${q.n}개입니다. 예시나 느낌을 한두 문장 더 붙이면 문단이 됩니다.`)
  if (broken >= 3) fix.push(`문장이 the, and, to 같은 말에서 끊긴 곳이 ${broken}군데입니다. 짧아도 주어, 동사, 목적어를 갖춘 문장으로 끝맺습니다.`)
  if (q.errors) fix.push(`주어와 동사가 맞지 않는 곳이 ${q.errors}군데 의심됩니다. 예: it has been → it is, I went to ... and saw ...`)
  if (stats.fillerShare >= 0.08) fix.push(`uh, umm, sorry 같은 말이 ${fillers}번(${Math.round(stats.fillerShare * 100)}%) 들렸습니다. 막히면 Let me think, Well 처럼 짧게 잇고 바로 주제로 돌아옵니다.`)
  if (restarts >= 2) fix.push(`같은 단어를 되풀이하며 다시 시작한 곳이 ${restarts}군데입니다. 문장을 짧게 끊어도 괜찮으니 한 번에 말합니다.`)
  const links = linkCount(text)
  if (links >= 3) good.push(`연결어를 ${links}번 써서 문장을 이었습니다.`)
  else fix.push('because, so, for example, after that 같은 연결어로 문장을 이어 문단으로 만듭니다.')
  if (a.type === 'describe') {
    const adj = new Set(w.filter(x => ADJECTIVES.has(x))).size
    if (adj >= 4) good.push(`묘사 형용사를 ${adj}가지 썼습니다.`)
    else fix.push(`묘사 형용사가 ${adj}가지입니다. 크기, 분위기, 느낌을 나타내는 말을 서너 가지 더합니다.`)
  }
  if (a.seconds >= 30 && stats.wps < 0.9) fix.push(`1초에 약 ${stats.wps.toFixed(1)}단어로 멈춤이 깁니다. 같은 답을 소리 내어 두세 번 다시 말해 보며 속도를 붙입니다.`)
  const verdict: Verdict = q.score >= 60 && !q.unmatched && q.task && broken < 3 ? 'good' : q.score >= 30 && !q.unmatched ? 'fair' : 'weak'
  return { no: a.no, verdict, score: Math.round(q.score), stats, good, fix }
}
