import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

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

const P = await import('../src/speaking/practice.ts')

test('유형 맞히기는 일곱 유형을 고르게 내고 13번 관련 경험은 과거 경험으로 맞힙니다', () => {
  assert.deepEqual(P.QUIZ_TYPES.map(t => P.QUIZ_LABELS[t]), ['묘사', '습관', '과거 경험', '비교', '질문하기', '문제 해결', '이슈'])
  assert.equal(P.quizAnswer('experience'), 'past')
  assert.equal(P.quizAnswer('intro'), null)
  const pool = P.quizPool(O.BUILTIN_BANK)
  assert.ok(pool.length > 50)
  assert.ok(pool.every(x => P.QUIZ_TYPES.includes(x.answer) && x.text))
  assert.ok(pool.some(x => x.type === 'experience' && x.answer === 'past'))
  const rand = O.seeded(11)
  const seen = {}
  let last = ''
  for (let i = 0; i < 700; i++) {
    const x = P.drawQuiz(pool, rand, last)
    assert.notEqual(x.text, last)
    seen[x.answer] = (seen[x.answer] ?? 0) + 1
    last = x.text
  }
  // 이슈 문항은 5개뿐이지만 다른 유형과 비슷하게 나옵니다.
  for (const t of P.QUIZ_TYPES) assert.ok(seen[t] > 60, t + ' ' + seen[t])
  assert.equal(P.drawQuiz([], rand), null)
})

test('유형별 요령은 출처를 붙이고 이 앱이 정한 것은 연습용 기준으로 표시합니다', () => {
  for (const t of P.QUIZ_TYPES) {
    const tips = P.QUIZ_TIPS[t]
    assert.ok(tips.length >= 2, t)
    assert.ok(tips.some(x => x.source !== 'practice'), t + ' 출처가 있는 요령이 하나 이상 있습니다')
    for (const x of tips) {
      assert.ok(x.text.trim().endsWith('요.'), x.text)
      assert.ok(Object.keys(P.TIP_SOURCES).includes(x.source))
      if (x.source === 'actfl') assert.ok(/ACTFL|OPIc 등급 설명/.test(x.text), x.text)
      if (x.source === 'guide') assert.ok(x.text.includes('TalkDrill'), x.text)
      if (x.source === 'review') assert.ok(x.text.includes('후기'), x.text)
    }
  }
  assert.deepEqual(P.TIP_SOURCES, { actfl: 'ACTFL 기준', review: '응시 후기', guide: 'TalkDrill', practice: '연습용 기준' })
  assert.deepEqual(P.quizCues('What do you USUALLY do on weekends?', 'habit'), ['usually', 'on weekends'])
  assert.deepEqual(P.quizCues('Tell me about a recall.', 'ask'), [], '단어 일부는 단서로 보지 않습니다')
  assert.deepEqual(P.quizCues("That’s the end of the situation. Have you ever had a problem?", 'past'), ["that's the end of the situation", 'have you ever'])
})

test('유형별 정답 기록은 모양이 맞는 항목만 읽고 더합니다', () => {
  assert.deepEqual(P.parseQuizStats(null), {})
  assert.deepEqual(P.parseQuizStats('{bad'), {})
  assert.deepEqual(P.parseQuizStats('[1]'), {})
  assert.deepEqual(P.parseQuizStats(JSON.stringify({ habit: { right: 2, total: 3 }, past: { right: 4, total: 3 }, intro: { right: 1, total: 1 }, issue: { right: -1, total: 2 }, ask: { right: 1.5, total: 2 } })), { habit: { right: 2, total: 3 } })
  let s = P.addQuizAnswer({}, 'habit', true)
  s = P.addQuizAnswer(s, 'habit', false)
  s = P.addQuizAnswer(s, 'issue', true)
  assert.deepEqual(s, { habit: { right: 1, total: 2 }, issue: { right: 1, total: 1 } })
  assert.equal(P.quizRate(s.habit), 50)
  assert.equal(P.quizRate(undefined), null)
  assert.deepEqual(P.parseQuizStats(JSON.stringify(s)), s)
})

class MemoryStorage {
  data = new Map()
  full = false
  get length() { return this.data.size }
  key(i) { return [...this.data.keys()][i] ?? null }
  getItem(k) { return this.data.get(k) ?? null }
  setItem(k, v) { if (this.full) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e } this.data.set(k, String(v)) }
  removeItem(k) { this.data.delete(k) }
}
const storage = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
globalThis.window ??= new EventTarget()
const PS = await import('../src/speaking/practiceStore.ts')
const St = await import('../src/lib/status.ts')
const Sc = await import('../src/lib/scope.ts')
const S = await import('../src/lib/sync.ts')

test('연습 기록은 계정별 저장 키에만 두고 동기화하지 않으며 저장 공간이 가득 차도 깨지지 않습니다', () => {
  assert.ok(PS.saveQuizStats({ habit: { right: 1, total: 2 } }))
  assert.equal(storage.getItem('certdeck:speaking-type-quiz:v1'), JSON.stringify({ habit: { right: 1, total: 2 } }))
  storage.setItem('certdeck:active-owner', 'u1')
  assert.deepEqual(PS.readQuizStats(), {})
  assert.ok(PS.saveQuizStats({ ask: { right: 1, total: 1 } }))
  assert.ok(storage.getItem('certdeck:account:u1:speaking-type-quiz:v1'))
  assert.deepEqual(Object.keys(Sc.records()), [], '동기화하는 기록은 학습 기록뿐입니다')
  assert.ok(!S.LOCAL_ONLY.has('speaking-type-quiz:v1'), '동기화 목록에 없으니 따로 막을 필요도 없습니다')
  storage.full = true
  St.statusLog.clear()
  assert.equal(PS.saveQuizStats({ ask: { right: 2, total: 2 } }), false)
  assert.equal(St.statusLog.list()[0].kind, 'storage')
  storage.full = false
  PS.clearQuizStats()
  assert.deepEqual(PS.readQuizStats(), {})
  storage.removeItem('certdeck:active-owner')
  assert.deepEqual(PS.readQuizStats(), { habit: { right: 1, total: 2 } })
})

test('맞힌 결과 문구는 받침에 맞춰 이에요와 예요를 붙입니다', () => {
  assert.deepEqual(P.QUIZ_TYPES.map(t => P.itIs(P.QUIZ_LABELS[t])), ['묘사예요', '습관이에요', '과거 경험이에요', '비교예요', '질문하기예요', '문제 해결이에요', '이슈예요'])
  assert.deepEqual(['습관', '묘사'].map(P.itWas), ['습관이었어요', '묘사였어요'])
  assert.ok(Object.values(P.QUIZ_WHERE).every(t => t.endsWith('요.')))
})

test('주제별 메모는 글자 수를 지키고 주제 식별자 모양이 아닌 항목을 버립니다', () => {
  assert.equal(P.NOTE_MAX, 300)
  assert.deepEqual(P.parseNotes(null), {})
  assert.deepEqual(P.parseNotes('[]'), {})
  assert.deepEqual(P.parseNotes('{'), {})
  const raw = JSON.stringify({ movies: 'favorite genre, actor', 'pick:yoga': 'calm', '__proto__': 'x', 'bad id': 'x', park: 3, cafe: '   ', long: 'a'.repeat(400) })
  const n = P.parseNotes(raw)
  assert.deepEqual(Object.keys(n).sort(), ['long', 'movies', 'pick:yoga'])
  assert.equal(n.long.length, 300)
  assert.equal(Object.getPrototypeOf(n), Object.prototype)
  assert.deepEqual(P.setNote({ movies: 'a' }, 'movies', '  '), {})
  assert.deepEqual(P.setNote({}, 'movies', 'b'.repeat(310)), { movies: 'b'.repeat(300) })
  assert.deepEqual(P.setNote({ a: 'x' }, 'bad id', 'y'), { a: 'x' })
})

test('메모 화면은 최근 서베이에서 고른 주제를 먼저 두고 나머지 서베이와 돌발 주제를 나눕니다', () => {
  assert.deepEqual(P.parseSurveyPicks(JSON.stringify(['movies', 'movies', 3, 'bad id', 'park'])), ['movies', 'park'])
  assert.deepEqual(P.parseSurveyPicks('{'), [])
  const none = P.noteTopics(O.BUILTIN_BANK, [])
  assert.equal(none.recent.length, 0)
  assert.equal(none.survey.length + none.unexpected.length, O.BUILTIN_BANK.topics.length)
  const surveyIds = O.BUILTIN_BANK.topics.filter(t => t.kind === 'survey').flatMap(t => t.survey)
  const g = P.noteTopics(O.BUILTIN_BANK, surveyIds.slice(0, 2))
  assert.ok(g.recent.length >= 1)
  const ids = [...g.recent, ...g.survey, ...g.unexpected].map(t => t.id)
  assert.equal(new Set(ids).size, ids.length, '같은 주제가 두 번 나오지 않습니다')
  assert.ok(g.unexpected.every(t => t.kind === 'unexpected') && g.survey.every(t => t.kind === 'survey'))
})

test('메모와 최근 서베이는 계정별 저장 키에 남고 모의고사 문항 화면은 메모를 읽지 않습니다', () => {
  storage.removeItem('certdeck:active-owner')
  assert.ok(PS.saveNote('movies', 'genre, actor'))
  assert.deepEqual(PS.readNotes(), { movies: 'genre, actor' })
  assert.deepEqual(PS.saveNote('movies', ''), {})
  assert.ok(PS.saveSurveyPicks(['movies', 'park', 'movies']))
  assert.deepEqual(PS.readSurveyPicks(), ['movies', 'park'])
  storage.setItem('certdeck:active-owner', 'u2')
  assert.deepEqual(PS.readSurveyPicks(), [])
  storage.removeItem('certdeck:active-owner')
  const q = readFileSync(new URL('../src/views/OpicQuestion.tsx', import.meta.url), 'utf8')
  assert.ok(!q.includes('readNotes') && !q.includes('practiceStore'))
  const mock = readFileSync(new URL('../src/views/OpicMock.tsx', import.meta.url), 'utf8')
  assert.ok(mock.indexOf('readNotes()') > mock.indexOf("if (stage === 'question' && item)"), '메모는 문항 화면이 끝난 뒤 돌아보기에서만 읽습니다')
})
