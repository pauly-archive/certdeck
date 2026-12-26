// Browser speech synthesis, a short cue tone and in-memory recording.
// Recordings never leave the page: they are Blob URLs revoked on exit.

let active: (() => void) | null = null
let audio: AudioContext | null = null

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
  const finish = active
  active = null
  finish?.()
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')
}

export function readingTime(text: string): number {
  return Math.max(2000, Math.round(text.split(/\s+/).length / 2.5 * 1000))
}

export function speak(text: string, rate = 0.95): Promise<void> {
  return new Promise(resolve => {
    if (!canSpeak()) { setTimeout(resolve, readingTime(text)); return }
    const synth = window.speechSynthesis
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = rate
    const voice = synth.getVoices().find(v => v.lang === 'en-US') ?? synth.getVoices().find(v => v.lang.startsWith('en'))
    if (voice) utterance.voice = voice
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (active === finish) active = null
      resolve()
    }
    const timer = setTimeout(finish, readingTime(text) / rate * 1.6 + 4000)
    active = finish
    utterance.onend = finish
    utterance.onerror = finish
    synth.speak(utterance)
  })
}

function context(): AudioContext | null {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Context) return null
    audio = audio ?? new Context()
    if (audio.state === 'suspended') void audio.resume()
  } catch { audio = null }
  return audio
}

// Call from a click handler so later speech and cue tones are allowed to play.
export function unlockAudio(): void {
  try {
    if (canSpeak() && !window.speechSynthesis.speaking) {
      const silent = new SpeechSynthesisUtterance(' ')
      silent.volume = 0
      window.speechSynthesis.speak(silent)
    }
  } catch { /* speech is optional */ }
  context()
}

export function beep(): Promise<void> {
  return new Promise(resolve => {
    try {
      const ctx = context()
      if (ctx) {
        const tone = ctx.createOscillator(), gain = ctx.createGain()
        tone.frequency.value = 880
        gain.gain.value = 0.12
        tone.connect(gain).connect(ctx.destination)
        tone.start()
        tone.stop(ctx.currentTime + 0.3)
      }
    } catch { /* the cue is optional */ }
    setTimeout(resolve, 450)
  })
}

import { localSpeechSupported } from './localSpeech.ts'
import type { NoiseLevel } from './noiseReduction.ts'
import { detectPlatform } from './platform.ts'
import type { Platform } from './platform.ts'
import { canTranscribe } from './transcribe.ts'
import { logSpeech } from './speechLog.ts'

// Device preference is shared by the test and exams in this tab only.
export type CaptureMode = 'both' | 'local' | 'record' | 'recognize'

/**
 * 기기별 기본 방식.
 * 아이폰: 애플 음성 인식만. 음성 인식이 켜지면 따로 연 마이크 녹음이 무음이 되는 문제가 보고되어 있습니다(WebKit 버그 321436 댓글 2).
 * 삼성 인터넷: 녹음 + 기기 내 인식. 그 밖: 녹음 + 브라우저 실시간 인식.
 */
export function defaultCaptureMode(platform: Platform = detectPlatform()): CaptureMode {
  if (platform === 'samsung' && localSpeechSupported()) return 'local'
  if (platform === 'ios') return canTranscribe() ? 'recognize' : localSpeechSupported() ? 'local' : 'record'
  return 'both'
}

// noiseReduction 은 마이크 테스트의 듣기 비교용입니다. 인식은 항상 원본 녹음으로 합니다.
export const captureSettings: { deviceId: string; mode: CaptureMode; noiseReduction: NoiseLevel } = { deviceId: '', noiseReduction: 'off', mode: defaultCaptureMode() }

export function microphoneError(error: unknown): string {
  const name = (error as { name?: string })?.name
  switch (name) {
    case 'NotAllowedError': case 'PermissionDeniedError': return '마이크 권한이 거부되었습니다. 브라우저와 기기 설정에서 마이크를 허용해 주세요.'
    case 'NotFoundError': case 'DevicesNotFoundError': return '사용할 수 있는 마이크가 없습니다. 이어폰 연결 또는 기기 마이크를 확인해 주세요.'
    case 'NotReadableError': case 'TrackStartError': case 'AbortError': return '마이크를 열지 못했습니다. 다른 앱의 녹음이나 통화를 종료하고 다시 시도해 주세요.'
    case 'OverconstrainedError': return '선택한 마이크가 연결되어 있지 않습니다. 기본 마이크를 다시 선택해 주세요.'
    case 'SecurityError': return '이 페이지에서 마이크 사용이 차단되었습니다. HTTPS 주소와 브라우저 권한을 확인해 주세요.'
    default: return '마이크 또는 녹음 장치에서 오류가 발생했습니다. 연결과 브라우저 설정을 확인해 주세요.'
  }
}

type AudioSession = { type: string }

export class Recorder {
  stream: MediaStream | null = null
  error = ''
  onError: ((message: string) => void) | null = null
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []
  private generation = 0
  private deviceId = ''
  private session: AudioSession | null = null
  private previousSessionType = ''

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
  }

  get track(): MediaStreamTrack | undefined {
    return this.stream?.getAudioTracks().find(t => t.readyState === 'live')
  }

  private fail(message: string) {
    this.error = message
    this.onError?.(message)
  }

  async open(deviceId = captureSettings.deviceId): Promise<boolean> {
    if (this.track && this.deviceId === deviceId) return true
    this.close()
    this.error = ''
    if (!Recorder.supported()) {
      this.fail('이 브라우저에서 녹음을 사용할 수 없습니다. HTTPS 주소를 Safari 또는 Chrome에서 직접 열어 주세요.')
      return false
    }
    // Safari's audio session, where exposed, allows playback and capture together.
    try {
      this.session = (navigator as Navigator & { audioSession?: AudioSession }).audioSession ?? null
      if (this.session) {
        this.previousSessionType = this.session.type
        this.session.type = 'play-and-record'
      }
    } catch { this.session = null }
    const generation = this.generation
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: { ideal: true }, noiseSuppression: { ideal: true }, autoGainControl: { ideal: true } }
      })
      if (generation !== this.generation) {
        stream.getTracks().forEach(track => track.stop())
        return false
      }
      this.stream = stream
      this.deviceId = deviceId
      if (!this.track) {
        this.close()
        this.fail('마이크 입력 트랙을 찾을 수 없습니다.')
        return false
      }
      this.track.addEventListener('ended', () => {
        if (this.stream === stream) this.fail('마이크 연결이 끊겼습니다. 이어폰 연결을 확인하고 다시 시도해 주세요.')
      })
      return true
    } catch (error) {
      logSpeech('mic-error', (error as { name?: string })?.name ?? 'unknown')
      if (generation === this.generation) {
        this.close()
        this.fail(microphoneError(error))
      }
      return false
    }
  }

  start(): boolean {
    this.discard()
    this.error = ''
    if (!this.track || !this.stream) {
      this.fail('사용할 수 있는 마이크 입력이 없습니다.')
      return false
    }
    try {
      const chunks: Blob[] = []
      // The browser chooses its native container (e.g. MP4 on Safari, WebM on Chrome).
      const rec = new MediaRecorder(this.stream)
      rec.ondataavailable = event => { if (event.data?.size) chunks.push(event.data) }
      rec.onerror = () => this.fail('녹음 중 오류가 발생했습니다. 마이크 테스트에서 녹음만 다시 확인해 주세요.')
      this.rec = rec
      this.chunks = chunks
      rec.start()
      return rec.state === 'recording'
    } catch (error) {
      this.discard()
      this.fail(microphoneError(error))
      return false
    }
  }

  get recording(): boolean {
    return !!this.rec && this.rec.state === 'recording' && !!this.track
  }

  stop(): Promise<Blob | null> {
    const rec = this.rec, chunks = this.chunks
    this.rec = null
    if (!rec) return Promise.resolve(null)
    const blob = () => chunks.length ? new Blob(chunks, { type: rec.mimeType || chunks[0].type }) : null
    if (rec.state === 'inactive') return Promise.resolve(blob())
    return new Promise(resolve => {
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        clearTimeout(timer)
        rec.onstop = null
        rec.ondataavailable = null
        rec.onerror = null
        const result = blob()
        if (!result) this.fail('녹음 데이터가 없습니다. 마이크 입력을 다시 확인해 주세요.')
        resolve(result)
      }
      const timer = setTimeout(finish, 2500)
      rec.onstop = finish
      try { rec.stop() } catch { finish() }
    })
  }

  discard(): void {
    const rec = this.rec
    this.rec = null
    if (rec) {
      rec.ondataavailable = null
      rec.onstop = null
      rec.onerror = null
      if (rec.state !== 'inactive') {
        try { rec.stop() } catch { /* already stopped */ }
      }
    }
  }

  close(): void {
    this.generation++
    this.discard()
    this.stream?.getTracks().forEach(track => track.stop())
    this.stream = null
    try {
      if (this.session) this.session.type = this.previousSessionType || 'auto'
    } catch { /* audio session is optional */ }
    this.session = null
  }
}
