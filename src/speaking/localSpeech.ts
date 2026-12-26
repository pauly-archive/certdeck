import { logSpeech } from './speechLog.ts'

// Local English recognition: decode a real recording, then run Whisper in a worker.
export function localSpeechSupported(): boolean {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof OfflineAudioContext !== 'undefined' && typeof WebAssembly !== 'undefined'
}

export function preferLocalSpeech(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /SamsungBrowser/i.test(userAgent)
}

export function hasAudibleInput(samples: Float32Array): boolean {
  // Ignore genuinely silent recordings; this is not a speech/noise classifier.
  const windowSize = 320
  for (let i = 0; i < samples.length; i += windowSize) {
    const end = Math.min(samples.length, i + windowSize)
    let energy = 0
    for (let j = i; j < end; j++) energy += samples[j] ** 2
    if (Math.sqrt(energy / (end - i)) >= 0.003) return true
  }
  return false
}

async function decode(blob: Blob): Promise<Float32Array> {
  // decodeAudioData resamples to the context's sample rate; Whisper expects 16 kHz mono.
  const ctx = new OfflineAudioContext(1, 1, 16000)
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer())
  const mono = new Float32Array(audio.length)
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const data = audio.getChannelData(c)
    for (let i = 0; i < mono.length; i++) mono[i] += data[i] / audio.numberOfChannels
  }
  return mono
}

type Job = { finish: (error: Error | null, text?: string) => void; status: (text: string) => void }
let worker: Worker | null = null
let sequence = 0
const jobs = new Map<number, Job>()

function resetWorker(error: Error) {
  worker?.terminate()
  worker = null
  for (const job of [...jobs.values()]) job.finish(error)
}

function getWorker(): Worker {
  if (worker) return worker
  const instance = new Worker(new URL('./localSpeech.worker.ts', import.meta.url), { type: 'module' })
  worker = instance
  instance.onmessage = (e: MessageEvent<{ id: number; type: string; value: string }>) => {
    if (worker !== instance) return
    const job = jobs.get(e.data.id)
    if (!job) return
    const { type, value } = e.data
    if (type === 'status') job.status(value)
    else if (type === 'result') job.finish(null, value)
    else job.finish(new Error('기기 내 음성 인식에 실패했습니다. 모델 다운로드 연결과 기기 메모리를 확인하고 다시 시도해 주세요.'))
  }
  instance.onerror = () => {
    if (worker === instance) resetWorker(new Error('기기 내 인식 엔진을 실행할 수 없습니다. 브라우저를 업데이트하거나 Chrome에서 다시 열어 주세요.'))
  }
  return instance
}

// 인식 시간 한도. 휴대기기에서 큰 모델은 녹음 길이보다 오래 걸릴 수 있어 길이에 맞춰 늘립니다.
export const recognitionTimeout = (samples: number): number => Math.max(240_000, Math.round(samples / 16000 * 4000))

/**
 * 녹음 원본을 그대로 인식합니다. 소음 제거를 거친 소리로 인식하면 카페 말소리 잡음에서 오류가 크게 늘어
 * (docs/speaking.md 측정, Google Speech-to-Text 권장 사항과 같은 결과) 소음 제거는 듣기 비교에만 씁니다.
 */
export async function transcribeRecording(blob: Blob, status: (message: string) => void, signal?: AbortSignal): Promise<string> {
  if (!localSpeechSupported()) throw new Error('이 브라우저는 기기 내 영어 인식을 지원하지 않습니다.')
  signal?.throwIfAborted()
  status('녹음 음성 준비 중')
  let audio: Float32Array
  try { audio = await decode(blob) }
  catch { throw new Error('녹음된 오디오를 분석할 수 없습니다. 재생이 정상인지 확인하고 다시 시도해 주세요.') }
  signal?.throwIfAborted()
  if (!audio.length || !hasAudibleInput(audio)) throw new Error('녹음에 분석할 만한 음량이 없습니다.')
  const timeout = recognitionTimeout(audio.length)
  const began = Date.now()
  logSpeech('local-start', Math.round(audio.length / 1600) / 10 + 's')
  status('기기 내 인식 대기 중')
  const instance = getWorker()
  const id = ++sequence
  return new Promise((resolve, reject) => {
    const finish = (error: Error | null, text = '') => {
      if (!jobs.has(id)) return
      jobs.delete(id)
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      if (error) { logSpeech('local-error', error.name); reject(error) }
      else { logSpeech('local-done', (text ? text.split(/\s+/).length : 0) + ' words ' + (Date.now() - began) + 'ms'); resolve(text) }
    }
    const abort = () => resetWorker(new DOMException('음성 분석이 취소되었습니다.', 'AbortError'))
    const timer = setTimeout(() => resetWorker(new Error('기기 내 인식 시간이 너무 오래 걸렸습니다. 네트워크를 확인하고 짧은 문장으로 다시 시도해 주세요.')), timeout)
    jobs.set(id, { finish, status })
    signal?.addEventListener('abort', abort, { once: true })
    try { instance.postMessage({ id, audio }, [audio.buffer as ArrayBuffer]) }
    catch (error) { finish(new Error('녹음 데이터를 인식 엔진에 전달하지 못했습니다.')) }
  })
}
