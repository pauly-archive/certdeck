// The microphone audio never leaves this worker or the browser.
// Only model weights and WebAssembly runtime files are downloaded.
import { env, pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

env.allowLocalModels = false
env.useBrowserCache = true
// Pages does not require cross-origin isolation. One WASM thread also keeps mobile memory use lower.
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.proxy = false
// Vite bundles the matching ONNX Runtime WASM asset next to the worker.
env.backends.onnx.wasm.wasmPaths = undefined

type ASROptions = { device: string; dtype: string | Record<string, string>; progress_callback: (progress: { status: string; progress?: number }) => void }
const createASR = pipeline as unknown as (task: string, name: string, options: ASROptions) => Promise<AutomaticSpeechRecognitionPipeline>
// 카페 말소리 잡음을 섞은 시험에서 base.en(인코더 fp32, 디코더 q8)이 tiny.en(q8)보다 오류가 적었습니다(docs/speaking.md).
// 메모리 부족 등으로 큰 모델을 못 열면 작은 모델로 한 번 더 시도합니다.
const MODELS: { name: string; dtype: string | Record<string, string> }[] = [
  { name: 'Xenova/whisper-base.en', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' } },
  { name: 'Xenova/whisper-tiny.en', dtype: 'q8' }
]
let model: Promise<AutomaticSpeechRecognitionPipeline> | null = null

async function load(id: number): Promise<AutomaticSpeechRecognitionPipeline> {
  let last: unknown = null
  for (const [i, m] of MODELS.entries()) {
    if (i) send(id, 'status', '큰 인식 모델을 열지 못해 작은 모델로 다시 준비 중')
    try {
      return await createASR('automatic-speech-recognition', m.name, {
        device: 'wasm',
        dtype: m.dtype,
        progress_callback: progress => {
          if (progress.status === 'progress') send(id, 'status', '인식 모델 파일 다운로드 중 ' + Math.round(progress.progress ?? 0) + '%')
        }
      })
    } catch (error) { last = error }
  }
  throw last instanceof Error ? last : new Error(String(last))
}
let chain = Promise.resolve()
const send = (id: number, type: string, value: string) => self.postMessage({ id, type, value })

self.onmessage = (event: MessageEvent<{ id: number; audio: Float32Array }>) => {
  const { id, audio } = event.data
  chain = chain.then(async () => {
    try {
      if (!model) {
        send(id, 'status', '기기 내 인식 모델 준비 중 (첫 사용 시 다운로드)')
        model = load(id)
        model.catch(() => { model = null })
      }
      const recognize = await model
      send(id, 'status', '녹음된 영어 분석 중')
      const output = await recognize(audio, { chunk_length_s: 25, stride_length_s: 4, return_timestamps: false })
      const text = (Array.isArray(output) ? output.map(o => o.text).join(' ') : output.text).trim()
      send(id, 'result', text)
    } catch (error) {
      send(id, 'error', error instanceof Error ? error.message : String(error))
    }
  })
}
