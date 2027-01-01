import type { Answer } from './estimate.ts'
import type { OpicType } from './opic.ts'

/** 돌아보기 화면을 복사한 글에서 문항을 다시 읽습니다. 형식이 다르면 null 을 돌려주고 원문을 그대로 보여 줍니다. */
export interface ParsedItem extends Answer {
  section: string
  topic: string
  label: string
  prompt: string
  answered: boolean
}
export interface ParsedReview {
  level: string
  saved: string | null
  items: ParsedItem[]
}

const TYPES: [string, OpicType][] = [
  ['자기소개', 'intro'], ['과거 경험', 'past'], ['관련 경험', 'experience'], ['사회 이슈', 'issue'],
  ['질문하기', 'ask'], ['문제 해결', 'solve'], ['묘사', 'describe'], ['습관', 'habit'], ['비교', 'compare'],
]
const TYPE_LABEL: Record<OpicType, string> = {
  intro: '자기소개', describe: '묘사', habit: '습관', past: '과거 경험', compare: '비교',
  issue: '사회 이슈', ask: '질문하기', solve: '문제 해결', experience: '관련 경험',
}

export function parseReviewText(raw: string): ParsedReview | null {
  const lines = raw.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean)
  const level = lines.find(l => /^난이도 \d단계/.test(l)) ?? ''
  const grade = raw.match(/예상 등급\s*\n?\s*((?:NL|NM|NH|IL|IM1|IM2|IM3|IH|AL)(?:\s*~\s*(?:NL|NM|NH|IL|IM1|IM2|IM3|IH|AL))?)/)
  const items: ParsedItem[] = []
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^Q(\d{1,2})\s+(.+)$/)
    if (!head) continue
    const no = Number(head[1])
    const rest = head[2]
    const found = TYPES.find(([k]) => rest.includes(k))
    if (!found) continue
    const [key, type] = found
    const at = rest.indexOf(key)
    const section = rest.slice(0, at).trim()
    const topic = rest.slice(at + key.length).trim()
    const metric = lines[i + 1]?.match(/^(\d+)초/)
    if (!metric) continue
    const prompt = lines[i + 2] ?? ''
    const body: string[] = []
    let j = i + 3
    for (; j < lines.length && !/^Q\d{1,2}\s/.test(lines[j]) && !/^날짜\s/.test(lines[j]); j++) body.push(lines[j])
    const text = body.join(' ')
    const answered = !!text && text !== '미응답'
    items.push({ no, type, section, topic, label: TYPE_LABEL[type], prompt, seconds: Number(metric[1]), text: answered ? text : '', answered })
    i = j - 1
  }
  if (items.length < 3) return null
  return { level, saved: grade ? grade[1].replace(/\s+/g, ' ') : null, items }
}
