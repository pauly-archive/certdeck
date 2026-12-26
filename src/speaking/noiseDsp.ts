import { Rnnoise } from '@shiguredo/rnnoise-wasm'

import type { NoiseLevel } from './noiseReduction'

const SAMPLE_RATE = 48_000
const SCALE = 32768
const clamp = (n: number) => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0

/** RNNoise expects 48 kHz mono PCM in signed 16-bit amplitude units. */
export async function denoiseSamples(input: Float32Array, mode: NoiseLevel): Promise<Float32Array> {
  if (mode === 'off' || input.length === 0) return input.slice()
  const rnnoise = await Rnnoise.load()
  const state = rnnoise.createDenoiseState()
  const size = rnnoise.frameSize
  const frame = new Float32Array(size)
  const output = new Float32Array(input.length)
  // A gentle high-pass rejects low-frequency rumble before the neural filter.
  const rc = 1 / (2 * Math.PI * 75)
  const alpha = rc / (rc + 1 / SAMPLE_RATE)
  let prevX = 0, prevY = 0
  let prevVoice = 0
  let hold = 0
  let gate = 1
  try {
    // RNNoise has one frame of algorithmic latency. Feed an extra padded frame
    // and shift the filtered output back so the last syllable is not discarded.
    const end = Math.ceil(input.length / size) * size + size
    for (let offset = 0; offset < end; offset += size) {
      for (let j = 0; j < size; j++) {
        const x = offset + j < input.length ? clamp(input[offset + j]) : 0
        const y = alpha * (prevY + x - prevX)
        prevX = x; prevY = y
        frame[j] = Math.max(-32768, Math.min(32767, y * SCALE))
      }
      const voice = state.processFrame(frame)
      const likelySpeech = Math.max(voice, prevVoice) >= 0.40
      prevVoice = voice
      // Keep a short hangover and smooth gain changes; never hard-mute speech.
      if (likelySpeech) hold = 18
      else if (hold > 0) hold--
      const target = mode === 'strong' && hold === 0 ? 0.20 : 1
      for (let j = 0; j < size; j++) {
        gate += (target - gate) * (target > gate ? 0.025 : 0.001)
        const index = offset + j - size
        if (index >= 0 && index < input.length) output[index] = clamp(frame[j] / SCALE * gate)
      }
    }
    return output
  } finally { state.destroy() }
}
