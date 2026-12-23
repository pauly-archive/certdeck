import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'

const T = await import('../src/speaking/toeic.ts')
const O = await import('../src/speaking/opic.ts')
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

test('TOEIC Speaking 유형별 시간과 배점이 ETS 안내서와 같습니다', () => {
  const expected = {
    read: [1, 2, 45, [45], 3], picture: [3, 4, 45, [30], 3], respond: [5, 7, 3, [15, 15, 30], 3],
    info: [8, 10, 3, [15, 15, 30], 3], opinion: [11, 11, 45, [60], 5],
  }
  assert.deepEqual(T.TOEIC_PARTS.map(p => p.kind), Object.keys(expected))
  for (const p of T.TOEIC_PARTS) assert.deepEqual([p.first, p.last, p.prep, p.response, p.scale], expected[p.kind], p.kind)
  assert.equal(T.TOEIC_PARTS.find(p => p.kind === 'info').reading, 45)
  assert.equal(T.maxRaw(), 35)
  assert.deepEqual(T.TOEIC_LEVELS.map(l => l.range), ['190~200', '160~180', '130~150', '110~120', '80~100', '60~70', '40~50', '0~30'])
})

test('회차마다 11문항과 진행 단계가 실제 순서를 따릅니다', () => {
  assert.ok(T.TOEIC_SETS.length >= 2)
  for (const set of T.TOEIC_SETS) {
    assert.deepEqual(set.questions.map(q => q.no), range(1, 11), set.id)
    for (const q of set.questions) {
      assert.equal(q.kind, T.partOf(q.no).kind, `${set.id} Q${q.no}`)
      if (q.kind === 'picture') assert.ok(existsSync(new URL('../public/' + q.picture.src, import.meta.url)) && q.picture.alt, q.picture.src)
      else assert.ok(q.text.length > 20, `${set.id} Q${q.no}`)
      if (q.kind !== 'read') assert.ok(q.sample.length > 40, `${set.id} Q${q.no} sample`)
      if (q.kind === 'read') {
        const words = q.text.split(/\s+/).length
        assert.ok(words >= 50 && words <= 90, `${set.id} Q${q.no} ${words} words`)
      }
    }
    assert.ok(set.schedule.rows.length >= 5 && set.schedule.rows.every(r => r.length === set.schedule.head.length))
    const steps = T.toeicSteps(set)
    const timers = phase => steps.filter(s => s.type === 'timer' && s.phase === phase).map(s => [s.q, s.seconds])
    assert.deepEqual(timers('response'), [[1, 45], [2, 45], [3, 30], [4, 30], [5, 15], [6, 15], [7, 30], [8, 15], [9, 15], [10, 30], [11, 60]])
    assert.deepEqual(timers('prep'), [[1, 45], [2, 45], [3, 45], [4, 45], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 45]])
    assert.deepEqual(timers('reading'), [[8, 45]])
    steps.forEach((s, i) => { if (s.type === 'timer' && s.phase === 'response') assert.equal(steps[i - 1].type, 'beep') })
    const asked = steps.filter(s => s.type === 'narrate' && !s.directions && s.q >= 8)
    assert.deepEqual(asked.map(s => [s.q, s.times]), [[8, 1], [8, 1], [9, 1], [10, 2], [11, 1]])
    assert.equal(steps.filter(s => s.type === 'narrate' && s.directions).length, 5)
  }
})

test('지문과 문항은 ETS 안내서 예시를 옮기지 않습니다', () => {
  const text = JSON.stringify(T.TOEIC_SETS) + JSON.stringify(T.TOEIC_PARTS) + JSON.stringify([O.SURVEY, O.UNEXPECTED, O.ROLEPLAYS, O.HOME])
  for (const phrase of ['Blue Valley Inn', 'Lake Mead', 'Canadian marketing firm', 'television viewing', 'starting your own business', 'pay well but does provide', 'A happy guest']) {
    assert.ok(!text.includes(phrase), phrase)
  }
})

test('OPIc 모의고사는 설문 주제로 1차 세션을 만들고 재조정 뒤 15문항을 채웁니다', () => {
  const picks = ['movies', 'park', 'music', 'walking']
  const allowed = new Set(O.surveyTopics(picks).map(t => t.name))
  for (let seed = 1; seed <= 40; seed++) for (const level of range(1, 6)) for (const choice of ['easier', 'same', 'harder']) {
    const rand = O.seeded(seed)
    const first = O.firstSession(picks, level, rand)
    assert.equal(first.length, 7)
    assert.equal(first[0].type, 'intro')
    const a = first.slice(1, 4), b = first.slice(4, 7)
    for (const set of [a, b]) {
      assert.equal(new Set(set.map(x => x.topic)).size, 1)
      assert.ok(allowed.has(set[0].topic), set[0].topic)
      assert.deepEqual(set.map(x => x.type), O.comboTypes(level))
    }
    assert.notEqual(a[0].topic, b[0].topic)
    const lv = O.adjustLevel(level, choice)
    const second = O.secondSession(lv, rand)
    const all = [...first, ...second]
    assert.deepEqual(all.map(x => x.no), range(1, 15))
    assert.deepEqual(all.slice(7, 10).map(x => x.type), O.comboTypes(lv))
    assert.deepEqual(all.slice(10, 13).map(x => x.type), ['ask', 'solve', 'experience'])
    assert.equal(new Set(all.slice(10, 13).map(x => x.topic)).size, 1)
    assert.deepEqual(all.slice(13).map(x => x.type), O.finalTypes(lv))
    assert.notEqual(all[7].topic, all[13].topic)
    assert.equal(new Set(all.map(x => x.text)).size, 15)
    assert.ok(all.every(x => x.text && O.OPIC_TYPES[x.type]))
  }
})

test('OPIc 난이도 재조정은 1단계와 6단계 사이를 지킵니다', () => {
  assert.equal(O.adjustLevel(6, 'harder'), 6)
  assert.equal(O.adjustLevel(1, 'easier'), 1)
  assert.equal(O.adjustLevel(4, 'harder'), 5)
  assert.equal(O.adjustLevel(4, 'same'), 4)
  assert.deepEqual(O.LEVELS.map(l => l.level), range(1, 6))
  assert.deepEqual(O.comboTypes(5), ['describe', 'past', 'compare'])
  assert.deepEqual(O.finalTypes(2), ['describe', 'habit'])
})

test('OPIc 주제와 롤플레이마다 필요한 질문이 모두 있습니다', () => {
  for (const t of [O.HOME, ...O.SURVEY]) for (const k of ['describe', 'habit', 'past', 'compare']) assert.ok(/[?.]$/.test(t[k]), `${t.id} ${k}`)
  for (const t of O.UNEXPECTED) for (const k of ['describe', 'habit', 'past', 'compare', 'issue']) assert.ok(/[?.]$/.test(t[k]), `${t.id} ${k}`)
  for (const r of O.ROLEPLAYS) for (const k of ['ask', 'solve', 'experience']) assert.ok(/[?.]$/.test(r[k]), `${r.id} ${k}`)
  const ids = [O.HOME, ...O.SURVEY, ...O.UNEXPECTED, ...O.ROLEPLAYS].map(t => t.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(O.SURVEY.length >= O.MIN_SURVEY + 2)
})

test('모의고사 화면 문구에 가운데점과 이모지를 쓰지 않습니다', () => {
  for (const f of ['src/speaking/toeic.ts', 'src/speaking/opic.ts', 'src/speaking/media.ts', 'src/views/Speaking.tsx', 'src/views/ToeicMock.tsx', 'src/views/OpicMock.tsx', 'src/views/ClipPlayer.tsx', 'src/views/speaking.css']) {
    const text = readFileSync(new URL('../' + f, import.meta.url), 'utf8')
    assert.ok(!text.includes('\u00b7'), f)
    assert.ok(!/\p{Extended_Pictographic}/u.test(text), f)
  }
})
