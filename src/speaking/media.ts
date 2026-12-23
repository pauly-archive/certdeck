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

export class Recorder {
  stream: MediaStream | null = null
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
  }

  async open(): Promise<boolean> {
    if (this.stream) return true
    if (!Recorder.supported()) return false
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      return true
    } catch {
      return false
    }
  }

  start(): void {
    if (!this.stream) return
    this.discard()
    const chunks: Blob[] = []
    const rec = new MediaRecorder(this.stream)
    rec.ondataavailable = event => { if (event.data && event.data.size) chunks.push(event.data) }
    this.rec = rec
    this.chunks = chunks
    rec.start()
  }

  get recording(): boolean {
    return !!this.rec && this.rec.state === 'recording'
  }

  stop(): Promise<Blob | null> {
    const rec = this.rec, chunks = this.chunks
    this.rec = null
    if (!rec || rec.state === 'inactive') return Promise.resolve(null)
    return new Promise(resolve => {
      rec.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || 'audio/webm' }) : null)
      rec.stop()
    })
  }

  discard(): void {
    const rec = this.rec
    this.rec = null
    if (rec && rec.state !== 'inactive') {
      rec.ondataavailable = null
      rec.onstop = null
      rec.stop()
    }
  }

  close(): void {
    this.discard()
    this.stream?.getTracks().forEach(track => track.stop())
    this.stream = null
  }
}
