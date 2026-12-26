import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Recorder } from '../src/speaking/media.ts'
import { Transcriber } from '../src/speaking/transcribe.ts'

function fakeInput() {
  const track = { readyState: 'live', label: 'Fake mic', stop() { this.readyState = 'ended' }, addEventListener() {} }
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] }
  return { track, stream }
}
function mockNavigator(t, getUserMedia) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia } } })
  t.after(() => Object.defineProperty(globalThis, 'navigator', old))
}
class FakeRecorder {
  state = 'inactive'
  mimeType = 'audio/mp4'
  start() { this.state = 'recording' }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['voice'], { type: this.mimeType }) })
    this.onstop?.()
  }
}

test('선택한 마이크와 브라우저 고유 녹음 형식을 사용하고 입력을 해제한다', async t => {
  const { stream, track } = fakeInput()
  mockNavigator(t, async options => { assert.deepEqual(options.audio.deviceId, { exact: 'headset' }); assert.equal(options.audio.noiseSuppression.ideal, true); return stream })
  globalThis.MediaRecorder = FakeRecorder
  t.after(() => delete globalThis.MediaRecorder)
  const r = new Recorder()
  assert.equal(await r.open('headset'), true)
  assert.equal(r.track, track)
  assert.equal(r.start(), true)
  const blob = await r.stop()
  assert.equal(blob.type, 'audio/mp4')
  assert.equal(await blob.text(), 'voice')
  r.close()
  assert.equal(track.readyState, 'ended')
})

test('권한 거부와 요청 대기 중 화면 종료를 처리한다', async t => {
  const { stream, track } = fakeInput()
  let deliver
  let denied = true
  mockNavigator(t, () => denied ? Promise.reject(new DOMException('', 'NotAllowedError')) : new Promise(resolve => { deliver = resolve }))
  globalThis.MediaRecorder = FakeRecorder
  t.after(() => delete globalThis.MediaRecorder)
  const r = new Recorder()
  assert.equal(await r.open(), false)
  assert.match(r.error, /권한/)
  denied = false
  const pending = r.open()
  r.close()
  deliver(stream)
  assert.equal(await pending, false)
  assert.equal(track.readyState, 'ended')
})

test('영어 인식은 녹음과 동일한 트랙으로 시작하고 종료 시 최종 글을 받는다', async t => {
  let instance
  class Speech {
    constructor() { instance = this }
    start(track) { this.track = track; this.onstart?.() }
    stop() {
      this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'Hello world' }], { isFinal: true })] })
      this.onend?.()
    }
    abort() {}
  }
  globalThis.window = { SpeechRecognition: Speech }
  t.after(() => delete globalThis.window)
  const rec = new Transcriber()
  const { track } = fakeInput()
  assert.equal(rec.start(track), true)
  assert.equal(instance.track, track)
  assert.equal(await rec.finish(), 'Hello world')
  assert.equal(rec.listening, false)
})

test('음성 서비스 오류 뒤 다음 문항에서 다시 시도할 수 있다', t => {
  let instance
  class Speech {
    constructor() { instance = this }
    start() { this.onstart?.() }
    stop() {}
    abort() {}
  }
  globalThis.window = { webkitSpeechRecognition: Speech }
  t.after(() => delete globalThis.window)
  const rec = new Transcriber()
  rec.start()
  instance.onerror({ error: 'audio-capture' })
  assert.equal(rec.blocked, true)
  assert.match(rec.error, /마이크/)
  rec.start()
  assert.equal(rec.blocked, false)
  assert.equal(rec.error, '')
  rec.stop()
})

test('삼성 인터넷은 녹음 기반 인식을 우선 권장하고 브라우저 인식은 트랙 전달 없이 시작한다', async t => {
  const { preferLocalSpeech, hasAudibleInput } = await import('../src/speaking/localSpeech.ts')
  assert.equal(preferLocalSpeech('Mozilla/5.0 (Linux; Android 15) SamsungBrowser/28.0'), true)
  assert.equal(preferLocalSpeech('Chrome/140.0'), false)
  assert.equal(hasAudibleInput(new Float32Array(16000)), false)
  assert.equal(hasAudibleInput(new Float32Array(1600).fill(0.02)), true)
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Android SamsungBrowser/28' } })
  t.after(() => Object.defineProperty(globalThis, 'navigator', old))
  let args
  class Speech {
    start(...params) { args = params; this.onstart?.() }
    stop() {}
    abort() {}
  }
  globalThis.window = { webkitSpeechRecognition: Speech }
  t.after(() => delete globalThis.window)
  const rec = new Transcriber()
  rec.start(fakeInput().track)
  assert.deepEqual(args, [])
  rec.stop()
})
