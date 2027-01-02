import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const dir = new URL('../src/views/', import.meta.url)
const views = readdirSync(dir).filter(f => f.endsWith('.tsx')).map(f => [f, readFileSync(new URL(f, dir), 'utf8')])

// 디자인 규칙: 이모지와 영어 꾸밈 글자를 쓰지 않는다.
test('화면 코드에 이모지와 영어 꾸밈 글자가 없습니다', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
  for (const [f, src] of [...views, ['Home.tsx', readFileSync(new URL('../src/components/Home.tsx', import.meta.url), 'utf8')]]) {
    assert.ok(!emoji.test(src), f)
    assert.ok(!/STUDY SESSION|CARD LIBRARY|STUDY INSIGHTS/.test(src), f)
  }
})

// 시험 시작 화면은 시작 버튼을 안내 접기보다 먼저 둔다.
test('시험 시작 화면에서 시작 버튼이 안내보다 앞에 있습니다', () => {
  const pick = f => views.find(([name]) => name === f)[1]
  const toeic = pick('ToeicMock.tsx'), opic = pick('OpicMock.tsx'), role = pick('OpicRoleplay.tsx')
  assert.ok(toeic.indexOf("'마이크 확인 중' : '시작'") < toeic.indexOf('<Guide title="녹음과 인식 안내">'))
  assert.ok(opic.indexOf("setStage('survey')}>설문 시작") < opic.indexOf('<Guide title="문항 구성과 저장 안내">'))
  assert.ok(role.indexOf('void begin()} disabled={busy}>시작') < role.indexOf('<Guide title="진행 방법 안내">'))
})
