import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// 소리 내어 읽기 발음 확인: 지문과 음성 인식 결과를 단어 단위 LCS 로 맞춥니다.
const R = await import('../src/speaking/readCheck.ts')
const T = await import('../src/speaking/toeic.ts')

test('다 읽으면 인식 비율 100%이고 빠진 단어와 덧붙은 단어를 따로 찾습니다', () => {
  const p = 'Thank you for shopping with us, and have a pleasant evening.'
  const all = R.checkReading(p, 'thank you for shopping with us and have a pleasant evening')
  assert.deepEqual([all.hits, all.total, all.ratio, all.missed, all.extra], [11, 11, 100, [], []])
  const some = R.checkReading(p, 'thank you for uh shopping with us and have a evening')
  assert.deepEqual(some.missed, ['pleasant'])
  assert.deepEqual(some.extra, ['uh'])
  assert.equal(some.ratio, Math.round(10 / 11 * 100))
  assert.equal(some.tokens.find(t => t.text === 'pleasant').hit, false)
  assert.equal(some.tokens.filter(t => !t.hit).length, 1)
})

test('순서가 바뀌거나 같은 단어가 여러 번 나와도 최장 공통 부분열로 맞춥니다', () => {
  const c = R.checkReading('the cat saw the dog', 'the dog saw the cat')
  assert.equal(c.hits, 3, 'the, saw, the 가 순서대로 맞습니다')
  assert.equal(c.total, 5)
  const none = R.checkReading('good morning everyone', '')
  assert.deepEqual([none.hits, none.ratio, none.extra], [0, 0, []])
  assert.deepEqual(none.missed, ['good', 'morning', 'everyone'])
})

test('대소문자, 문장 부호, 줄임말, 작은 숫자, 붙임표는 같은 꼴로 맞춥니다', () => {
  const c = R.checkReading("It's 9 a.m. at the well-known store. We don't close until 7:30.", 'it is nine am at the well known store we do not close until seven thirty')
  assert.equal(c.ratio, 100)
  assert.equal(R.normWord('"Hello,'), 'hello')
  assert.equal(R.normWord('20'), 'twenty')
  assert.equal(R.normWord('2026'), '2026')
  assert.equal(R.normWord('A.M.'), 'am')
  const partial = R.checkReading('a well-known store', 'a well store')
  assert.deepEqual(partial.missed, ['well-known'], '붙임표 단어는 조각이 모두 맞아야 인식된 것으로 봅니다')
})

test('문장 읽기 연습 문장은 새로 쓴 지문을 문장 단위로 나눈 것입니다', () => {
  const passages = T.TOEIC_SETS.flatMap(s => s.questions.filter(q => q.no <= 2).map(q => q.text))
  const list = R.readingSentences(passages)
  assert.ok(list.length >= passages.length * 3)
  assert.ok(list.every(s => /[.!?]$/.test(s) && s.split(/\s+/).length >= 4))
  assert.ok(list.every(s => passages.some(p => p.includes(s))))
  assert.deepEqual(R.readingSentences(['Hello there. This is a longer sentence here. Ok.']), ['This is a longer sentence here.'])
})

test('발음 확인 화면은 한계를 알리고 음성 인식이 없는 브라우저에서도 그립니다', () => {
  const view = readFileSync(new URL('../src/views/ReadCheck.tsx', import.meta.url), 'utf8')
  assert.ok(view.includes('음성 인식이 못 알아들은 단어라서 발음이 틀렸다는 뜻은 아니에요'))
  assert.ok(view.includes('(인식 안 됨)'), '밑줄만이 아니라 숨김 글로도 알립니다')
  const read = readFileSync(new URL('../src/views/ReadAloud.tsx', import.meta.url), 'utf8')
  assert.ok(read.includes('canUseRecognition(mode)') && read.includes('발음 확인은 하지 않아요'))
  const toeic = readFileSync(new URL('../src/views/ToeicMock.tsx', import.meta.url), 'utf8')
  assert.ok(toeic.includes("part.kind === 'read' && transcripts[q.no] && <ReadCheck"))
})
