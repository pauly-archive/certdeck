import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectPlatform } from '../src/speaking/platform.ts'
import { joinResults, Transcriber, recognitionError, recognitionDraining } from '../src/speaking/transcribe.ts'
import { defaultCaptureMode } from '../src/speaking/media.ts'
import { recognitionTimeout } from '../src/speaking/localSpeech.ts'
import { clearSpeechLog, logSpeech, speechDiagnostics, speechEvents } from '../src/speaking/speechLog.ts'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15'
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function waitFor(check, ms = 3000) {
  const end = Date.now() + ms
  while (!check()) { if (Date.now() > end) throw new Error('시간 초과'); await sleep(10) }
}

function withNavigator(t, value) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value })
  t.after(() => Object.defineProperty(globalThis, 'navigator', old))
}

// 브라우저 음성 인식 흉내. 만든 순서대로 instances 에 쌓입니다.
function fakeSpeech(t, extra = {}) {
  const instances = []
  class Speech {
    constructor() { this.calls = []; instances.push(this) }
    start(...args) { this.calls.push(['start', ...args]); this.onstart?.() }
    stop() { this.calls.push(['stop']) }
    abort() { this.calls.push(['abort']) }
    say(...parts) { this.onresult?.({ resultIndex: 0, results: parts.map(p => Object.assign([{ transcript: p }], { isFinal: true })) }) }
    end() { this.onend?.() }
  }
  globalThis.window = { webkitSpeechRecognition: Speech, ...extra }
  t.after(() => delete globalThis.window)
  return instances
}

test('기기를 아이폰, 아이패드, 삼성 인터넷, 안드로이드, 컴퓨터로 나눕니다', () => {
  assert.equal(detectPlatform(IPHONE, 5), 'ios')
  assert.equal(detectPlatform(IPAD, 5), 'ios')
  assert.equal(detectPlatform(IPAD, 0), 'desktop')
  assert.equal(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) CriOS/140.0 Mobile/15E148', 5), 'ios')
  assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 15; SM-X710) SamsungBrowser/28.0 Chrome/130.0 Safari/537.36', 10), 'samsung')
  assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36', 5), 'android')
  assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36', 0), 'desktop')
})

test('결과 조각을 겹치지 않게 하나로 합칩니다', () => {
  assert.equal(joinResults(['I like', ' coffee shops']), 'I like coffee shops')
  // 안드로이드 Chrome 처럼 앞 내용을 다시 담아 오는 경우
  assert.equal(joinResults(['I like', 'I like coffee', 'I like coffee shops near my house']), 'I like coffee shops near my house')
  assert.equal(joinResults(['Hello.', 'hello', 'How are you']), 'Hello. How are you')
  assert.equal(joinResults(['', '  ', 'Yes']), 'Yes')
})

test('기본 방식은 아이폰이면 애플 음성 인식만, 그 밖은 녹음과 함께입니다', t => {
  fakeSpeech(t)
  assert.equal(defaultCaptureMode('ios'), 'recognize')
  assert.equal(defaultCaptureMode('desktop'), 'both')
  assert.equal(defaultCaptureMode('android'), 'both')
  delete globalThis.window
  // 아이폰인데 음성 인식이 없으면 녹음 쪽으로 바꿉니다.
  assert.notEqual(defaultCaptureMode('ios'), 'recognize')
})

test('아이폰 권한 오류는 Siri 와 받아쓰기 켜기를 알려 줍니다', () => {
  assert.match(recognitionError('service-not-allowed', 'ios'), /Siri 또는 받아쓰기/)
  assert.doesNotMatch(recognitionError('service-not-allowed', 'desktop'), /Siri/)
})

test('일시적인 오류와 빈 세션 뒤에도 답변이 끝날 때까지 다시 듣습니다', async t => {
  withNavigator(t, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0', maxTouchPoints: 0 })
  const all = fakeSpeech(t)
  const rec = new Transcriber()
  assert.equal(rec.start(), true)
  assert.equal(all[0].continuous, true)
  assert.deepEqual(all[0].calls, [['start']])
  all[0].say('I usually go to a cafe')
  for (const code of ['network', 'aborted', 'no-speech']) {
    const n = all.length
    const s = all.at(-1)
    s.onerror({ error: code })
    s.end()
    await waitFor(() => all.length > n)
  }
  assert.equal(rec.blocked, false)
  assert.ok(all.length >= 3, '다시 시작한 세션 수 ' + all.length)
  all.at(-1).say('near my house')
  assert.equal(rec.text, 'I usually go to a cafe near my house')
  // 권한 거부는 이 답변에서 더 시도하지 않습니다.
  all.at(-1).onerror({ error: 'not-allowed' })
  all.at(-1).end()
  await sleep(50)
  const count = all.length
  await sleep(300)
  assert.equal(all.length, count)
  assert.equal(rec.blocked, true)
  rec.stop()
})

test('고른 마이크 트랙은 컴퓨터에서만 넘기고 실패하면 시스템 마이크로 바꿉니다', async t => {
  withNavigator(t, { userAgent: 'Chrome/140.0', maxTouchPoints: 0 })
  const all = fakeSpeech(t)
  const track = { readyState: 'live' }
  const rec = new Transcriber()
  rec.start(track)
  assert.equal(all[0].calls[0][1], track)
  all[0].onerror({ error: 'audio-capture' })
  all[0].end()
  await waitFor(() => all.length > 1, 100)
  assert.equal(rec.blocked, false)
  assert.deepEqual(all[1].calls[0], ['start'])
  rec.stop()
})

test('아이폰은 짧은 세션을 합성 음성 직후에 열고 끊지 않습니다', async t => {
  withNavigator(t, { userAgent: IPHONE, maxTouchPoints: 5 })
  const spoken = []
  class Utterance { constructor(text) { this.text = text } }
  const synth = { speak(u) { spoken.push(u); setTimeout(() => u.onend?.(), 5) }, cancel() {} }
  globalThis.SpeechSynthesisUtterance = Utterance
  t.after(() => delete globalThis.SpeechSynthesisUtterance)
  const all = fakeSpeech(t, { speechSynthesis: synth })
  const rec = new Transcriber()
  assert.equal(rec.start({ readyState: 'live' }), true)
  assert.equal(all.length, 0, '합성 음성이 끝나기 전에는 시작하지 않음')
  await sleep(30)
  assert.equal(spoken.length, 1)
  assert.equal(spoken[0].volume, 0)
  assert.equal(all.length, 1)
  assert.equal(all[0].continuous, false)
  assert.deepEqual(all[0].calls, [['start']], '아이폰에는 트랙을 넘기지 않음')
  all[0].say('My favorite park')
  all[0].end()
  await sleep(30)
  assert.equal(spoken.length, 2, '다음 세션 전에도 합성 음성')
  assert.equal(all.length, 2)
  all[1].say('is near the river')
  const done = rec.finish()
  await sleep(10)
  assert.deepEqual(all[1].calls, [['start']], '끝낼 때 stop 이나 abort 를 부르지 않음')
  all[1].end()
  assert.equal(await done, 'My favorite park is near the river')
  assert.equal(recognitionDraining(), false)
})

test('아이폰에서 멈출 때는 세션이 스스로 끝나기를 기다린 뒤 다음 세션을 엽니다', async t => {
  withNavigator(t, { userAgent: IPHONE, maxTouchPoints: 5 })
  class Utterance { constructor(text) { this.text = text } }
  globalThis.SpeechSynthesisUtterance = Utterance
  t.after(() => delete globalThis.SpeechSynthesisUtterance)
  const all = fakeSpeech(t, { speechSynthesis: { speak(u) { setTimeout(() => u.onend?.(), 1) }, cancel() {} } })
  const first = new Transcriber()
  first.start()
  await sleep(20)
  assert.equal(all.length, 1)
  first.stop()
  assert.deepEqual(all[0].calls, [['start']], '끊지 않음')
  assert.equal(recognitionDraining(), true)
  // 다른 화면의 인식기도 앞 세션이 끝날 때까지 기다립니다.
  const second = new Transcriber()
  second.start()
  await sleep(30)
  assert.equal(all.length, 1)
  all[0].end()
  await sleep(30)
  assert.equal(recognitionDraining(), false)
  assert.equal(all.length, 2)
  const done = second.finish()
  all[1].end()
  assert.equal(await done, '')
})

test('기기 내 인식 시간 한도는 녹음 길이에 맞춰 늘어납니다', () => {
  assert.equal(recognitionTimeout(16000 * 30), 240_000)
  assert.equal(recognitionTimeout(16000 * 120), 480_000)
})

test('진단 기록에는 말한 내용이 들어가지 않고 개수가 제한됩니다', () => {
  clearSpeechLog()
  for (let i = 0; i < 400; i++) logSpeech('end', 'silent ' + i)
  assert.equal(speechEvents().length, 300)
  const text = speechDiagnostics({ '기기': '컴퓨터' }, Date.now())
  assert.match(text, /CertDeck 음성 인식 진단/)
  assert.match(text, /기기: 컴퓨터/)
  assert.ok(text.split('\n').length <= 130)
  clearSpeechLog()
  assert.equal(speechEvents().length, 0)
})

test('모바일의 빈 중간 결과는 직전 문장을 지우지 않고 종료 이벤트 누락을 복구합니다', async t => {
  withNavigator(t, {userAgent:'Android Chrome'})
  const all = fakeSpeech(t)
  const tr = new Transcriber()
  tr.start()
  all[0].say('keep this')
  all[0].say('')
  assert.equal(tr.text,'keep this')
  all[0].onerror({error:'network'})
  await waitFor(()=>all.length === 2,4000)
  all[1].say('next')
  assert.equal(tr.stop(),'keep this next')
})

test('아이폰의 시작 소리는 사용자가 켠 탭에서만 사용합니다', async t => {
  withNavigator(t, {userAgent:IPHONE})
  const old = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  const data = new Map()
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}})
  t.after(()=>{ if(old) Object.defineProperty(globalThis,'sessionStorage',old); else delete globalThis.sessionStorage })
  const {setAudiblePrime}=await import('../src/speaking/transcribe.ts')
  globalThis.SpeechSynthesisUtterance=class {}
  t.after(()=>delete globalThis.SpeechSynthesisUtterance)
  const volumes=[]
  const all=fakeSpeech(t,{speechSynthesis:{speak(u){ volumes.push(u.volume);u.onend() }}})
  assert.equal(setAudiblePrime(true),true)
  const tr=new Transcriber()
  tr.start()
  assert.deepEqual(volumes,[0.25])
  tr.stop()
  all[0].end()
  assert.equal(setAudiblePrime(false),false)
})
