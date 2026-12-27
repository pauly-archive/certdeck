import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BUILTIN_BANK as bank, seeded, surveySelections, surveyTopics, firstSession, secondSession, adjustLevel, supplementBank } from '../src/speaking/opic.ts'
import { drillPool, drillSet } from '../src/speaking/drill.ts'
import { ACTIVITIES } from '../src/speaking/survey.ts'

const picks = surveySelections({ job: 'employee', student: 'yes', course: 'language', residence: 'dorm', activities: ['movies', 'park', 'cooking-show', 'performance', 'museum', 'golf', 'swimming'] })
const kind = new Map(bank.topics.map(t => [t.id, t.kind]))
const mock = (options, seed, level = 4, choice = 'same', source = bank) => {
  const rand = seeded(seed)
  const first = firstSession(source, picks, level, rand, options)
  return [...first, ...secondSession(source, picks, first, adjustLevel(level, choice), rand, options)]
}

test('네 부분의 설문을 반영하고 선택하지 않은 활동과 해당 없음은 제외합니다', () => {
  const ids = surveyTopics(bank, picks).map(t => t.id)
  for (const id of ['profile-employee', 'profile-yes', 'profile-language', 'profile-dorm', 'pick:performance', 'pick:cooking-show']) assert.ok(ids.includes(id), id)
  for (const id of ['profile-owner', 'cooking', 'concerts', 'profile-family']) assert.ok(!ids.includes(id), id)
  assert.deepEqual(surveySelections({ job: 'none', student: 'no', course: 'none5', residence: 'alone', activities: ['no-sport'] }), ['alone'])
  for (const { id } of ACTIVITIES.flatMap(g => g.options).filter(o => o.id !== 'no-sport')) {
    const topics = surveyTopics(bank, [id])
    assert.equal(topics.length, 1, id)
    for (const k of ['describe', 'habit', 'past', 'compare']) assert.ok(topics[0].questions[k].length >= 2, id + k)
  }
})

test('난이도 재조정 후에도 집중 주제와 돌발 위치 및 개수를 지킵니다', () => {
  for (const mix of ['balanced', 'shuffle', 'intensive']) {
    const positions = new Set()
    for (let seed = 1; seed <= 50; seed++) for (let level = 1; level <= 6; level++) for (const change of ['easier', 'same', 'harder']) {
      const items = mock({ mix, focus: 'profile-language' }, seed, level, change)
      assert.deepEqual(items.map(q => q.no), Array.from({ length: 15 }, (_, i) => i + 1))
      const starts = [items[1], items[4], items[7]]
      const surprise = starts.filter(q => kind.get(q.topicId) === 'unexpected')
      assert.equal(surprise.length, mix === 'intensive' ? 2 : 1)
      for (const q of surprise) positions.add(q.no)
      assert.equal(starts.find(q => kind.get(q.topicId) === 'survey').topicId, 'profile-language')
      assert.equal(new Set([...starts, items[13]].map(q => q.topicId)).size, 4)
      assert.equal(new Set(items.map(q => q.text)).size, 15)
      assert.equal(kind.get(items[13].topicId), 'unexpected')
      assert.deepEqual(items.slice(10, 13).map(q => q.type), ['ask', 'solve', 'experience'])
    }
    assert.deepEqual([...positions].sort(), mix === 'balanced' ? [5, 8] : [2, 5, 8])
  }
})

test('직전 주제를 피하고 적은 문항을 받으면 기본 묶음에서 보충합니다', () => {
  const previous = mock({ mix: 'shuffle' }, 83).slice(1).map(q => q.topicId)
  assert.ok(mock({ mix: 'shuffle', recent: previous }, 83).slice(1).every(q => !previous.includes(q.topicId)))
  const small = { source: 'private', topics: bank.topics.filter(t => t.kind === 'unexpected').slice(0, 1), roleplays: bank.roleplays.slice(0, 1), refs: [] }
  const merged = supplementBank(small)
  assert.equal(merged.topics.length, bank.topics.length)
  assert.equal(merged.roleplays.length, bank.roleplays.length)
  assert.equal(small.topics.length, 1)
  assert.equal(new Set(mock({ mix: 'intensive' }, 55, 6, 'same', small).map(q => q.text)).size, 15)
})

test('유형별 말하기는 조건을 지키고 중복이나 빈 문항 없이 가능한 수만 냅니다', () => {
  const all = ['survey', 'unexpected', 'roleplay'].flatMap(scope => drillPool(bank, scope))
  assert.deepEqual(['survey', 'unexpected', 'roleplay'].map(scope => drillPool(bank, scope).length), [660, 170, 36])
  assert.equal(bank.topics.filter(t => t.kind === 'survey').length, 81)
  assert.equal(bank.topics.filter(t => t.kind === 'unexpected').length, 17)
  assert.equal(bank.roleplays.length, 12)
  assert.ok(all.every(q => q.text.trim() && !q.text.includes('undefined')))
  assert.equal(new Set(all.map(q => q.text)).size, all.length)
  const pool = drillPool(bank, 'unexpected').filter(q => q.type === 'compare')
  const first = drillSet(pool, 5, seeded(13))
  const second = drillSet(pool, 5, seeded(13), first.map(q => q.text))
  assert.ok(first.every(q => kind.get(q.topicId) === 'unexpected' && q.type === 'compare'))
  assert.equal(new Set([...first, ...second].map(q => q.topicId)).size, 10)
  assert.deepEqual(drillSet([], 3, seeded(1)), [])
  assert.equal(drillSet([pool[0], pool[0]], 10, seeded(1)).length, 1)
})
