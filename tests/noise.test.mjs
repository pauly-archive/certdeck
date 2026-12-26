import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeWave } from '../src/speaking/noiseReduction.ts'

test('소음 제거 결과는 재생 가능한 48 kHz 모노 PCM WAV로 만든다', async () => {
  const blob = encodeWave(new Float32Array([0, 1, -1, 0.5]))
  assert.equal(blob.type, 'audio/wav')
  const bytes = await blob.arrayBuffer()
  const view = new DataView(bytes)
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'RIFF')
  assert.equal(new TextDecoder().decode(bytes.slice(8, 12)), 'WAVE')
  assert.equal(view.getUint16(22, true), 1)
  assert.equal(view.getUint32(24, true), 48000)
  assert.equal(view.getUint32(40, true), 8)
  assert.equal(view.getInt16(46, true), 32767)
  assert.equal(view.getInt16(48, true), -32768)
})

test('실제 RNNoise WASM은 일정한 잡음을 줄이고 원본 및 답변 길이를 유지한다', async t => {
  // The package targets Web Workers; provide only the worker environment marker.
  globalThis.WorkerGlobalScope = class {}
  globalThis.self = globalThis
  globalThis.location = { href: 'https://example.invalid/worker.js' }
  t.after(() => { delete globalThis.WorkerGlobalScope; delete globalThis.self; delete globalThis.location })
  const { denoiseSamples } = await import('../src/speaking/noiseDsp.ts')
  const samples = new Float32Array(96013)
  let seed = 123
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    samples[i] = 0.18 * Math.sin(2 * Math.PI * 120 * i / 48000) + 0.04 * (seed / 4294967296 * 2 - 1)
  }
  const raw = samples.slice()
  const balanced = await denoiseSamples(samples, 'balanced')
  const strong = await denoiseSamples(samples, 'strong')
  const off = await denoiseSamples(samples, 'off')
  const rms = data => Math.sqrt(data.subarray(24000).reduce((sum, x) => sum + x * x, 0) / (data.length - 24000))
  assert.equal(balanced.length, samples.length)
  assert.equal(strong.length, samples.length)
  assert.deepEqual(samples, raw)
  assert.deepEqual(off, raw)
  assert.notEqual(off, samples)
  assert.ok(balanced.every(Number.isFinite))
  assert.ok(strong.every(Number.isFinite))
  assert.ok(rms(balanced) < rms(samples) * 0.75)
  assert.ok(rms(strong) <= rms(balanced) * 1.01)
})
