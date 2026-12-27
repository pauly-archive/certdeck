import type { BankType, OpicBank, OpicItem } from './opic.ts'

export type Scope = 'survey' | 'unexpected' | 'roleplay'
export type Prompt = Omit<OpicItem, 'no'>

export function drillPool(bank: OpicBank, scope: Scope): Prompt[] {
  if (scope === 'roleplay') return bank.roleplays.flatMap(r =>
    (['ask', 'solve', 'experience'] as const).map(type => ({ type, text: r[type], topic: r.name, topicId: 'rp:' + r.id })))
  return bank.topics.filter(t => t.kind === scope).flatMap(t =>
    (['describe', 'habit', 'past', 'compare', 'issue'] as BankType[]).flatMap(type =>
      (t.questions[type] ?? []).map(text => ({ type, text, topic: t.name, topicId: t.id }))))
}

// Rotate topics and question types before repeating either. Never repeat text in a batch.
export function drillSet(pool: Prompt[], size: number, rand: () => number, previous: string[] = []): OpicItem[] {
  const items: OpicItem[] = []
  const seen = new Set(previous)
  const previousTopics = new Set(pool.filter(q => seen.has(q.text)).map(q => q.topicId))
  const topics = new Set<string>()
  const types = new Set<string>()
  let left = [...new Map(pool.map(q => [q.text, q])).values()]
  while (items.length < size && left.length) {
    const fresh = left.filter(q => !seen.has(q.text))
    const candidates = fresh.length ? fresh : left
    const other = candidates.filter(q => !topics.has(q.topicId))
    const unused = other.filter(q => !previousTopics.has(q.topicId))
    const group = unused.length ? unused : other.length ? other : candidates
    const varied = group.filter(q => !types.has(q.type))
    const choices = varied.length ? varied : group
    const chosen = choices[Math.floor(rand() * choices.length)]
    items.push({ ...chosen, no: items.length + 1 })
    topics.add(chosen.topicId)
    types.add(chosen.type)
    left = left.filter(q => q.text !== chosen.text)
  }
  return items
}
