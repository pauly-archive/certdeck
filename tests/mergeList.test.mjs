import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mergeList} from '../src/lib/mergeList.ts'
test('분리한 결과 목록은 최초 합치기와 삭제를 처리하고 동시 편집과 한도 초과를 거부합니다',()=>{
 const a={id:'a',at:'2025-01-01'}, b={id:'b',at:'2026-01-01'}
 const merge=(base,l,r,max=50)=>mergeList(base,l,r,x=>x.id,x=>x.at,max)
 assert.deepEqual(merge([],[a],[b]),[b,a])
 assert.deepEqual(merge([a],[],[a,b]),[b])
 assert.deepEqual(merge([a],[a],[]),[])
 assert.throws(()=>merge([a],[],[{...a,at:b.at}]))
 assert.throws(()=>merge([],[a],[b],1))
})
