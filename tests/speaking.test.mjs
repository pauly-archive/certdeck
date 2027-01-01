import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'

const T = await import('../src/speaking/toeic.ts')
const O = await import('../src/speaking/opic.ts')
const R = await import('../src/speaking/results.ts')
const S = await import('../src/speaking/survey.ts')
const E = await import('../src/speaking/estimate.ts')
const L = await import('../src/speaking/lockTime.ts')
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
  assert.deepEqual(T.TOEIC_SETS.slice(0, 6).map(s => s.id), ['a', 'b', 'c', 'd', 'e', 'f'])
  assert.equal(new Set(T.TOEIC_SETS.map(s => s.id)).size, T.TOEIC_SETS.length)
  const pictures = T.TOEIC_SETS.flatMap(s => s.questions.filter(q => q.kind === 'picture').map(q => q.picture.src))
  assert.equal(new Set(pictures).size, pictures.length, '회차끼리 그림을 다시 쓰지 않습니다')
  const passages = T.TOEIC_SETS.flatMap(s => s.questions.filter(q => q.kind === 'read').map(q => q.text))
  assert.equal(new Set(passages).size, passages.length, '회차끼리 지문을 다시 쓰지 않습니다')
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

test('OPIc 모의고사는 서베이 주제로 시작하고 돌발 주제를 한 세트 이상 넣어 15문항을 채웁니다', () => {
  const bank = O.BUILTIN_BANK
  const picks = ['family', 'movies', 'park', 'music', 'walking', 'domestic']
  const allowed = new Set(O.surveyTopics(bank, picks).map(t => t.name))
  const kind = Object.fromEntries(bank.topics.map(t => [t.name, t.kind]))
  for (let seed = 1; seed <= 40; seed++) for (const level of range(1, 6)) for (const choice of ['easier', 'same', 'harder']) {
    const rand = O.seeded(seed)
    const first = O.firstSession(bank, picks, level, rand)
    assert.equal(first.length, 7)
    assert.equal(first[0].type, 'intro')
    const a = first.slice(1, 4), b = first.slice(4, 7)
    for (const set of [a, b]) {
      assert.equal(new Set(set.map(x => x.topic)).size, 1)
      assert.deepEqual(set.map(x => x.type), O.comboTypes(level))
    }
    assert.ok(allowed.has(a[0].topic), a[0].topic)
    assert.notEqual(a[0].topic, b[0].topic)
    const lv = O.adjustLevel(level, choice)
    const second = O.secondSession(bank, picks, first, lv, rand)
    const all = [...first, ...second]
    assert.deepEqual(all.map(x => x.no), range(1, 15))
    assert.deepEqual(all.slice(7, 10).map(x => x.type), O.comboTypes(lv))
    assert.deepEqual(all.slice(10, 13).map(x => x.type), ['ask', 'solve', 'experience'])
    assert.equal(new Set(all.slice(10, 13).map(x => x.topic)).size, 1)
    assert.deepEqual(all.slice(13).map(x => x.type), O.finalTypes(lv))
    const sets = [a, b, all.slice(7, 10)].map(x => kind[x[0].topic])
    assert.ok(sets.includes('unexpected'), '콤보 세 세트 중 하나 이상은 돌발 주제입니다')
    assert.equal(new Set([a, b, all.slice(7, 10), all.slice(13)].map(x => x[0].topic)).size, 4, '콤보와 14, 15번 주제가 겹치지 않습니다')
    assert.equal(new Set(all.map(x => x.text)).size, 15)
    assert.ok(all.every(x => x.text && O.OPIC_TYPES[x.type] && x.topicId))
  }
})

test('서베이에 맞는 주제가 없으면 돌발 주제로 채웁니다', () => {
  const first = O.firstSession(O.BUILTIN_BANK, ['no-sport'], 4, O.seeded(3))
  assert.equal(first.length, 7)
  assert.ok(first.slice(1).every(x => O.BUILTIN_BANK.topics.find(t => t.id === x.topicId).kind === 'unexpected'))
})

test('문항이 없는 서베이 항목은 그 활동에 맞춘 일반 문항으로 나옵니다', () => {
  const ids = S.ACTIVITIES.flatMap(g => g.options.map(o => o.id)).filter(id => id !== 'no-sport')
  for (const id of ids) assert.ok(O.surveyTopics(O.BUILTIN_BANK, [id]).length, id + ' 문항 없음')
  const golf = O.pickTopic('golf')
  assert.equal(golf.name, '골프')
  assert.ok(Object.values(golf.questions).flat().every(q => q.includes('playing golf')))
  assert.equal(O.pickTopic('no-sport'), null)
  const first = O.firstSession(O.BUILTIN_BANK, ['golf', 'museum'], 4, O.seeded(5))
  assert.ok(['pick:golf', 'pick:museum'].includes(first[1].topicId))
  assert.ok(O.surveyTopics(O.BUILTIN_BANK, ['barracks']).some(t => t.id === 'home'))
})

test('비공개 문항 묶음은 형식을 확인하고 응시 후기가 많은 주제가 더 자주 나옵니다', () => {
  assert.ok(O.validBank({ topics: O.BUILTIN_BANK.topics, roleplays: O.BUILTIN_BANK.roleplays, refs: [] }))
  assert.ok(!O.validBank({ topics: [], roleplays: [], refs: [] }))
  assert.ok(!O.validBank({ topics: [{ id: 'x', name: 'x', kind: 'survey', survey: [], questions: {} }], roleplays: O.ROLEPLAYS, refs: [] }))
  assert.ok(!O.validBank(null))
  const refs = Array.from({ length: 40 }, (_, i) => ({ section: 's', text: 'r' + i, topics: ['rp:hotel'], firstSeen: '2026-12-25' }))
  const bank = { ...O.BUILTIN_BANK, source: 'private', refs }
  assert.equal(O.refsFor(bank, 'rp:hotel').length, 40)
  let hotel = 0
  for (let seed = 1; seed <= 200; seed++) {
    const first = O.firstSession(bank, ['family', 'movies'], 4, O.seeded(seed))
    if (O.secondSession(bank, ['family', 'movies'], first, 4, O.seeded(seed + 999))[3].topicId === 'rp:hotel') hotel++
  }
  assert.ok(hotel > 120, `hotel ${hotel}`)
})

test('Background Survey 는 응시 안내 글의 항목 수와 최소 선택 수를 따릅니다', () => {
  assert.equal(S.JOB.options.length, 5)
  assert.equal(S.STUDENT.options.length, 2)
  assert.equal(S.COURSE.yes.options.length, 3)
  assert.equal(S.COURSE.no.options.length, 4)
  assert.equal(S.RESIDENCE.options.length, 5)
  assert.deepEqual(S.ACTIVITIES.map(g => [g.id, g.options.length, g.min]), [['leisure', 25, 2], ['hobby', 14, 1], ['sport', 24, 1], ['vacation', 5, 1]])
  assert.equal(S.MIN_ACTIVITIES, 12)
  const ids = S.surveyIds()
  assert.equal(new Set(ids).size, ids.length)
  for (const t of O.BUILTIN_BANK.topics) for (const id of t.survey) assert.ok(ids.includes(id), `${t.id} ${id}`)
  const full = { job: 'none', student: 'no', course: 'none5', residence: 'alone',
    activities: ['movies', 'park', 'cafe', 'music', 'walking', 'jogging', 'gym', 'domestic', 'overseas', 'staycation', 'beach', 'concert'] }
  assert.deepEqual(S.surveyGaps(full), [])
  assert.ok(S.surveyGaps({ ...full, activities: full.activities.slice(0, 11) }).length)
  assert.ok(S.surveyGaps({ ...full, activities: ['movies', 'park', 'cafe', 'beach', 'concert', 'tv', 'shopping', 'music', 'cooking', 'photo', 'reading', 'domestic', 'overseas'] }).some(g => g.includes('운동')))
  assert.ok(S.surveyGaps({ ...full, course: '' }).length)
})

test('예상 등급은 인접한 두 등급과 근거, 보완할 점을 돌려줍니다', () => {
  const types = ['intro', 'describe', 'habit', 'past', 'describe', 'habit', 'past', 'describe', 'past', 'compare', 'ask', 'solve', 'experience', 'compare', 'issue']
  const say = n => Array.from({ length: n }, (_, i) => ['i', 'went', 'there', 'because', 'it', 'was', 'really', 'nice', 'and', 'so', 'we', 'enjoyed'][i % 12] + (i % 37 === 36 ? ' ' : '')).join(' ')
  const make = (n, extra = {}) => types.map((type, i) => ({ no: i + 1, type, text: extra[i + 1] ?? say(n), seconds: Math.round(n / 1.8) }))
  const g = E.GRADES
  const short = E.estimate(make(20))
  const long = E.estimate(make(110, { 11: say(60) + ' do you have a room? how much is it? is there parking? what time is checkout?', 12: say(60) + ' how about tomorrow? or i could pay more. would it be possible to change?' }))
  for (const r of [short, long]) {
    assert.equal(g.indexOf(r.high) - g.indexOf(r.low), 1)
    assert.ok(r.basis.length && r.tips.length)
    assert.equal(r.method, 'transcript')
  }
  assert.ok(g.indexOf(long.low) <= g.indexOf(short.low), '같은 구절을 반복해도 등급이 올라가지 않습니다')
  assert.ok(g.indexOf(long.high) <= g.indexOf('IH'), 'AL 은 모든 조건을 넘을 때만 나옵니다')
  const skipped = E.estimate(make(110, { 11: '', 12: '' }))
  assert.ok(g.indexOf(skipped.high) <= g.indexOf('IM2'))
  assert.ok(skipped.tips.some(t => t.includes('11번과 12번')))
  const timed = E.estimate(types.map((type, i) => ({ no: i + 1, type, text: null, seconds: 70 })))
  assert.equal(timed, null)
  assert.equal(E.estimate([{ no: 1, type: 'intro', text: 'hi', seconds: 5 }]), null)
  const silent = E.estimate(types.map((type, i) => ({ no: i + 1, type, text: '', seconds: 2 })))
  assert.equal(silent, null)
  assert.equal(E.estimate(make(80).map(a => a.no > 8 ? { ...a, text: null } : a)), null)
  assert.equal(E.estimate(make(80).slice(0,4)), null)
  assert.ok(E.staysPast('yesterday i went there and played'))
  assert.ok(!E.staysPast('i usually go there and i like it'))
  assert.ok(long.basis.every(b => ['actfl', 'review', 'practice'].includes(b.source)))
})

test('예상 등급 근거는 공식 설명과 후기 기준을 따릅니다', () => {
  const concert = 'I still remember my first concert I went with my friend last summer We were so far from the stage that we could barely see the singer halfway through my favorite song the band stopped playing so then everyone around us started singing even my shy friend joined in I forgot all about our seats for a minute it felt like we were part of the show'
  const n = E.sentences(concert)
  assert.ok(n >= 5 && n <= 9, '여섯 문장짜리 답을 ' + n + '문장으로 셉니다')
  assert.equal(E.sentences('um yes'), 0)
  const types = ['intro', 'describe', 'habit', 'past', 'describe', 'habit', 'past', 'describe', 'past', 'compare', 'ask', 'solve', 'experience', 'compare', 'issue']
  const rich = 'at first i went to a quiet cozy cafe because it was really peaceful and so we stayed there for hours then we walked to a beautiful park and it was crowded but lively and i felt happy after that we ate delicious spicy food and it was cheap and the staff were friendly and we were grateful finally i took a train home and i was exhausted but the place was modern and comfortable and memorable'
  const run = (extra = {}) => E.estimate(types.map((type, i) => ({ no: i + 1, type, text: extra[i + 1] ?? (type === 'compare' ? rich + ' now I prefer quieter places' : type === 'issue' ? rich + ' I think prices should stay low' : rich), seconds: 80 })))
  const ask = rich + ' do you have a room? how much is it? is there parking? what time is checkout?'
  const solve = rich + ' how about tomorrow? or i could pay more. would it be possible to change?'
  const best = run({ 11: ask, 12: solve })
  assert.deepEqual([best.low, best.high], ['IH', 'AL'], 'AL 은 발화량, 시제, 롤플레이, 연결어, 형용사 조건을 모두 넘을 때 나옵니다')
  const g = E.GRADES
  assert.ok(g.indexOf(run({ 11: ask }).high) <= g.indexOf('IM3'), '12번에 대안이 없으면 IM3 위로 가지 않습니다')
  assert.ok(g.indexOf(run({ 12: solve }).high) <= g.indexOf('IM2'), '11번에 질문이 없으면 IM2 위로 가지 않습니다')
  // 실제 시험은 평균을 내지 않으므로 두 문항을 넘긴 것만으로 0점 평균처럼 깎지 않습니다.
  assert.ok(g.indexOf(run({ 11: ask, 12: solve, 14: '', 15: '' }).high) <= g.indexOf(best.high), '넘긴 문항이 등급을 올리지는 않습니다')
  const broken = 'my room is uh the. and. i keep some. things to. sorry.'
  assert.ok(g.indexOf(run({ 11: ask, 12: solve, 14: broken, 15: broken }).low) <= g.indexOf(run({ 11: ask, 12: solve, 14: '', 15: '' }).low), '무너진 답은 넘긴 것보다 낫지 않습니다')
  const four = run({ 11: ask, 12: solve, 5: '', 6: '', 8: '', 14: '' })
  assert.ok(g.indexOf(four.high) <= g.indexOf('IH'), '4문항 이상 넘기면 후기 기준으로 IH 위로 가지 않습니다')
  const many = run({ 11: ask, 12: solve, 2: '', 3: '', 5: '', 6: '', 8: '', 14: '' })
  assert.ok(g.indexOf(many.high) <= g.indexOf('IL'), '6문항을 넘기면 IL 위로 가지 않습니다')
  const present = 'i usually go to a quiet cozy cafe because it is peaceful and so i stay there and i like it and then i walk to a beautiful park and it is crowded but lively and i feel happy'
  const flat = run({ 4: present, 7: present, 9: present, 13: present, 11: ask, 12: solve })
  assert.ok(g.indexOf(flat.high) <= g.indexOf('IM3'), '과거 경험을 현재 시제로만 말하면 IM3 위로 가지 않습니다')
})

test('TOEIC 예상 점수는 10점 단위 두 점수입니다', () => {
  assert.deepEqual(E.toeicRange(35, 35), { low: 190, high: 200 })
  assert.deepEqual(E.toeicRange(0, 35), { low: 0, high: 10 })
  const r = E.toeicRange(25, 35)
  assert.equal(r.high - r.low, 10)
  assert.equal(r.low % 10, 0)
})

test('말하기 잠금 코드와 해시는 공개 저장소에 두지 않습니다', () => {
  const lock = readFileSync(new URL('../src/speaking/lock.ts', import.meta.url), 'utf8')
  assert.ok(lock.includes('/api/v1/certdeck/unlock'))
  for (const f of ['src/speaking/lock.ts', 'src/views/Speaking.tsx', 'docs/speaking.md', 'src/views/OpicQuestion.tsx', 'src/views/OpicRoleplay.tsx', 'src/speaking/roleplay.ts', 'src/views/OpicTypeQuiz.tsx', 'src/speaking/practice.ts', 'src/speaking/practiceStore.ts', 'src/views/OpicNotes.tsx', 'src/speaking/retry.ts', 'src/views/RetryCompare.tsx', 'src/speaking/readCheck.ts', 'src/views/ReadCheck.tsx', 'src/views/ReadAloud.tsx', 'src/views/ToeicRubric.tsx', 'src/speaking/trend.ts', 'src/views/SpeakingTrend.tsx']) {
    if (!existsSync(new URL('../' + f, import.meta.url))) continue
    const text = readFileSync(new URL('../' + f, import.meta.url), 'utf8')
    assert.ok(!/['"`]\d{4}['"`]/.test(text) && !/[0-9a-f]{32,}/.test(text), f)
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
})

test('모의고사 결과는 최신순으로 50개까지 남기고 깨진 항목은 버립니다', () => {
  const at = '2026-12-23T06:00:00.000Z'
  const toeic = (id, total, rated = 11, setId = 'a') => ({ test: 'toeic', id, at, setId, title: '모의고사 1회', total, max: 35, rated })
  const opic = { test: 'opic', id: 'o1', at, level: 4, second: 5, answered: 15, checks: ['function', 'text'] }
  assert.ok(R.validResult(toeic('t1', 20)) && R.validResult(opic))
  assert.ok(!R.validResult(toeic('t2', 36)), '만점보다 큰 합계')
  assert.ok(!R.validResult({ ...opic, level: 7 }))
  assert.ok(!R.validResult({ ...opic, at: 'not a date' }))
  assert.ok(!R.validResult({ ...opic, test: 'ielts' }))
  assert.ok(R.validResult({ ...opic, second: null }))
  assert.ok(R.validResult({ ...opic, estimate: { low: 'IM2', high: 'IM3', method: 'transcript' } }))
  assert.ok(!R.validResult({ ...opic, estimate: { low: 'IM4', high: 'IM3', method: 'transcript' } }))
  assert.deepEqual(R.parseResults(null), [])
  assert.deepEqual(R.parseResults('{broken'), [])
  assert.deepEqual(R.parseResults('{"a":1}'), [])
  assert.deepEqual(R.parseResults(JSON.stringify([toeic('t1', 20), { test: 'toeic' }, opic])).map(r => r.id), ['t1', 'o1'])
  let list = []
  for (let i = 0; i < 55; i++) list = R.addResult(list, toeic('t' + i, i % 30))
  assert.equal(list.length, R.RESULT_LIMIT)
  assert.equal(list[0].id, 't54')
  list = R.addResult(list, toeic('t54', 1))
  assert.equal(list.filter(r => r.id === 't54').length, 1, '같은 id는 한 번만')
  assert.deepEqual(R.removeResult([opic, toeic('t1', 5)], 'o1').map(r => r.id), ['t1'])
  assert.deepEqual(R.bestToeic([toeic('x', 30, 10), toeic('y', 22), toeic('z', 25), toeic('w', 18, 11, 'b'), opic]), { a: 25, b: 18 })
  const mem = new Map()
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
  R.storeResults(storage, 'certdeck:account:abc:', [opic])
  assert.deepEqual([...mem.keys()], ['certdeck:account:abc:' + R.RESULTS_NAME])
  assert.deepEqual(R.loadResults(storage, 'certdeck:account:abc:'), [opic])
  assert.deepEqual(R.loadResults(storage, 'certdeck:'), [], '다른 계정 기록은 읽지 않습니다')
})

test('모의고사 결과 키를 일반 학습 기록 동기화에 직접 넣지 않습니다', () => {
  const sync = readFileSync(new URL('../src/lib/sync.ts', import.meta.url), 'utf8')
  assert.ok(!sync.includes('speaking-results'))
})

test('모의고사 화면 문구에 가운데점과 이모지를 쓰지 않습니다', () => {
  for (const f of ['src/speaking/toeic.ts', 'src/speaking/opic.ts', 'src/speaking/media.ts', 'src/speaking/results.ts', 'src/speaking/resultStore.ts', 'src/views/Speaking.tsx', 'src/views/ToeicMock.tsx', 'src/views/OpicMock.tsx', 'src/views/ClipPlayer.tsx', 'src/views/speaking.css', 'src/speaking/survey.ts', 'src/speaking/estimate.ts', 'src/speaking/transcribe.ts', 'src/speaking/bank.ts', 'src/speaking/lock.ts', 'src/speaking/lockTime.ts', 'src/views/ExamAvatar.tsx', 'src/views/OpicQuestion.tsx', 'src/views/OpicRoleplay.tsx', 'src/speaking/roleplay.ts', 'src/views/OpicTypeQuiz.tsx', 'src/speaking/practice.ts', 'src/speaking/practiceStore.ts', 'src/views/OpicNotes.tsx', 'src/speaking/retry.ts', 'src/views/RetryCompare.tsx', 'src/speaking/readCheck.ts', 'src/views/ReadCheck.tsx', 'src/views/ReadAloud.tsx', 'src/views/ToeicRubric.tsx', 'src/speaking/trend.ts', 'src/views/SpeakingTrend.tsx']) {
    const text = readFileSync(new URL('../' + f, import.meta.url), 'utf8')
    assert.ok(!text.includes('\u00b7'), f)
    assert.ok(!/\p{Extended_Pictographic}/u.test(text), f)
  }
})

test('말하기 탭 잠금 해제는 1시간 뒤 풀립니다', () => {
  const now = Date.UTC(2026, 11, 25, 12)
  assert.ok(L.stillOpen(String(now), now))
  assert.ok(L.stillOpen(String(now - 59 * 60_000), now))
  assert.ok(!L.stillOpen(String(now - 61 * 60_000), now))
  assert.ok(!L.stillOpen('1', now), '예전 형식 값은 다시 잠급니다')
  assert.ok(!L.stillOpen(null, now))
  assert.ok(!L.stillOpen(String(now + 60_000), now), '앞으로의 시각은 받지 않습니다')
  const lock = readFileSync(new URL('../src/speaking/lock.ts', import.meta.url), 'utf8')
  assert.ok(lock.includes('sessionStorage') && !lock.includes('document.cookie') && !lock.includes('localStorage'))
})

test('새 회차와 기존 회차의 결과는 저장 후에도 회차별 최고 점수를 구분합니다', () => {
  const memory = new Map()
  const storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) }
  const scores = T.TOEIC_SETS.slice(0, 6).map(({ id, title, topics }, index) => {
    assert.ok(topics.trim())
    return { test: 'toeic', id: 'run-' + id, at: '2026-12-27T00:00:00Z', setId: id, title, total: 20 + index, max: T.maxRaw(), rated: 11 }
  })
  R.storeResults(storage, 'test:', scores.slice(0, 4))
  const previous = R.loadResults(storage, 'test:')
  const updated = scores.slice(4).reduce(R.addResult, previous)
  R.storeResults(storage, 'test:', updated)
  const records = R.loadResults(storage, 'test:')
  assert.deepEqual(records.slice(2), previous)
  assert.deepEqual(R.bestToeic(records), { a: 20, b: 21, c: 22, d: 23, e: 24, f: 25 })
  assert.deepEqual(R.loadResults(storage, 'another:'), [])
})

test('주어 반복과 중단된 답변은 완성된 절로 세지 않습니다', () => {
  assert.equal(E.sentences('I I I we we they I am I am I want to I need to'), 0)
  assert.equal(E.sentences('I like coffee and I like tea because it is warm'), 3)
  assert.equal(E.sentences('I visit the lake. I visit the lake.'), 1)
  assert.equal(E.sentences('Can I book a room? Is there a pool?'), 2)
})

test('같은 길이에서도 문법, 질문의 주제, 많은 누락에 따라 범위가 달라집니다', () => {
  const text = 'I live near a park. I walk along the river. I like the trees because they are green. We play tennis every morning. We meet friends near the gate. '
  const run = (answer, prompt, end = 15) => E.estimate(Array.from({ length: 14 }, (_, i) =>
    ({ no: i + 2, type: 'describe', prompt, text: i + 2 > end ? '' : answer, seconds: 80 })))
  const prompt = 'Describe the park near your home.'
  const rank = r => E.GRADES.indexOf(r.high)
  const good = rank(run(text, prompt))
  assert.ok(rank(run(text, 'Describe your favorite concert hall.')) < good)
  assert.ok(rank(run(text.replaceAll('I ', 'I is ').replaceAll('We ', 'We is '), prompt)) < good)
  assert.ok(rank(run(text, prompt, 10)) < good, '다섯 문항을 넘기면 후기 기준 상한이 걸립니다')
  assert.ok(rank(run('I am I am I I I I I want to I need to', prompt)) < good)
})

test('주제어 나열과 반복된 동사 오류로 답변 분량을 늘려도 점수가 높아지지 않습니다', () => {
  const run = text => E.estimate(Array.from({ length: 14 }, (_, i) =>
    ({ no: i + 2, type: 'describe', prompt: 'Describe your kitchen.', seconds: 80, text })))
  const good = 'My kitchen is bright. I cook dinner there. We enjoy fresh meals together. I like the large windows.'
  const list = 'Kitchen. Windows. Kitchen. I play tennis. We watch movies. I swim every day. We like sports.'
  const bad = 'I can goes to my kitchen. I did visited my kitchen. We is happy. I does cook there.'
  for (const text of [list, bad]) {
    assert.ok(E.GRADES.indexOf(run(text).high) < E.GRADES.indexOf(run(good).high))
    assert.ok(run(text).basis.some(b => b.text.includes('Q2')))
  }
  assert.equal(E.sentences('It is like a garden.'), 1)
})

test('현재 시점이나 의견 표현만으로 비교와 이슈 설명을 인정하지 않습니다', () => {
  const run = (type, ending) => E.estimate(Array.from({ length: 14 }, (_, i) => ({
    no: i + 2, type, seconds: 75, prompt: 'Tell me about trains.',
    text: 'I like trains. I ride trains every morning. We travel together. ' + ending
  })))
  for (const [type, weak, strong] of [
    ['compare', 'I use trains now.', 'I think trains are faster than buses.'],
    ['issue', 'I think trains are important.', 'I like trains because they save time.']
  ]) {
    assert.ok(E.GRADES.indexOf(run(type, weak).high) < E.GRADES.indexOf(run(type, strong).high))
  }
})
