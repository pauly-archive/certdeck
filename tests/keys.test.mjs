import assert from 'node:assert/strict'
import { test } from 'node:test'

const { studyKeyAction } = await import('../src/lib/keys.ts')
const div = { tagName: 'DIV' }

test('스페이스와 엔터는 카드를 뒤집습니다', () => {
  assert.equal(studyKeyAction({ key: ' ', target: div }, false), 'flip')
  assert.equal(studyKeyAction({ key: 'Enter', target: div }, true), 'flip')
  assert.equal(studyKeyAction({ key: 'Spacebar' }, false), 'flip')
})

test('채점 키는 카드를 뒤집은 뒤에만 동작합니다', () => {
  for (const key of ['1', 'ArrowLeft']) {
    assert.equal(studyKeyAction({ key, target: div }, false), null)
    assert.equal(studyKeyAction({ key, target: div }, true), 'unknown')
  }
  for (const key of ['2', 'ArrowRight']) {
    assert.equal(studyKeyAction({ key, target: div }, false), null)
    assert.equal(studyKeyAction({ key, target: div }, true), 'known')
  }
  assert.equal(studyKeyAction({ key: '3', target: div }, true), null)
})

test('글 입력 칸과 버튼과 브라우저 단축키와 반복 입력은 건드리지 않습니다', () => {
  for (const tagName of ['INPUT', 'textarea', 'SELECT']) assert.equal(studyKeyAction({ key: '1', target: { tagName } }, true), null)
  assert.equal(studyKeyAction({ key: ' ', target: { tagName: 'DIV', isContentEditable: true } }, false), null)
  for (const tagName of ['BUTTON', 'A', 'SUMMARY']) assert.equal(studyKeyAction({ key: 'Enter', target: { tagName } }, false), null)
  assert.equal(studyKeyAction({ key: '2', target: { tagName: 'BUTTON' } }, true), 'known')
  assert.equal(studyKeyAction({ key: '2', ctrlKey: true }, true), null)
  assert.equal(studyKeyAction({ key: 'ArrowLeft', metaKey: true }, true), null)
  assert.equal(studyKeyAction({ key: '1', altKey: true }, true), null)
  assert.equal(studyKeyAction({ key: ' ', repeat: true }, false), null)
})
