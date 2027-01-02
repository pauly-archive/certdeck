import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { accountLabel, leftText, percentText } from '../src/lib/accountText.ts'

// 계정과 동기화 칸은 계정과 저장 상태 화면으로 옮겼고, 머리글 버튼 이름이 로그인 상태를 알려 준다.
test('머리글 버튼 이름은 로그인 전에는 로그인, 손볼 일이 있으면 그 상태, 나머지는 계정입니다', () => {
  assert.equal(accountLabel(false, 'off'), '로그인')
  assert.equal(accountLabel(true, 'synced'), '계정')
  assert.equal(accountLabel(true, 'syncing'), '계정')
  assert.equal(accountLabel(true, 'reconnect'), '다시 연결 필요')
  assert.equal(accountLabel(true, 'conflict'), '기록 충돌')
  assert.equal(accountLabel(true, 'error'), '동기화 오류')
})

test('로그인 남은 시간은 일, 시간, 분 가운데 읽기 쉬운 단위로 적습니다', () => {
  assert.equal(leftText(43200, false), '약 30일 남음')
  assert.equal(leftText(90, false), '약 1시간 남음')
  assert.equal(leftText(12, false), '약 12분 남음')
  assert.equal(leftText(null, false), '남은 시간을 알 수 없어요')
  assert.equal(leftText(500, true), '다시 연결해야 해요')
})

test('저장 공간 비율은 아주 작아도 0%로 보이지 않습니다', () => {
  assert.equal(percentText(0, 0), '0%')
  assert.equal(percentText(120, 0), '0.1% 미만')
  assert.equal(percentText(300000, 5.7), '5.7%')
})

test('계정 칸은 모든 화면 위가 아니라 계정과 저장 상태 화면 안에 있고, 위에는 알림만 둡니다', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.ok(!app.includes('<Cloud '))
  assert.ok(app.includes('<AccountNotice'))
  const view = readFileSync(new URL('../src/views/StorageStatus.tsx', import.meta.url), 'utf8')
  assert.ok(view.includes('<AccountSection'))
})
