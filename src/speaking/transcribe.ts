// Live English speech recognition with the browser's Web Speech API.
// Chrome and Edge send the audio to their own speech service to turn it
// into text, so the mock asks before turning this on. Text stays in memory.

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionCtor = new () => Recognition

function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function canTranscribe(): boolean {
  return ctor() !== null
}

export class Transcriber {
  private rec: Recognition | null = null
  private finals: string[] = []
  private interim = ''
  private active = false
  private failed = false
  onChange: ((text: string) => void) | null = null

  get text(): string {
    return [...this.finals, this.interim].join(' ').replace(/\s+/g, ' ').trim()
  }

  /** True after the browser refused the microphone or the speech service. */
  get blocked(): boolean {
    return this.failed
  }

  start() {
    const C = ctor()
    this.stop()
    this.finals = []
    this.interim = ''
    if (!C || this.failed) return
    const rec = new C()
    rec.lang = 'en-US'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = e => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) this.finals.push(r[0].transcript)
        else interim += r[0].transcript
      }
      this.interim = interim
      this.onChange?.(this.text)
    }
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.failed = true
    }
    // Chrome ends a session after a pause; keep listening until stop().
    rec.onend = () => {
      if (this.interim) { this.finals.push(this.interim); this.interim = '' }
      if (this.active && this.rec === rec && !this.failed) {
        try { rec.start() } catch { this.active = false }
      }
    }
    this.rec = rec
    this.active = true
    try { rec.start() } catch { this.active = false }
  }

  /** Stops listening and returns what was heard. */
  stop(): string {
    const text = this.text
    this.active = false
    if (this.rec) {
      this.rec.onend = null
      this.rec.onresult = null
      try { this.rec.abort() } catch { /* already stopped */ }
      this.rec = null
    }
    return text
  }
}
