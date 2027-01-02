import {test} from 'node:test'
import assert from 'node:assert/strict'
import {copyGuestResults,readCompleteResults} from '../src/speaking/results.ts'
const row=(id,at='2026-12-20T00:00:00Z')=>({test:'opic',id,at,level:6,second:6,answered:15,checks:[]})
test('비로그인 말하기 기록을 복사해도 같은 ID의 계정 기록과 원본은 유지합니다',()=>{
 const a=row('a'),guest=[{...a,checks:['accuracy']},row('b','2026-12-29T00:00:00Z')]
 assert.deepEqual(copyGuestResults([a],guest),[guest[1],a])
 assert.deepEqual(copyGuestResults(copyGuestResults([a],guest),guest),[guest[1],a])
 assert.deepEqual(guest[0].checks,['accuracy'])
})
test('복사 한도와 알 수 없는 기록 형태에서 원본을 자동으로 삭제하지 않습니다',()=>{
 const current=Array.from({length:50},(_,i)=>row('a'+i))
 assert.throws(()=>copyGuestResults(current,[row('b')]))
 assert.throws(()=>readCompleteResults('[{"broken":true}]'))
 assert.throws(()=>readCompleteResults(JSON.stringify([row('a'),row('a')])))
 assert.deepEqual(readCompleteResults(JSON.stringify(current)),current)
})

import {parseRecoveredReview} from '../src/speaking/reviewArchive.ts'
test('복사한 돌아보기 원문에서 개인 답변을 제외한 요약만 복구합니다',()=>{
 const text='OPIc 모의고사 돌아보기\n난이도 6단계, 재조정 후 6단계. 기본 연습 문항으로 15문항까지 진행했습니다.\n## 예상 등급\n**IM2 ~ IM3** 인식한 답변 기준\nQ1 some private words'
 const r=parseRecoveredReview(text,'recovered-sample','2026-12-31T00:00:00Z')
 assert.deepEqual(r,{test:'opic',id:'recovered-sample',at:'2026-12-31T00:00:00Z',level:6,second:6,answered:15,checks:[],estimate:{low:'IM2',high:'IM3',method:'transcript'}})
 assert.deepEqual(parseRecoveredReview(text.replace('~','\\~'),r.id,r.at),r)
 assert.ok(!JSON.stringify(r).includes('private words'))
 assert.throws(()=>parseRecoveredReview(text.replace('15문항','99문항'),'bad',r.at))
 assert.throws(()=>parseRecoveredReview('other text','bad',r.at))
})
test('해요체로 바뀐 돌아보기 원문과 예전 합니다체 원문을 똑같이 복구합니다',()=>{
 const old='OPIc 모의고사 돌아보기\n난이도 5단계, 재조정 후 4단계. 기본 연습 문항으로 12문항까지 진행했습니다.\n예상 등급\nIL ~ IM1 답변 시간 기준\nQ1 30초'
 const now=old.replace('진행했습니다','진행했어요')
 assert.deepEqual(parseRecoveredReview(now,'recovered-now','2027-01-02T00:00:00Z'),{...parseRecoveredReview(old,'recovered-now','2027-01-02T00:00:00Z')})
 assert.equal(parseRecoveredReview(now,'recovered-now','2027-01-02T00:00:00Z').answered,12)
})
