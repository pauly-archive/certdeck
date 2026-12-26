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

type ASROptions = { device: string; dtype: string; progress_callback: (progress: { status: string; progress?: number }) => void }
const createASR = pipeline as unknown as (task: string, name: string, options: ASROptions) => Promise<AutomaticSpeechRecognitionPipeline>
let model: Promise<AutomaticSpeechRecognitionPipeline> | null = null
let chain = Promise.resolve()
const send = (id: number, type: string, value: string) => self.postMessage({ id, type, value })

self.onmessage = (event: MessageEvent<{ id: number; audio: Float32Array }>) => {
  const { id, audio } = event.data
  chain = chain.then(async () => {
    try {
      if (!model) {
        send(id, 'status', '기기 내 인식 모델 준비 중 (첫 사용 시 다운로드)')
        model = createASR('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
          device: 'wasm',
          dtype: 'q8',
          progress_callback: progress => {
            if (progress.status === 'progress') send(id, 'status', '인식 모델 파일 다운로드 중 ' + Math.round(progress.progress) + '%')
          }
        })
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
