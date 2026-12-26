export type NoiseLevel = 'off' | 'balanced' | 'strong'
export const NOISE_LABELS: Record<NoiseLevel, string> = { off: '사용 안 함', balanced: '균형', strong: '카페 강력' }

export function noiseReductionSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof OfflineAudioContext !== 'undefined' && typeof WebAssembly !== 'undefined'
}

/** Encode the processed mono audio as an ordinary WAV for playback and recognition. */
export function encodeWave(samples: Float32Array, sampleRate = 48_000): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const string = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i))
  }
  string(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true)
  string(8, 'WAVE'); string(12, 'fmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  string(36, 'data'); view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const x = Number.isFinite(samples[i]) ? Math.max(-1, Math.min(1, samples[i])) : 0
    view.setInt16(44 + i * 2, Math.round(x * (x < 0 ? 32768 : 32767)), true)
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

async function decodeMono48k(blob: Blob): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, 48_000)
  const decoded = await context.decodeAudioData(await blob.arrayBuffer())
  if (!decoded.length || !decoded.numberOfChannels) throw new Error('녹음 데이터가 없습니다.')
  const mono = new Float32Array(decoded.length)
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const data = decoded.getChannelData(c)
    for (let i = 0; i < mono.length; i++) mono[i] += data[i] / decoded.numberOfChannels
  }
  return mono
}

/** The raw recording is kept unchanged. Only the derived copy is filtered. */
export async function reduceRecordingNoise(blob: Blob, mode: NoiseLevel, status: (message: string) => void, signal?: AbortSignal): Promise<Blob> {
  if (mode === 'off') return blob
  if (!noiseReductionSupported()) throw new Error('이 브라우저는 기기 내 소음 제거를 지원하지 않습니다.')
  signal?.throwIfAborted()
  status('소음 제거용 녹음 준비 중')
  let samples: Float32Array
  try { samples = await decodeMono48k(blob) }
  catch { throw new Error('소음 제거용 녹음 파일을 읽지 못했습니다.') }
  signal?.throwIfAborted()
  status('AI 배경 소음 제거 중')
  const worker = new Worker(new URL('./noiseReduction.worker.ts', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    let done = false
    const finish = (error?: Error, filtered?: Float32Array) => {
      if (done) return
      done = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      worker.terminate()
      if (error || !filtered) reject(error ?? new Error('소음 제거 결과가 없습니다.'))
      else resolve(encodeWave(filtered))
    }
    const abort = () => finish(new DOMException('소음 제거가 취소되었습니다.', 'AbortError'))
    const timer = setTimeout(() => finish(new Error('소음 제거 시간이 너무 오래 걸렸습니다.')), 120_000)
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (event: MessageEvent<{ samples?: Float32Array; error?: string }>) => {
      if (event.data.error) finish(new Error(event.data.error))
      else finish(undefined, event.data.samples)
    }
    worker.onerror = () => finish(new Error('소음 제거 엔진을 실행하지 못했습니다.'))
    try { worker.postMessage({ samples, mode }, [samples.buffer as ArrayBuffer]) }
    catch { finish(new Error('소음 제거용 녹음을 전달하지 못했습니다.')) }
  })
}
