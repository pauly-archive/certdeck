import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync, statSync } from 'node:fs'

// 주간 링크 점검(pauly-api)이 읽는 경로 목록. 빌드하면 public/ 이 그대로 dist/routes.json 이 됩니다.
test('경로 목록은 첫 화면 하나이고 바뀌는 값이 없습니다', () => {
  const routes = JSON.parse(readFileSync(new URL('../public/routes.json', import.meta.url), 'utf8'))
  assert.deepEqual(routes, { app: 'certdeck', routes: [''] })
})

test('화면 주소는 해시만 바꾸고 실제 경로는 첫 화면 하나입니다', () => {
  const files = []
  const walk = dir => { for (const f of readdirSync(dir)) { const p = dir + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f)) files.push(p) } }
  walk(new URL('../src', import.meta.url).pathname)
  for (const f of files) {
    const text = readFileSync(f, 'utf8')
    if (f.endsWith('/src/App.tsx')) {
      // 해시(#/cards 같은)만 바꾸므로 GitHub Pages 에 경로별 파일이 필요 없고 routes.json 도 그대로입니다.
      assert.match(text, /const TAB_PATHS=\['','study','cards','stats','speaking','storage'\]/)
      assert.doesNotMatch(text, /pushState\([^)]*'\//, '경로를 바꾸는 pushState 는 쓰지 않습니다')
      continue
    }
    for (const word of ['pushState', 'replaceState', 'hashchange', 'popstate', 'location.hash']) assert.ok(!text.includes(word), `${f} ${word}`)
  }
})
