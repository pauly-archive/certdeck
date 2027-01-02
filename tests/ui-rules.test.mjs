import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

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

// 사용자 결정(2027-01): certdeck 화면 문구는 해요체로 맞춘다.
// 실제 시험 설문 화면 문구를 옮긴 speaking/survey.ts 의 질문만 시험 말투(합쇼체)로 둔다.
test('화면 문구는 해요체이고 합니다체는 실제 시험 설문 질문에만 남습니다', () => {
  const root = fileURLToPath(new URL('../src/', import.meta.url))
  const files = []
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p) } }
  walk(root)
  const kinds = new Set([ts.SyntaxKind.StringLiteral, ts.SyntaxKind.NoSubstitutionTemplateLiteral, ts.SyntaxKind.TemplateHead,
    ts.SyntaxKind.TemplateMiddle, ts.SyntaxKind.TemplateTail, ts.SyntaxKind.JsxText])
  const formal = /[가-힣](니다|니까|십시오)/
  const found = [], exam = []
  for (const file of files) {
    const rel = file.slice(root.length).replaceAll('\\', '/')
    const text = readFileSync(file, 'utf8')
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = n => {
      if (kinds.has(n.kind) && formal.test(n.getText(sf))) (rel === 'speaking/survey.ts' ? exam : found).push(rel + ': ' + n.getText(sf).trim().slice(0, 60))
      n.forEachChild(visit)
    }
    visit(sf)
  }
  assert.deepEqual(found, [])
  assert.ok(exam.length > 0 && exam.every(t => /[?]/.test(t)), '설문에 남은 합쇼체는 질문 문장뿐입니다')
})
