import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// 문항별 다시 풀기: TOEIC 한 문항 진행 단계, OPIc 전과 뒤 비교.
const T = await import('../src/speaking/toeic.ts')
const RT = await import('../src/speaking/retry.ts')
const E = await import('../src/speaking/estimate.ts')

const set = T.TOEIC_SETS[0]
const answerTimes = steps => steps.filter(s => s.type === 'timer').map(s => [s.phase, s.seconds])

test('TOEIC 한 문항 다시 풀기는 파트 안내를 빼고 준비 시간과 답변 시간을 실제와 같게 둡니다', () => {
  const full = T.toeicSteps(set)
  for (let no = 1; no <= 11; no++) {
    const r = T.retrySteps(set, no)
    assert.ok(r.length > 0)
    assert.ok(r.every(s => s.q === no), 'Q' + no + ' 화면 번호')
    assert.ok(!r.some(s => s.type === 'narrate' && s.directions), '파트 안내 없음')
    const own = full.filter(s => s.q === no && s.type === 'timer' && s.phase !== 'reading')
    assert.deepEqual(answerTimes(r).filter(([p]) => p !== 'reading'), answerTimes(own), 'Q' + no + ' 시간')
    assert.equal(r.filter(s => s.type === 'beep').length, 1)
    assert.equal(r.at(-1).type, 'timer')
    assert.equal(r.at(-1).phase, 'response')
  }
  const info = T.TOEIC_PARTS.find(p => p.kind === 'info')
  for (let no = info.first; no <= info.last; no++) {
    const r = T.retrySteps(set, no)
    assert.equal(r[0].type, 'timer'); assert.equal(r[0].phase, 'reading'); assert.equal(r[0].seconds, info.reading)
    assert.ok(r.some(s => s.type === 'narrate' && s.say === set.call), '정보 문항은 안내 음성을 앞에 둡니다')
  }
  assert.equal(T.retrySteps(set, info.last).find(s => s.type === 'narrate' && s.say !== set.call).times, 2, '10번 질문은 두 번 들려줍니다')
  const respond = T.TOEIC_PARTS.find(p => p.kind === 'respond')
  for (let no = respond.first; no <= respond.last; no++) {
    const say = T.retrySteps(set, no).find(s => s.type === 'narrate').say
    assert.ok(say.startsWith(set.interview), '질문에 답하기는 상황 설명을 붙입니다')
    assert.equal(say.split(set.interview).length, 2, '상황 설명은 한 번만')
  }
})

const base = 'at first i went to the park with my family because the weather was nice and then we had lunch so it was fun'
const a = (no, type, text, seconds = 60) => ({ no, type, text, seconds })

test('OPIc 다시 풀기 비교는 그 문항 답만 바꿔 예상 등급과 근거 변화를 계산합니다', () => {
  const types = ['intro', 'describe', 'habit', 'past', 'describe', 'habit', 'past', 'describe', 'past', 'compare', 'ask', 'solve', 'experience', 'compare', 'issue']
  const answers = types.map((t, i) => a(i + 1, t, t === 'ask' ? base + ' do you have seats?' : base + ' ' + base))
  const retry = a(11, 'ask', base + ' do you have seats? how much is it? is there parking? what time does it start?')
  const c = RT.opicChange(answers, retry)
  assert.deepEqual(c.before, E.estimate(answers))
  assert.deepEqual(c.after, E.estimate(answers.map(x => (x.no === 11 ? retry : x))))
  assert.ok(c.removed.some(b => b.text.includes('질문 표현이 1번')))
  assert.ok(c.added.some(b => b.text.includes('질문 표현이')))
  assert.equal(answers[10].text.includes('how much'), false, '처음 답은 바꾸지 않습니다')
  const same = RT.opicChange(answers, answers[3])
  assert.deepEqual([same.added, same.removed], [[], []])
  const missing = RT.opicChange(answers.slice(0, 5), a(9, 'past', base))
  assert.ok(missing.after, '풀지 않았던 문항도 더해 계산합니다')
  assert.equal(RT.rangeText(null), '낼 수 없음')
  assert.equal(RT.rangeText({ low: 'IM2', high: 'IM3' }), 'IM2 ~ IM3')
})

test('문항 유형에 맞는 근거와 단어 수와 문장 수를 나란히 냅니다', () => {
  assert.deepEqual(RT.side(null), { words: null, sentences: null, seconds: null })
  assert.deepEqual(RT.side('', 30), { words: null, sentences: null, seconds: 30 })
  assert.equal(RT.side(base).words, E.words(base).length)
  assert.equal(RT.side(base).sentences, E.sentences(base))
  assert.deepEqual(RT.typeMeasure('ask', 'do you open?', 'do you open? how much is it?'), { label: '질문 표현', before: '1번', after: E.questionCount('do you open? how much is it?') + '번' })
  assert.equal(RT.typeMeasure('solve', null, 'how about tomorrow').after, E.alternativeCount('how about tomorrow') + '번')
  assert.equal(RT.typeMeasure('solve', null, 'how about tomorrow').before, '인식 없음')
  assert.equal(RT.typeMeasure('past', 'i go there', 'i went there and it was fun').after, '유지함')
  assert.equal(RT.typeMeasure('experience', 'i go there and i like it', null).before, '섞임')
  assert.equal(RT.typeMeasure('describe', 'it is big because it is new', '').label, '연결어')
  assert.equal(RT.typeMeasure('intro', 'hi', 'hi'), null)
  assert.equal(RT.typeMeasure('habit', null, null), null)
  assert.equal(RT.retryKey(3), 103)
})

test('다시 푼 답은 결과 저장과 합계에 넣지 않고 처음 녹음 칸을 덮지 않습니다', () => {
  const toeic = readFileSync(new URL('../src/views/ToeicMock.tsx', import.meta.url), 'utf8')
  assert.ok(toeic.includes('save(keyOf(step.q))'))
  assert.ok(/const total = Object\.values\(scores\)/.test(toeic), '합계는 처음 자가 채점만 씁니다')
  const opic = readFileSync(new URL('../src/views/OpicMock.tsx', import.meta.url), 'utf8')
  assert.ok(opic.includes('const result = estimate(given)'))
  assert.ok(opic.includes('retryKey(q.no)'))
})
