import { localSpeechSupported } from './localSpeech.ts'
import type { CaptureMode } from './media'
import { detectPlatform } from './platform.ts'
import type { Platform } from './platform.ts'
import { logSpeech } from './speechLog.ts'

// 브라우저 음성 인식(Web Speech API). Chrome 과 Edge 는 브라우저 회사의 음성 서버를,
// 아이폰과 아이패드는 애플 음성 인식(Siri, 받아쓰기)을 씁니다. 인식한 글은 메모리에만 두고 CertDeck 서버로 보내지 않습니다.
interface Alternative { transcript: string }
interface Result extends ArrayLike<Alternative> { isFinal: boolean }
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  onspeechstart?: (() => void) | null
  start(track?: MediaStreamTrack): void
  stop(): void
  abort(): void
}

type RecognitionCtor = new () => Recognition
function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function canTranscribe(): boolean { return ctor() !== null }
export function canUseRecognition(mode: CaptureMode): boolean { return mode === 'local' ? localSpeechSupported() : canTranscribe() }

export function recognitionError(code: string, platform: Platform = detectPlatform()): string {
  switch (code) {
    case 'not-allowed': case 'service-not-allowed':
      // WebKit 개발자 답변: 시스템 설정에서 Siri 나 받아쓰기를 켜야 음성 인식을 쓸 수 있습니다(WebKit 버그 225298).
      return platform === 'ios'
        ? '애플 음성 인식을 쓸 수 없습니다. 설정에서 Siri 또는 받아쓰기(일반 > 키보드)를 켜고, 이 사이트의 마이크와 음성 인식 권한을 허용한 뒤 다시 시도해 주세요.'
        : '음성 인식 권한 또는 서비스가 차단되었습니다. 브라우저의 마이크 권한을 확인해 주세요.'
    case 'audio-capture': return '음성 인식이 마이크를 열지 못했습니다. 다른 앱의 녹음이나 통화를 끝내고 다시 시도해 주세요.'
    case 'network': return '음성 인식 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요. 연결되면 이어서 인식합니다.'
    case 'no-speech': return '아직 말소리가 들리지 않습니다.'
    case 'language-not-supported': return '이 브라우저에서 영어 음성 인식을 지원하지 않습니다.'
    case 'unsupported': return '이 브라우저에서 음성 인식을 지원하지 않습니다.'
    case 'stalled': return '음성 인식이 계속 바로 끊깁니다. 마이크 테스트에서 다른 방식을 골라 보세요.'
    case 'deaf':
      return '듣는 동안 인식된 말이 없습니다. 아이폰에서 알려진 오류일 수 있습니다. 마이크 테스트에서 시작 소리를 켜거나, 마이크 테스트에서 녹음 + 기기 내 영어 인식을 골라 주세요.'
    default: return '음성 인식을 시작하거나 계속할 수 없습니다.'
  }
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim()

/**
 * 한 세션의 결과 조각을 글 하나로 합칩니다.
 * 안드로이드 Chrome 처럼 새 조각이 앞 내용을 다시 담아 오면 겹치지 않게 바꿔 끼우고,
 * 같은 조각이 그대로 다시 오면 한 번만 씁니다. 보통 브라우저처럼 따로따로 오면 차례로 잇습니다.
 */
export function joinResults(parts: ArrayLike<string>): string {
  let out = ''
  let last = ''
  for (let i = 0; i < parts.length; i++) {
    const t = (parts[i] ?? '').trim()
    const b = key(t)
    if (!b) continue
    const a = key(out)
    if (a && b.length > a.length && b.startsWith(a)) out = t
    else if (b === key(last)) continue
    else out = out ? out + ' ' + t : t
    last = t
  }
  return out.replace(/\s+/g, ' ').trim()
}

/**
 * 아이폰에서 세션을 시작하기 직전에 짧은 합성 음성을 소리 없이 냅니다.
 * WebKit 버그 321436 댓글 8, 9 에서 확인된 우회 방법(세션마다 직전에 합성 음성, 그 끝 직후 start)을 따릅니다.
 * 보고된 방법은 들리는 음성이었고, 소리 없는 음성으로도 되는지는 실제 기기에서 확인하지 못했습니다.
 */
export function audiblePrime() {
  try { return sessionStorage.getItem('certdeck:audible-prime') === 'yes' } catch { return false }
}
export function setAudiblePrime(enabled: boolean) {
  try { sessionStorage.setItem('certdeck:audible-prime', enabled ? 'yes' : 'no') } catch { /* 기본값 유지 */ }
  return audiblePrime()
}

function primeSpeech(done: () => void) {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') { done(); return }
  let fired = false
  const go = (how: string) => {
    if (fired) return
    fired = true
    clearTimeout(timer)
    logSpeech('prime', how)
    done()
  }
  // 합성 음성 대기열이 멈추는 일도 보고되어 있어(같은 버그 댓글 2) 오래 걸리면 대기열을 비우고 시작합니다.
  const timer = setTimeout(() => { try { synth.cancel() } catch { /* 무시 */ } go('timeout') }, 1500)
  try {
    const u = new SpeechSynthesisUtterance('Ready.')
    u.lang = 'en-US'
    u.volume = audiblePrime() ? 0.25 : 0
    u.rate = 1.2
    u.onend = () => go('end')
    u.onerror = () => go('error')
    synth.speak(u)
  } catch { go('error') }
}

// 이 오류는 다시 시도해도 풀리지 않으므로 이 답변에서는 멈춥니다.
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'language-not-supported', 'bad-grammar'])
// 결과도 끝남도 없이 멈춘 세션을 새 세션으로 바꾸는 시간(아이폰 제외).
const WATCHDOG_MS = 20_000
// 아이폰에서 앞 세션이 스스로 끝나기를 기다리는 가장 긴 시간.
const DRAIN_MS = 5000

// 아이폰: 듣기를 그만두었지만 끊지 않고 스스로 끝나기를 기다리는 세션.
// 브라우저의 음성 인식은 하나뿐이라 화면이 바뀌어도 모듈 하나에서 관리합니다.
let draining: Recognition | null = null
let drainWaiters: (() => void)[] = []
let drainTimer: ReturnType<typeof setTimeout> | null = null

function drained(rec: Recognition) {
  if (draining !== rec) return
  draining = null
  if (drainTimer) { clearTimeout(drainTimer); drainTimer = null }
  logSpeech('drained')
  const waiters = drainWaiters
  drainWaiters = []
  waiters.forEach(w => w())
}

function drain(rec: Recognition) {
  if (draining && draining !== rec) {
    const old = draining
    old.onend = null
    try { old.abort() } catch { /* already ended */ }
    logSpeech('cut', 'replaced')
    drained(old)
  }
  draining = rec
  rec.onend = () => drained(rec)
  logSpeech('drain')
}

function afterDrain(next: () => void) {
  if (!draining) { next(); return }
  drainWaiters.push(next)
  if (drainTimer) return
  drainTimer = setTimeout(() => {
    drainTimer = null
    const rec = draining
    if (!rec) return
    // 끝까지 끝나지 않으면 어쩔 수 없이 끊습니다.
    logSpeech('cut', 'drain-timeout')
    rec.onend = null
    try { rec.abort() } catch { /* already ended */ }
    drained(rec)
  }, DRAIN_MS)
}

/** 아이폰에서 아직 스스로 끝나기를 기다리는 세션이 있는지. */
export const recognitionDraining = (): boolean => draining !== null

export class Transcriber {
  private rec: Recognition | null = null
  private done: string[] = []
  private current = ''
  private active = false
  private failed = false
  private restart: ReturnType<typeof setTimeout> | null = null
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private complete: (() => void) | null = null
  private track: MediaStreamTrack | undefined
  private useTrack = false
  private quickEnds = 0
  private loggedWords = 0
  private platform: Platform = 'desktop'
  private run = 0
  private listenedMs = 0
  private listenStart = 0
  error = ''
  listening = false
  onChange: ((text: string) => void) | null = null
  onStatus: (() => void) | null = null

  get text(): string {
    return [...this.done, this.current].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  }
  get blocked(): boolean { return this.failed }

  /** track 은 사용자가 고른 마이크로 인식할 때만 넘깁니다. 컴퓨터 브라우저에서만 씁니다. */
  start(track?: MediaStreamTrack): boolean {
    this.stop()
    this.done = []
    this.current = ''
    this.failed = false
    this.error = ''
    this.quickEnds = 0
    this.loggedWords = 0
    this.listenedMs = 0
    this.onChange?.('')
    this.platform = detectPlatform()
    this.track = track
    this.useTrack = this.platform === 'desktop' && track?.readyState === 'live'
    logSpeech('start', this.platform + (this.useTrack ? ' track' : ''))
    if (!ctor()) { this.fail('unsupported'); return false }
    this.active = true
    this.spawn()
    return !this.failed
  }

  private fail(code: string) {
    this.failed = true
    this.setListening(false)
    this.error = recognitionError(code, this.platform)
    this.clearTimers()
    logSpeech('fail', code)
    this.onStatus?.()
  }

  private setListening(on: boolean) {
    if (on && !this.listening) this.listenStart = Date.now()
    if (!on && this.listening && this.listenStart) this.listenedMs += Date.now() - this.listenStart
    this.listening = on
  }

  private clearTimers() {
    if (this.restart) clearTimeout(this.restart)
    if (this.watchdog) clearTimeout(this.watchdog)
    this.restart = this.watchdog = null
  }

  private spawn() {
    if (!this.active || this.failed) return
    if (this.platform !== 'ios') { this.launch(); return }
    // 아이폰: 앞 세션이 스스로 끝난 뒤, 짧은 합성 음성 직후에 새 세션을 시작합니다(WebKit 버그 321436).
    const run = this.run
    afterDrain(() => {
      if (run !== this.run || !this.active) return
      primeSpeech(() => { if (run === this.run && this.active) this.launch() })
    })
  }

  private arm(rec: Recognition) {
    if (this.platform === 'ios') {
      if (this.watchdog) clearTimeout(this.watchdog)
      if (!this.text) this.watchdog = setTimeout(() => {
        if (this.active && !this.failed && this.rec === rec && !this.text) {
          this.error = recognitionError('deaf', 'ios')
          logSpeech('silent-hint')
          this.onStatus?.()
        }
      }, 12000)
      return
    }
    if (this.watchdog) clearTimeout(this.watchdog)
    this.watchdog = setTimeout(() => {
      this.watchdog = null
      if (!this.active || this.rec !== rec) return
      logSpeech('watchdog')
      if (this.current) { this.done.push(this.current); this.current = '' }
      rec.onend = rec.onstart = rec.onresult = rec.onerror = null
      try { rec.stop() } catch { /* already ended */ }
      this.rec = null
      this.setListening(false)
      this.spawn()
    }, WATCHDOG_MS)
  }

  private launch() {
    const C = ctor()
    if (!C) { this.fail('unsupported'); return }
    let rec: Recognition
    try { rec = new C() } catch { this.fail('start'); return }
    const run = this.run
    rec.lang = 'en-US'
    // 아이폰은 짧은 세션을 스스로 끝나게 두는 방식만 안정적이었다는 보고가 있고(WebKit 버그 321436),
    // 삼성 인터넷은 연속 모드에서 바로 끝나는 일이 있어 짧은 세션을 씁니다. 나머지는 연속 모드입니다.
    rec.continuous = this.platform !== 'ios' && this.platform !== 'samsung'
    rec.interimResults = true
    const startedAt = Date.now()
    let heard = false
    let retryNow = false
    rec.onstart = () => {
      if (this.rec !== rec) return
      this.setListening(true)
      logSpeech('onstart', Date.now() - startedAt)
      this.arm(rec)
      this.onStatus?.()
    }
    rec.onspeechstart = () => { if (this.rec === rec) logSpeech('speechstart') }
    rec.onresult = e => {
      if (this.rec !== rec) return
      const parts: string[] = []
      for (let i = 0; i < e.results.length; i++) parts.push(e.results[i]?.[0]?.transcript ?? '')
      const text = joinResults(parts)
      if (!text && this.platform !== 'desktop') return
      this.current = text
      if (!heard) logSpeech('first-result', Date.now() - startedAt)
      heard = true
      this.quickEnds = 0
      if (!this.failed && this.error) this.error = ''
      const count = this.text ? this.text.split(' ').length : 0
      if (count >= this.loggedWords + 10) { this.loggedWords = count; logSpeech('words', count) }
      this.arm(rec)
      this.onChange?.(this.text)
      this.onStatus?.()
    }
    rec.onerror = e => {
      if (this.rec !== rec) return
      logSpeech('error', e.error)
      if (!this.active) return
      if (FATAL.has(e.error)) { this.fail(e.error); return }
      if (e.error === 'audio-capture') {
        // 고른 마이크 트랙으로 실패했으면 다음 세션은 시스템 마이크로 합니다.
        if (this.useTrack) { this.useTrack = false; retryNow = true; logSpeech('fallback', 'system-mic'); return }
        this.fail(e.error)
        return
      }
      if (e.error === 'network') { this.error = recognitionError('network', this.platform); this.onStatus?.() }
      else if (e.error === 'no-speech' && !this.text) { this.error = recognitionError('no-speech', this.platform); this.onStatus?.() }
      // 일부 안드로이드 브라우저는 오류 뒤 end를 보내지 않습니다.
      if (this.platform === 'android' || this.platform === 'samsung') {
        if (this.watchdog) clearTimeout(this.watchdog)
        this.watchdog = setTimeout(() => {
          if (!this.active || this.rec !== rec || this.failed) return
          logSpeech('missing-end')
          try { rec.abort() } catch { /* 이미 종료됨 */ }
          if (this.rec === rec) rec.onend?.()
        }, 1500)
      }
      // no-speech, aborted 같은 일시적인 오류는 세션이 끝나면 다시 시작합니다.
    }
    rec.onend = () => {
      if (this.rec !== rec) return
      this.rec = null
      this.setListening(false)
      if (this.watchdog) { clearTimeout(this.watchdog); this.watchdog = null }
      logSpeech('end', (heard ? 'heard ' : 'silent ') + (Date.now() - startedAt))
      if (this.current) { this.done.push(this.current); this.current = '' }
      this.onChange?.(this.text)
      this.onStatus?.()
      if (!this.active) { this.complete?.(); return }
      if (this.failed) return
      // 답변하는 동안에는 그만두지 않습니다. 바로 끝나는 일이 되풀이될 때만 점점 늦춰 다시 시작합니다.
      const quick = !retryNow && !heard && Date.now() - startedAt < 1500
      this.quickEnds = quick ? this.quickEnds + 1 : 0
      if (this.quickEnds >= 6) { this.error = recognitionError('stalled', this.platform); this.onStatus?.() }
      const delay = this.quickEnds ? Math.min(4000, 250 * 2 ** this.quickEnds) : 0
      this.restart = setTimeout(() => {
        this.restart = null
        if (this.active && run === this.run) { logSpeech('restart', delay); this.spawn() }
      }, delay)
    }
    this.rec = rec
    if (this.platform !== 'desktop') this.arm(rec)
    try {
      if (this.useTrack && this.track?.readyState === 'live') rec.start(this.track)
      else rec.start()
    } catch (error) {
      if (this.useTrack && ['TypeError', 'NotSupportedError'].includes((error as Error)?.name)) {
        this.useTrack = false
        try { rec.start(); return } catch { /* report below */ }
      }
      this.rec = null
      this.fail('start')
    }
  }

  /** 마지막 말까지 받도록 부드럽게 멈춥니다. */
  finish(): Promise<string> {
    const rec = this.rec
    this.active = false
    this.clearTimers()
    const ios = this.platform === 'ios'
    if (!rec || !this.listening) return Promise.resolve(this.end())
    logSpeech('finish')
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(timer)
        this.complete = null
        resolve(this.end())
      }
      // 아이폰은 세션을 끊으면 다음 세션이 듣지 못하므로 stop 을 부르지 않고 스스로 끝나기를 기다립니다.
      const timer = setTimeout(finish, ios ? 2500 : 1800)
      this.complete = finish
      if (ios) return
      try { rec.stop() } catch { finish() }
    })
  }

  private end(): string {
    if (this.platform === 'ios' && !this.failed && !this.text && this.listenedMs + (this.listening ? Date.now() - this.listenStart : 0) > 15_000) {
      this.error = recognitionError('deaf', this.platform)
      logSpeech('deaf-hint')
    }
    return this.stop()
  }

  /** 화면을 떠나거나 질문을 다시 들을 때 바로 멈춥니다. */
  stop(): string {
    const text = this.text
    this.active = false
    this.setListening(false)
    this.clearTimers()
    this.run++
    const rec = this.rec
    this.rec = null
    if (rec) {
      rec.onstart = rec.onresult = rec.onerror = null
      rec.onspeechstart = null
      if (this.platform === 'ios') {
        // 끊으면 이후 세션이 듣지 못하는 문제가 있어(WebKit 버그 321436) 스스로 끝날 때까지 둡니다.
        drain(rec)
      } else {
        rec.onend = null
        try { rec.abort() } catch { /* already stopped */ }
      }
    }
    const complete = this.complete
    this.complete = null
    complete?.()
    return text
  }
}
