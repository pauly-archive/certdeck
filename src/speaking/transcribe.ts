import { localSpeechSupported } from './localSpeech.ts'
import type { CaptureMode } from './media'

// Browser speech recognition. The browser may use its own online service.
// The transcript remains in memory and is not sent to CertDeck.
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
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

export function recognitionError(code: string): string {
  switch (code) {
    case 'not-allowed': case 'service-not-allowed': return '음성 인식 권한 또는 서비스가 차단되었습니다.'
    case 'audio-capture': return '음성 인식이 마이크를 열지 못했습니다. 인식만 테스트하거나 이어폰을 다시 연결해 주세요.'
    case 'network': return '브라우저 음성 인식 서비스에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'
    case 'no-speech': return '음성 인식 서비스가 말소리를 감지하지 못했습니다.'
    case 'language-not-supported': return '이 브라우저에서 영어 음성 인식을 지원하지 않습니다.'
    case 'unsupported': return '이 브라우저에서 음성 인식을 지원하지 않습니다.'
    default: return '음성 인식을 시작하거나 계속할 수 없습니다.'
  }
}

export class Transcriber {
  private rec: Recognition | null = null
  private finals: string[] = []
  private interim = ''
  private active = false
  private failed = false
  private restart: ReturnType<typeof setTimeout> | null = null
  private complete: (() => void) | null = null
  error = ''
  listening = false
  onChange: ((text: string) => void) | null = null
  onStatus: (() => void) | null = null

  get text(): string {
    return [...this.finals, this.interim].join(' ').replace(/\s+/g, ' ').trim()
  }
  get blocked(): boolean { return this.failed }

  start(track?: MediaStreamTrack): boolean {
    this.stop()
    this.finals = []
    this.interim = ''
    this.failed = false
    this.error = ''
    this.onChange?.('')
    const C = ctor()
    const fail = (code: string) => {
      this.failed = true
      this.listening = false
      this.error = recognitionError(code)
      this.onStatus?.()
    }
    if (!C) { fail('unsupported'); return false }
    let rec: Recognition
    try { rec = new C() } catch { fail('start'); return false }
    let retries = 0
    rec.lang = 'en-US'
    const mobile = /Android|iPhone|iPad|iPod|SamsungBrowser/i.test(typeof navigator === 'undefined' ? '' : navigator.userAgent)
    rec.continuous = !mobile
    rec.interimResults = true
    rec.onstart = () => {
      if (this.rec !== rec) return
      this.listening = true
      this.onStatus?.()
    }
    rec.onresult = e => {
      if (this.rec !== rec) return
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) this.finals.push(r[0].transcript)
        else interim += r[0].transcript + ' '
      }
      retries = 0
      this.interim = interim
      this.error = ''
      this.onChange?.(this.text)
      this.onStatus?.()
    }
    rec.onerror = e => {
      if (this.rec !== rec || !this.active) return
      if (e.error === 'no-speech') {
        this.error = recognitionError(e.error)
        this.onStatus?.()
      } else fail(e.error)
    }
    const begin = () => {
      // Newer browsers can recognize the exact audio track already being recorded.
      // Older implementations use the system microphone and may ignore the argument.
      try {
        if (!mobile && track?.readyState === 'live') rec.start(track)
        else rec.start()
        return true
      } catch (error) {
        if (track && ['TypeError', 'NotSupportedError'].includes((error as Error)?.name)) {
          try { rec.start(); return true } catch { /* report below */ }
        }
        fail('start')
        return false
      }
    }
    rec.onend = () => {
      if (this.rec !== rec) return
      this.listening = false
      if (this.interim) { this.finals.push(this.interim); this.interim = ''; this.onChange?.(this.text) }
      this.onStatus?.()
      if (!this.active) { this.complete?.(); return }
      if (this.failed) return
      // Mobile browsers can end immediately or after a pause; do not spin endlessly.
      if (++retries > 3) { fail('no-speech'); return }
      this.restart = setTimeout(() => {
        if (this.active && this.rec === rec) begin()
      }, 300)
    }
    this.rec = rec
    this.active = true
    return begin()
  }

  /** Graceful stop: allow the service to deliver the last finalized words. */
  finish(): Promise<string> {
    const rec = this.rec
    if (!rec) return Promise.resolve(this.text)
    this.active = false
    if (this.restart) clearTimeout(this.restart)
    if (!this.listening) return Promise.resolve(this.stop())
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(timer)
        this.complete = null
        resolve(this.stop())
      }
      const timer = setTimeout(finish, 1800)
      this.complete = finish
      try { rec.stop() } catch { finish() }
    })
  }

  /** Abort immediately on navigation or replay. */
  stop(): string {
    const text = this.text
    this.active = false
    this.listening = false
    if (this.restart) clearTimeout(this.restart)
    this.restart = null
    const rec = this.rec
    this.rec = null
    if (rec) {
      rec.onend = rec.onstart = rec.onresult = rec.onerror = null
      try { rec.abort() } catch { /* already stopped */ }
    }
    const complete = this.complete
    this.complete = null
    complete?.()
    return text
  }
}
