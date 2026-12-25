import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync, statSync } from 'node:fs'

// 로그인은 탭 세션 동안만 갑니다. 토큰이 없으면 포커스나 화면 복귀로 Google 로그인을 부르지 않습니다.
class MemoryStorage {
  data = new Map()
  getItem(k) { return this.data.get(k) ?? null }
  setItem(k, v) { this.data.set(k, String(v)) }
  removeItem(k) { this.data.delete(k) }
  clear() { this.data.clear() }
}
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true })
globalThis.window = new EventTarget()
const appended = []
const doc = new EventTarget()
doc.visibilityState = 'visible'
doc.createElement = tag => ({ tagName: tag })
doc.head = { appendChild: el => appended.push(el) }
globalThis.document = doc
const gsi = []
window.google = { accounts: { id: {
  initialize: o => gsi.push(['initialize', o]),
  prompt: () => gsi.push(['prompt']),
  renderButton: () => gsi.push(['renderButton']),
  disableAutoSelect: () => gsi.push(['disableAutoSelect']),
} } }
const fetches = []
globalThis.fetch = async u => { fetches.push(String(u)); return new Response(null, { status: 500 }) }

const S = await import('../src/lib/sync.ts')
const { saveProgress } = await import('../src/lib/scope.ts')

const token = (id, exp = Math.floor(Date.now() / 1000) + 3600) => 'x.' + Buffer.from(JSON.stringify({ sub: id, exp })).toString('base64url') + '.x'
const server = async (u, i = {}) => {
  if (String(u).endsWith('/me')) return Response.json({ data: { userId: 'a' } })
  if ((i.method ?? 'GET') === 'GET') return new Response(null, { status: 404 })
  return Response.json({ data: { version: 1 } })
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const sample = { answers: [{ cardId: 1, known: true, at: '2026-12-20T10:00:00Z' }], settings: { dark: false, shuffle: true } }

test('토큰이 없으면 포커스와 화면 복귀와 기록 변경에도 Google 로그인과 서버 요청을 하지 않습니다', async () => {
  await S.connect(token('a'), server)
  assert.equal(S.getCloud().status, 'synced')
  // 탭을 닫았다 연 것과 같습니다. 토큰은 sessionStorage 에만 있어 사라집니다.
  sessionStorage.clear()
  S.reloadAccount()
  assert.equal(S.getCloud().enabled, true)
  assert.equal(S.getCloud().status, 'reconnect')
  gsi.length = 0; appended.length = 0; fetches.length = 0
  const stop = S.startAutoSync(5)
  doc.dispatchEvent(new Event('visibilitychange'))
  for (const name of ['focus', 'pageshow', 'online']) window.dispatchEvent(new Event(name))
  saveProgress(sample)
  await wait(40)
  stop()
  assert.deepEqual(gsi, [], 'Google 로그인 도구를 부르지 않습니다')
  assert.equal(appended.length, 0, 'Google 로그인 스크립트를 불러오지 않습니다')
  assert.deepEqual(fetches, [], '서버에 요청하지 않습니다')
  assert.equal(S.getCloud().status, 'reconnect')
  assert.equal(S.currentToken(), null)
})

test('만료된 토큰은 지우고 다시 연결 상태로 둡니다', async () => {
  await S.connect(token('a'), server)
  sessionStorage.setItem('certdeck:id-token', JSON.stringify({ token: token('a', Math.floor(Date.now() / 1000) - 10), owner: 'a' }))
  S.reloadAccount()
  gsi.length = 0; fetches.length = 0
  const stop = S.startAutoSync(5)
  doc.dispatchEvent(new Event('visibilitychange'))
  await wait(20)
  stop()
  assert.equal(sessionStorage.getItem('certdeck:id-token'), null)
  assert.equal(S.getCloud().status, 'reconnect')
  assert.deepEqual(gsi, [])
  assert.deepEqual(fetches, [])
})

test('앱 코드에 Google 자동 로그인과 쿠키 쓰기가 없습니다', () => {
  const files = []
  const walk = dir => { for (const f of readdirSync(dir)) { const p = dir + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f)) files.push(p) } }
  walk(new URL('../src', import.meta.url).pathname)
  assert.ok(files.length > 10)
  for (const f of files) {
    const text = readFileSync(f, 'utf8')
    assert.ok(!text.includes('auto_select'), f + ' auto_select')
    assert.ok(!/\.prompt\(/.test(text), f + ' prompt()')
    assert.ok(!text.includes('resumeSession'), f + ' resumeSession')
    assert.ok(!text.includes('document.cookie'), f + ' cookie')
  }
  const sync = readFileSync(new URL('../src/lib/sync.ts', import.meta.url), 'utf8')
  assert.ok(sync.includes('sessionStorage.setItem(TOKEN_KEY'), '토큰은 sessionStorage 에만 둡니다')
  assert.ok(!/localStorage\.setItem\(TOKEN_KEY/.test(sync))
})
