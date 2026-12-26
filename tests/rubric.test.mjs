import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// TOEIC Speaking 채점 기준표. ETS 응시자 안내서(2022)의 Evaluation Criteria, Score Scale, Scoring Guide 와 맞는지 봅니다.
const T = await import('../src/speaking/toeic.ts')

test('유형별 점수 범위와 평가 항목은 ETS 응시자 안내서와 같습니다', () => {
  const byKind = Object.fromEntries(T.TOEIC_PARTS.map(p => [p.kind, p]))
  assert.deepEqual(T.TOEIC_PARTS.map(p => [p.first, p.last, p.scale]), [[1, 2, 3], [3, 4, 3], [5, 7, 3], [8, 10, 3], [11, 11, 5]])
  assert.equal(byKind.read.criteria, '발음, 억양과 강세')
  assert.equal(byKind.picture.criteria, byKind.read.criteria + ', 문법, 어휘, 문장 연결')
  assert.equal(byKind.respond.criteria, byKind.picture.criteria + ', 내용의 적절성과 완성도')
  assert.equal(byKind.info.criteria, byKind.respond.criteria, '8 ~ 10번은 All of the above')
  assert.equal(byKind.opinion.criteria, byKind.respond.criteria, '11번은 All of the above')
  assert.equal(T.maxRaw(), 10 * 3 + 5)
})

test('점수별 설명은 0점부터 최고점까지 하나씩 있고 0점은 무응답 기준입니다', () => {
  for (const p of T.TOEIC_PARTS) {
    assert.equal(p.rubric.length, p.scale + 1, p.kind)
    assert.ok(p.rubric[0].startsWith('무응답'), p.kind)
    assert.ok(p.rubric.every(r => r.length <= 70), '선택 상자에 들어가도록 짧게 씁니다')
    assert.equal(new Set(p.rubric).size, p.rubric.length)
  }
  assert.deepEqual(T.TOEIC_SCORING.scaled, { min: 0, max: 200, step: 10 })
  assert.equal(T.TOEIC_SCORING.readTwoScores, true)
})

test('채점 기준표는 시작 화면, 파트 안내, 자가 채점, 결과 화면에 나옵니다', () => {
  const v = readFileSync(new URL('../src/views/ToeicMock.tsx', import.meta.url), 'utf8')
  assert.equal((v.match(/<ToeicRubric \/>/g) ?? []).length, 2, '시작 화면과 결과 화면')
  assert.ok(v.includes('<PartRubric part={part} />'), '자가 채점')
  assert.ok(v.includes('평가 항목: {part.criteria}'), '파트 안내')
  const r = readFileSync(new URL('../src/views/ToeicRubric.tsx', import.meta.url), 'utf8')
  assert.ok(r.includes('따로 0 ~ 3점') && r.includes('공개되지 않았어요'))
  const doc = readFileSync(new URL('../docs/speaking.md', import.meta.url), 'utf8')
  assert.ok(doc.includes('toeic-speaking-writing-examinee-handbook.pdf') && doc.includes('toeic-speaking-writing-score-descriptors.pdf') && doc.includes('iibc-global.org/english/info/speaking_format.html'))
})
