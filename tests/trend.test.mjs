import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// 말하기 목록의 등급 추이 그래프. 테스트용 기록만 씁니다.
const T = await import('../src/speaking/trend.ts')
const { GRADES } = await import('../src/speaking/estimate.ts')

const opic = (id, at, low, high, method = 'transcript') => ({ test: 'opic', id, at, level: 4, second: null, answered: 15, checks: [], ...(low ? { estimate: { low, high, method } } : {}) })
const toeic = (id, at, total, rated = 11) => ({ test: 'toeic', id, at, setId: 'a', title: '모의고사 1회', total, max: 35, rated })

test('OPIc 은 예상 등급이 있는 기록만 날짜 순서로 넣고 등급 순서를 세로축 값으로 씁니다', () => {
  const list = [
    opic('c', '2026-12-20T10:00:00Z', 'IM3', 'IH', 'time'),
    opic('old', '2026-12-01T10:00:00Z'),
    { test: 'opic-roleplay', id: 'r', at: '2026-12-05T10:00:00Z', topic: null, answered: 3, method: 'time', asks: null, options: null, past: null },
    opic('a', '2026-12-10T10:00:00Z', 'IM1', 'IM1'),
    opic('bad', '2026-12-11T10:00:00Z', 'XX', 'IM1'),
    opic('b', 'not a date', 'IM1', 'IM2'),
  ]
  const p = T.opicTrend(list)
  assert.deepEqual(p.map(x => x.id), ['a', 'c'])
  assert.deepEqual([p[0].low, p[0].high, p[0].label], [GRADES.indexOf('IM1'), GRADES.indexOf('IM1'), 'IM1'])
  assert.deepEqual([p[1].low, p[1].high, p[1].label, p[1].note], [GRADES.indexOf('IM3'), GRADES.indexOf('IH'), 'IM3 ~ IH', '답변 시간 기준'])
  assert.equal(T.trendSummary(p), '기록 2개. 처음 IM1, 최근 IM3 ~ IH. 처음보다 올랐어요.')
})

test('TOEIC 은 11문항을 모두 채점한 기록만 넣고 예상 점수 범위를 씁니다', () => {
  const p = T.toeicTrend([toeic('x', '2026-12-02T00:00:00Z', 20, 6), toeic('b', '2026-12-04T00:00:00Z', 21), toeic('a', '2026-12-03T00:00:00Z', 28)])
  assert.deepEqual(p.map(x => x.id), ['a', 'b'])
  assert.deepEqual([p[0].low, p[0].high, p[0].label], [150, 160, '150 ~ 160점'])
  assert.equal(p[1].note, '모의고사 1회, 자가 채점 21 / 35점')
  assert.ok(T.trendSummary(p).endsWith('처음보다 내려갔어요.'))
})

test('기록이 2개 미만이면 요약이 없고 최근 기록까지만 그립니다', () => {
  assert.equal(T.trendSummary(T.toeicTrend([toeic('a', '2026-12-03T00:00:00Z', 28)])), '')
  const many = Array.from({ length: 20 }, (_, i) => toeic('t' + i, new Date(Date.UTC(2026, 10, i + 1)).toISOString(), 20))
  const p = T.toeicTrend(many)
  assert.equal(p.length, T.TREND_LIMIT)
  assert.equal(p.at(-1).id, 't19')
  assert.ok(T.trendSummary(p).endsWith('처음과 같아요.'))
  assert.equal(T.shortDate('2026-12-26T12:00:00'), '12.26')
})

test('그래프는 목록 화면의 최근 기록 위에 있고 화면 읽기용 요약과 표가 있습니다', () => {
  const list = readFileSync(new URL('../src/views/Speaking.tsx', import.meta.url), 'utf8')
  assert.ok(list.indexOf('<SpeakingTrend results={results} />') < list.indexOf('<h2>최근 기록</h2>'))
  const v = readFileSync(new URL('../src/views/SpeakingTrend.tsx', import.meta.url), 'utf8')
  assert.ok(v.includes('aria-hidden="true"') && v.includes('aria-live="polite"') && v.includes('표로 보기'))
  assert.ok(!/gradient/i.test(v))
  const css = readFileSync(new URL('../src/views/speaking.css', import.meta.url), 'utf8')
  assert.ok(!/gradient/i.test(css.slice(css.indexOf('.sp-trend'))))
})
