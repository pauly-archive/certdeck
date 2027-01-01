import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseReviewText } from '../src/speaking/reviewParse.ts'
import { answerFeedback, estimate } from '../src/speaking/estimate.ts'

// 실제 사용자 답변이 아닌 시험용 글입니다.
const sample = `OPIc 모의고사 돌아보기

난이도 5단계, 재조정 후 5단계. 기본 연습 문항으로 15문항까지 진행했습니다.

예상 등급
IM2 ~ IM3 인식한 답변 기준

Q1 도입 자기소개
30초, 20단어, 약 3문장

Let's start the interview now. Tell me a little bit about yourself.

Hi, I'm a student. I live in Busan. I like music.

Q2 서베이 묘사 사는 곳
40초, 40단어, 약 6문장

Describe the place where you live. What does it look like?

My home is a small apartment near the beach. It is quiet and clean. I have two rooms. My favorite room is my bedroom because it is bright and cozy. I usually read books there.

Q3 서베이 과거 경험 사는 곳
5초

Tell me about a change you made to your home.

미응답

Q11 롤플레이 질문하기 공연 티켓
40초, 30단어, 약 5문장

Call the ticket office and ask three or four questions.

Hello. When does the concert start? How much is a ticket? Is there a student discount? Thank you.

Q12 롤플레이 문제 해결 공연 티켓
30초, 30단어, 약 5문장

You bought tickets for the wrong date. Offer two or three alternatives.

Hi, I bought the wrong date. Could I change it to tomorrow? Or could I get a refund? Thank you.

날짜	시험	결과	답변	삭제`

test('돌아보기 글을 문항별로 읽는다', () => {
  const p = parseReviewText(sample)
  assert.ok(p)
  assert.equal(p.saved, 'IM2 ~ IM3')
  assert.deepEqual(p.items.map(a => [a.no, a.type, a.answered]), [[1, 'intro', true], [2, 'describe', true], [3, 'past', false], [11, 'ask', true], [12, 'solve', true]])
  assert.equal(p.items[1].topic, '사는 곳')
  assert.equal(p.items[3].section, '롤플레이')
})

test('형식이 다르면 읽지 않는다', () => {
  assert.equal(parseReviewText('그냥 메모'), null)
})

test('문항 피드백이 과제 수행과 미응답을 구별한다', () => {
  const p = parseReviewText(sample)
  const f = new Map(p.items.map(a => [a.no, answerFeedback(a)]))
  assert.equal(f.get(3).verdict, 'none')
  assert.ok(f.get(11).good.some(x => x.includes('질문 표현이 3번')))
  assert.ok(f.get(12).good.some(x => x.includes('대안 표현이 2번')))
  assert.ok(f.get(2).good.some(x => x.includes('형용사')))
})

test('끊긴 문장과 망설임 말을 고칠 점으로 낸다', () => {
  const f = answerFeedback({ no: 5, type: 'describe', prompt: 'Describe your room.', seconds: 60,
    text: 'My room is uh. The. Umm it has the. Sorry. I keep some. Things to. And. My room is in the.' })
  assert.notEqual(f.verdict, 'good')
  assert.ok(f.fix.some(x => x.includes('끊긴 곳')))
})

test('답이 적으면 지금 기준 등급을 보류한다', () => {
  assert.equal(estimate(parseReviewText(sample).items), null)
})
