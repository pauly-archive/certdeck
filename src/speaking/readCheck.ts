// 소리 내어 읽기의 발음 확인. 지문과 음성 인식 결과를 단어 단위 최장 공통 부분열(LCS)로 맞춰
// 인식되지 않은 지문 단어와 지문에 없는 덧붙은 단어를 찾습니다. 발음 점수가 아니라 인식 결과 비교입니다.

const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const TENS: Record<string, string> = { 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety', 100: 'hundred' }
/** 인식기가 줄여 쓰거나 풀어 쓰는 말을 같은 꼴로 맞춥니다. 양쪽에 똑같이 적용합니다. */
const CONTRACTIONS: [RegExp, string][] = [
  [/\b(it|that|there|here|what|who|he|she)'s\b/g, '$1 is'], [/\blet's\b/g, 'let us'], [/\bcan't\b/g, 'can not'], [/\bwon't\b/g, 'will not'],
  [/\bcannot\b/g, 'can not'], [/n't\b/g, ' not'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/\bi'm\b/g, 'i am'], [/'d\b/g, ' would'],
]

/** 비교용 단어 꼴: 소문자, 앞뒤 문장 부호 없음, a.m. 같은 점 없음, 작은 숫자는 영어 단어 */
export function normWord(w: string): string {
  const t = w.toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '').replace(/\./g, '').replace(/^'+|'+$/g, '')
  if (/^\d+$/.test(t)) { const n = Number(t); return SMALL[n] ?? TENS[n] ?? t }
  return t
}

function parts(piece: string): string[] {
  let t = piece.toLowerCase().replace(/[\u2018\u2019`]/g, "'")
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to)
  return t.split(/[\s\-\u2013\u2014/:]+/).map(normWord).filter(Boolean)
}

export interface ReadToken { text: string; hit: boolean }
export interface ReadCheck { tokens: ReadToken[]; missed: string[]; extra: string[]; hits: number; total: number; ratio: number }

/** 지문(passage)과 인식한 글(heard)을 맞춥니다. 지문 단어는 그 조각이 모두 맞으면 인식된 것으로 봅니다. */
export function checkReading(passage: string, heard: string): ReadCheck {
  const pieces = passage.split(/\s+/).filter(Boolean)
  const p: { word: string; piece: number }[] = []
  pieces.forEach((piece, i) => parts(piece).forEach(word => p.push({ word, piece: i })))
  const hPieces = heard.split(/\s+/).filter(Boolean)
  const h: { word: string; piece: number }[] = []
  hPieces.forEach((piece, i) => parts(piece).forEach(word => h.push({ word, piece: i })))
  const n = p.length, m = h.length
  // LCS 표. 지문은 길어야 100단어 안팎이라 n*m 표로 충분합니다.
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = p[i].word === h[j].word ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const pHit = new Array<boolean>(n).fill(false), hHit = new Array<boolean>(m).fill(false)
  for (let i = 0, j = 0; i < n && j < m;) {
    if (p[i].word === h[j].word) { pHit[i] = hHit[j] = true; i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  const pieceHit = pieces.map((_, k) => p.every((x, i) => x.piece !== k || pHit[i]))
  const counted = pieces.map((_, k) => p.some(x => x.piece === k))
  const tokens = pieces.map((text, k) => ({ text, hit: !counted[k] || pieceHit[k] }))
  const total = counted.filter(Boolean).length
  const hits = pieces.filter((_, k) => counted[k] && pieceHit[k]).length
  const uniq = (list: string[]) => [...new Set(list)]
  return {
    tokens, hits, total,
    ratio: total ? Math.round(hits / total * 100) : 0,
    missed: uniq(pieces.filter((_, k) => counted[k] && !pieceHit[k]).map(x => x.replace(/^[^\w']+|[^\w']+$/g, ''))),
    extra: uniq(h.filter((_, j) => !hHit[j]).map(x => x.word)),
  }
}

/** 문장 읽기 연습에 쓸 문장. 이 앱이 새로 쓴 TOEIC 소리 내어 읽기 지문을 문장으로 나눕니다. */
export function readingSentences(passages: string[]): string[] {
  return passages.flatMap(t => t.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 4)
}
