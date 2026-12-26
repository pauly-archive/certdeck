import { denoiseSamples } from './noiseDsp'
import type { NoiseLevel } from './noiseReduction'

self.onmessage = async (event: MessageEvent<{ samples: Float32Array; mode: NoiseLevel }>) => {
  try {
    const samples = await denoiseSamples(event.data.samples, event.data.mode)
    self.postMessage({ samples }, { transfer: [samples.buffer as ArrayBuffer] })
  } catch {
    self.postMessage({ error: '소음 제거 엔진을 실행하지 못했습니다. 원본 녹음으로 다시 시도해 주세요.' })
  }
}
