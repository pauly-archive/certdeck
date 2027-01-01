import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// 같은 부모 아래 형제 요소가 같은 key 를 쓰면 React 가 동기화 상자를 계속 늘려 요청이 끝없이 반복됐다.
test('말하기 화면의 형제 요소 key 가 겹치지 않는다', () => {
  const src = readFileSync(new URL('../src/views/Speaking.tsx', import.meta.url), 'utf8')
  const keys = [...src.matchAll(/<(ListSync|ReviewRecovery)\s+key=\{([^}]+)\}/g)].map(m => m[2].trim())
  assert.equal(keys.length, 2)
  assert.notEqual(keys[0], keys[1])
})

test('삭제는 확인을 한 번 더 거친다', () => {
  const src = readFileSync(new URL('../src/views/Speaking.tsx', import.meta.url), 'utf8')
  assert.match(src, /삭제 확인/)
  assert.doesNotMatch(src, /답변 보기<\/button>\} <button[^>]*>삭제/)
})
