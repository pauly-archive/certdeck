import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

// 기록 파일 공통 형식: 왕복, 다른 앱 거절, 예전 형식 읽기, 위험한 키 거르기, 가져오기 전 사본 남기기.
class MemoryStorage {
  data = new Map()
  get length() { return this.data.size }
  key(i) { return [...this.data.keys()][i] ?? null }
  getItem(k) { return this.data.get(k) ?? null }
  setItem(k, v) { this.data.set(k, String(v)) }
  removeItem(k) { this.data.delete(k) }
  clear() { this.data.clear() }
}
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true })
globalThis.window = new EventTarget()

const B = await import('../src/lib/backup.ts')
const C = await import('../src/lib/common.ts')
const { records, saveProgress, selectOwner } = await import('../src/lib/scope.ts')

const now = new Date('2026-12-25T03:00:00Z')
const sample = (id, dark = false) => ({ answers: [{ cardId: id, known: true, at: '2026-12-20T10:00:00Z' }], settings: { dark, shuffle: true } })
beforeEach(() => { localStorage.clear(); selectOwner(null) })

test('내보낸 파일을 다시 읽으면 같은 기록이고 공통 형식 이름을 씁니다', () => {
  saveProgress(sample(1))
  const file = B.exportFile(now)
  assert.equal(file.name, 'certdeck-backup-2026-12-25.json')
  const raw = JSON.parse(file.text)
  assert.deepEqual(Object.keys(raw), ['format', 'version', 'app', 'kind', 'exportedAt', 'data'])
  assert.deepEqual([raw.format, raw.version, raw.app, raw.kind, raw.exportedAt], ['pauly-archive-backup', 1, 'certdeck', 'export', now.toISOString()])
  const read = B.readImport(file.text)
  assert.ok(read.ok)
  assert.deepEqual(read.data, { progress: sample(1) })
  assert.equal(read.dropped, 0)
  assert.equal(read.legacy, false)
})

test('지금 보고 있는 계정 공간만 내보냅니다', () => {
  saveProgress(sample(1))
  selectOwner('a')
  saveProgress(sample(2))
  assert.deepEqual(JSON.parse(B.exportFile(now).text).data, { progress: sample(2) })
  selectOwner(null)
  assert.deepEqual(JSON.parse(B.exportFile(now).text).data, { progress: sample(1) })
})

test('다른 앱 파일과 다른 버전과 깨진 JSON 은 이유와 함께 거절합니다', () => {
  const other = C.backupText(C.makeBackup('art-lab', { progress: sample(1) }, 'export', now))
  const wrongApp = B.readImport(other)
  assert.ok(!wrongApp.ok && wrongApp.error.includes('다른 앱'))
  const v2 = B.readImport(JSON.stringify({ ...JSON.parse(B.exportFile(now).text), version: 2 }))
  assert.ok(!v2.ok && v2.error.includes('버전'))
  const broken = B.readImport('{')
  assert.ok(!broken.ok && broken.error.includes('JSON'))
  const unknown = B.readImport(JSON.stringify({ hello: 1 }))
  assert.ok(!unknown.ok)
  const empty = B.readImport(C.backupText(C.makeBackup('certdeck', {}, 'export', now)))
  assert.ok(!empty.ok && empty.error.includes('기록이 없어요'))
})

test('예전 충돌 백업 모양도 읽습니다', () => {
  const old = JSON.stringify({ app: 'certdeck', exportedAt: '2026-12-20T00:00:00.000Z', data: { progress: sample(7) } }, null, 2)
  const read = B.readImport(old)
  assert.ok(read.ok && read.legacy)
  assert.deepEqual(read.data, { progress: sample(7) })
  assert.equal(read.exportedAt, '2026-12-20T00:00:00.000Z')
  // 남아 있던 예전 모양 사본은 공통 형식 파일로 바꿔 내려받습니다.
  localStorage.setItem(B.conflictKey(), old)
  const file = B.conflictFile(now)
  assert.equal(file.name, 'certdeck-conflict-backup-2026-12-20.json')
  const raw = JSON.parse(file.text)
  assert.deepEqual([raw.format, raw.kind, raw.exportedAt], ['pauly-archive-backup', 'conflict-backup', '2026-12-20T00:00:00.000Z'])
  assert.deepEqual(raw.data, { progress: sample(7) })
})

test('__proto__ 같은 키와 모르는 키와 모양이 틀린 기록은 버리고 그 수를 셉니다', () => {
  const text = '{"format":"pauly-archive-backup","version":1,"app":"certdeck","kind":"export","exportedAt":"2026-12-25T00:00:00.000Z","data":{"__proto__":{"polluted":1},"constructor":1,"a:b":1,"speaking-results:v1":[],"progress":' + JSON.stringify(sample(3)) + '}}'
  const read = B.readImport(text)
  assert.ok(read.ok)
  assert.deepEqual(Object.keys(read.data), ['progress'])
  assert.equal(read.dropped, 4)
  assert.equal({}.polluted, undefined)
  const bad = B.readImport(C.backupText(C.makeBackup('certdeck', { progress: { answers: [{ cardId: -1 }], settings: {} } }, 'export', now)))
  assert.ok(!bad.ok && bad.error.includes('1개'))
})

test('가져오기 전에 지금 기록을 충돌 사본으로 남기고 같은 항목은 파일이 이깁니다', () => {
  saveProgress(sample(1))
  let changed = 0
  const count = () => changed++
  window.addEventListener('certdeck:changed', count)
  const read = B.readImport(C.backupText(C.makeBackup('certdeck', { progress: sample(9, true) }, 'export', now)))
  assert.ok(read.ok)
  B.applyImport(read.data, now)
  window.removeEventListener('certdeck:changed', count)
  assert.deepEqual(records(), { progress: sample(9, true) })
  assert.equal(changed, 1, '자동 동기화가 올리도록 알립니다')
  const copy = JSON.parse(B.conflictFile(now).text)
  assert.equal(copy.kind, 'conflict-backup')
  assert.deepEqual(copy.data, { progress: sample(1) })
  // 사본은 계정 공간마다 따로 둡니다.
  selectOwner('a')
  assert.equal(B.conflictFile(now), null)
})

test('충돌 사본 저장은 공통 형식이고 깨진 사본은 내용을 그대로 내려받습니다', () => {
  B.preserve({ progress: sample(4) }, now)
  const raw = JSON.parse(localStorage.getItem('certdeck:conflict-backup'))
  assert.deepEqual([raw.format, raw.version, raw.app, raw.kind], ['pauly-archive-backup', 1, 'certdeck', 'conflict-backup'])
  localStorage.setItem('certdeck:conflict-backup', '{broken')
  assert.deepEqual(B.conflictFile(now), { name: 'certdeck-conflict-backup-2026-12-25.json', text: '{broken' })
})
