import assert from 'node:assert/strict'
import { test } from 'node:test'

// 말하기 연습 기능(롤플레이 연습 등)의 계산과 기록 형식 검사.
const O = await import('../src/speaking/opic.ts')
const E = await import('../src/speaking/estimate.ts')
const RP = await import('../src/speaking/roleplay.ts')
const R = await import('../src/speaking/results.ts')

const base = 'at first i called the office because i wanted to check the details and so i explained my situation to the staff'
const askText = base + ' do you have any seats left? how much is it? is there parking? what time does it start?'
const solveText = base + ' how about tomorrow? or i could pay more. would it be possible to change the date?'
const pastText = 'last year i went to a concert and the tickets were wrong so i called the office and they changed them and i was relieved'
const presentText = 'i usually go to concerts and i like it and i think it is fun and i want to go again because it is nice'
const answer = (no, type, text, seconds = 50) => ({ no, type, text, seconds })

test('롤플레이 세트는 11, 12, 13번 세 문항이고 모의고사와 같은 세트 고르기를 씁니다', () => {
  const role = O.BUILTIN_BANK.roleplays[0]
  const items = O.roleplayItems(role)
  assert.deepEqual(items.map(x => [x.no, x.type]), [[11, 'ask'], [12, 'solve'], [13, 'experience']])
  assert.ok(items.every(x => x.topicId === 'rp:' + role.id && x.text === role[x.type]))
  const first = O.firstSession(O.BUILTIN_BANK, ['family', 'movies'], 4, O.seeded(9))
  const second = O.secondSession(O.BUILTIN_BANK, ['family', 'movies'], first, 4, O.seeded(9))
  assert.deepEqual(second.slice(3, 6).map(x => x.type), ['ask', 'solve', 'experience'])
  assert.ok(O.BUILTIN_BANK.roleplays.includes(O.pickRoleplay(O.BUILTIN_BANK, O.seeded(3))))
})

test('롤플레이 근거는 전체 등급 없이 질문 수, 대안 수, 과거 시제만 출처와 함께 봅니다', () => {
  const good = RP.roleplayCheck([answer(11, 'ask', askText), answer(12, 'solve', solveText), answer(13, 'experience', pastText)])
  assert.equal(good.method, 'transcript')
  assert.equal(good.answered, 3)
  assert.equal(good.asks, E.questionCount(askText))
  assert.ok(good.asks >= E.ASK_GOOD)
  assert.equal(good.options, E.alternativeCount(solveText))
  assert.ok(good.options >= E.SOLVE_GOOD)
  assert.equal(good.past, true)
  assert.ok(!('low' in good) && !('high' in good), '전체 등급을 내지 않습니다')
  assert.ok(good.basis.every(b => ['actfl', 'review', 'practice'].includes(b.source)))
  assert.equal(good.tips.length, 1)
  const weak = RP.roleplayCheck([answer(11, 'ask', base + ' do you have seats?'), answer(12, 'solve', base), answer(13, 'experience', presentText)])
  assert.equal(weak.asks, 1)
  assert.equal(weak.options, 0)
  assert.equal(weak.past, false)
  assert.ok(weak.basis.filter(b => b.source === 'actfl').length >= 3, '11번 1개, 12번 0개, 13번 현재 시제는 ACTFL 근거입니다')
  assert.ok(weak.tips.some(t => t.includes('11번')) && weak.tips.some(t => t.includes('12번')) && weak.tips.some(t => t.includes('13번')))
  for (const t of [...weak.basis, ...good.basis].map(b => b.text).concat(weak.tips, good.tips)) assert.ok(t.trim().endsWith('요.'), '새 화면 문구는 해요체입니다: ' + t)
})

test('롤플레이 근거의 질문 수와 대안 수는 모의고사 예상 등급과 같은 기준입니다', () => {
  const types = ['intro', 'describe', 'habit', 'past', 'describe', 'habit', 'past', 'describe', 'past', 'compare', 'ask', 'solve', 'experience', 'compare', 'issue']
  const full = E.estimate(types.map((type, i) => answer(i + 1, type, type === 'ask' ? askText : type === 'solve' ? solveText : pastText, 80)))
  const rp = RP.roleplayCheck([answer(11, 'ask', askText), answer(12, 'solve', solveText), answer(13, 'experience', pastText)])
  assert.ok(full.basis.some(b => b.text.includes(`질문 표현이 ${rp.asks}번`)))
  assert.ok(full.basis.some(b => b.text.includes(`대안 표현이 ${rp.options}번`)))
})

test('음성 인식이 없거나 11번과 12번을 넘기면 그것을 근거로 알립니다', () => {
  const timed = RP.roleplayCheck([answer(11, 'ask', null, 40), answer(12, 'solve', null, 40), answer(13, 'experience', null, 40)])
  assert.equal(timed.method, 'time')
  assert.deepEqual([timed.asks, timed.options, timed.past, timed.answered], [null, null, null, 3])
  assert.ok(timed.basis.some(b => b.source === 'practice'))
  const skipped = RP.roleplayCheck([answer(11, 'ask', 'um', 3), answer(13, 'experience', pastText)])
  assert.equal(skipped.answered, 1)
  assert.ok(skipped.basis.some(b => b.text.includes('11번과 12번') && b.source === 'review'))
  assert.ok(skipped.tips.some(t => t.includes('짧게라도')))
})

test('롤플레이 결과는 예전 기록과 섞여도 함께 읽히고 TOEIC 최고 합계에 섞이지 않습니다', () => {
  const at = '2026-12-25T06:00:00.000Z'
  const rp = { test: 'opic-roleplay', id: 'r1', at, topic: '공연 티켓', answered: 3, method: 'transcript', asks: 4, options: 2, past: true }
  const old = { test: 'opic', id: 'o1', at, level: 4, second: 5, answered: 15, checks: ['function'] }
  const toeic = { test: 'toeic', id: 't1', at, setId: 'a', title: '모의고사 1회', total: 30, max: 35, rated: 11 }
  assert.ok(R.validResult(rp))
  assert.ok(R.validResult({ ...rp, topic: null, asks: null, options: null, past: null, method: 'time' }))
  assert.ok(!R.validResult({ ...rp, answered: 4 }))
  assert.ok(!R.validResult({ ...rp, past: 'yes' }))
  assert.ok(!R.validResult({ ...rp, topic: 'x'.repeat(41) }))
  const list = R.parseResults(JSON.stringify([rp, old, { test: 'opic-something', id: 'z', at }, toeic]))
  assert.deepEqual(list.map(r => r.id), ['r1', 'o1', 't1'])
  assert.deepEqual(R.bestToeic(list), { a: 30 })
  assert.deepEqual(R.addResult(list, { ...rp, id: 'r2' }).map(r => r.id), ['r2', 'r1', 'o1', 't1'])
})
