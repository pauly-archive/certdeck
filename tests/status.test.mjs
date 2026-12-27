import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// 저장 상태 화면: 사용량 계산, 최근 문제 기록 추가와 비우기, 저장 공간이 가득 차도 깨지지 않음.
class MemoryStorage {
  data = new Map()
  full = false
  get length() { return this.data.size }
  key(i) { return [...this.data.keys()][i] ?? null }
  getItem(k) { return this.data.get(k) ?? null }
  setItem(k, v) { if (this.full) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e } this.data.set(k, String(v)) }
  removeItem(k) { this.data.delete(k) }
  clear() { this.data.clear() }
}
const storage = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true })
globalThis.window = new EventTarget()
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden' })

const St = await import('../src/lib/status.ts')
const S = await import('../src/lib/sync.ts')
const C = await import('../src/lib/common.ts')
const { saveProgress } = await import('../src/lib/scope.ts')

const token = id => 'x.' + Buffer.from(JSON.stringify({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.x'
const sample = n => ({ answers: [{ cardId: n, known: true, at: '2026-12-20T10:00:00Z' }], settings: { dark: false, shuffle: true } })

test('같은 주소 앱별 사용량과 합계와 5,242,880자 대비 비율을 셉니다', () => {
  const s = new MemoryStorage()
  s.setItem('certdeck:aice:v1', 'x'.repeat(100))
  s.setItem('certdeck:status-log', '[]')
  s.setItem('music-lab:settings', 'y')
  s.setItem('unknown', 'zz')
  const v = St.usageView(s)
  assert.equal(v.mine.app, 'certdeck')
  assert.equal(v.mine.keys, 2)
  assert.equal(v.mine.chars, ('certdeck:aice:v1'.length + 100 + 'certdeck:status-log'.length + 2))
  assert.equal(v.rows.find(r => r.app === '기타').keys, 1)
  assert.equal(v.total, v.rows.reduce((a, r) => a + r.chars, 0))
  assert.equal(v.percent, Math.round(v.total / (5 * 1024 * 1024) * 1000) / 10)
  assert.deepEqual(v.rows.map(r => r.app), [...C.KNOWN_APPS, '기타'])
})

test('저장 공간을 읽지 못해도 화면용 값은 null 로 돌아오고 예외를 던지지 않습니다', () => {
  const broken = { get length() { throw new Error('SecurityError') }, key: () => null, getItem: () => null }
  assert.equal(St.usageView(broken), null)
  assert.equal(St.usageView(null), null)
})

test('최근 문제는 앱 전체 키 하나에 남고 비우기로 지웁니다. 동기화하지 않습니다', () => {
  St.statusLog.clear()
  St.logProblem('import', '이 앱의 백업 파일이 아니에요.')
  assert.equal(St.statusLog.list()[0].kind, 'import')
  assert.ok(storage.getItem('certdeck:status-log').includes('import'))
  assert.equal(St.STATUS_LOG_KEY, 'certdeck:status-log')
  assert.ok(S.LOCAL_ONLY.has('status-log'))
  St.statusLog.clear()
  assert.equal(St.statusLog.list().length, 0)
  assert.equal(storage.getItem('certdeck:status-log'), null)
})

test('저장 공간이 가득 차도 최근 문제는 메모리에 남습니다', () => {
  St.statusLog.clear()
  storage.full = true
  try {
    St.logProblem('storage', '가득 참')
    assert.equal(St.statusLog.list().length, 1)
    assert.ok(St.isQuotaError(Object.assign(new Error('x'), { name: 'QuotaExceededError' })))
    assert.ok(St.isQuotaError({ code: 22 }))
    assert.ok(!St.isQuotaError(new Error('other')))
  } finally { storage.full = false; St.statusLog.clear() }
})

test('동기화 오류와 로그인 거절과 충돌을 기존 오류 처리 자리에서 남깁니다', async () => {
  St.statusLog.clear()
  const me = async u => String(u).endsWith('/me') ? Response.json({ data: { userId: 'a' } }) : new Response(null, { status: 404 })
  await S.connect(token('a'), me)
  saveProgress(sample(1))
  await S.syncNow(async () => new Response(null, { status: 500 }))
  assert.equal(St.statusLog.list()[0].kind, 'sync')
  await S.syncNow(async () => new Response(null, { status: 401 }))
  assert.equal(St.statusLog.list()[0].kind, 'auth')
  await S.connect(token('a'), me)
  await S.syncNow(async (u, i = {}) => (i.method ?? 'GET') === 'GET' ? Response.json({ data: { version: 5, value: { data: { progress: sample(2) } } } }) : new Response(null, { status: 409 }))
  assert.equal(St.statusLog.list()[0].kind, 'conflict')
  const stop = S.startAutoSync(5)
  window.dispatchEvent(new Event('certdeck:storage-error'))
  stop()
  assert.equal(St.statusLog.list()[0].kind, 'storage')
  St.statusLog.clear()
})

test('말하기 결과 저장 실패도 남기고 화면 코드는 저장 상태를 탭으로 엽니다', () => {
  const store = readFileSync(new URL('../src/speaking/resultStore.ts', import.meta.url), 'utf8')
  assert.ok(store.includes("logProblem('storage'"))
  const browser = readFileSync(new URL('../src/lib/browser.ts', import.meta.url), 'utf8')
  assert.ok(browser.includes(":storage-error'"))
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.ok(app.includes('<StorageStatus/>') && app.includes('저장 상태'))
})
