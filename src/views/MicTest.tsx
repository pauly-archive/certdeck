import Guide from './Guide'
import { useEffect, useRef, useState } from 'react'
import { captureSettings, Recorder, unlockAudio } from '../speaking/media'
import type { CaptureMode } from '../speaking/media'
import { canTranscribe, Transcriber, audiblePrime, setAudiblePrime } from '../speaking/transcribe'
import { localSpeechSupported, transcribeRecording } from '../speaking/localSpeech'
import { NOISE_LABELS, noiseReductionSupported, reduceRecordingNoise } from '../speaking/noiseReduction'
import type { NoiseLevel } from '../speaking/noiseReduction'
import { detectPlatform, PLATFORM_NAMES } from '../speaking/platform'
import type { Platform } from '../speaking/platform'
import { clearSpeechLog, logSpeech, speechDiagnostics } from '../speaking/speechLog'
import ClipPlayer from './ClipPlayer'

export function modeOptions(platform: Platform): { value: CaptureMode; label: string }[] {
  const ios = platform === 'ios'
  return [
    { value: 'local', label: '녹음 + 기기 내 영어 인식' + (platform === 'samsung' ? ' (삼성 인터넷 권장)' : ios ? ' (녹음도 남길 때)' : '') },
    { value: 'both', label: '녹음 + 브라우저 실시간 영어 인식' + (ios ? ' (아이폰에서는 녹음이 무음이 될 수 있음)' : '') },
    { value: 'record', label: '녹음만' },
    { value: 'recognize', label: ios ? '애플 음성 인식만 (아이폰 권장)' : '영어 인식만' }
  ]
}

export default function MicTest({ onExit }: { onExit: () => void }) {
  const [audible, setAudible] = useState(audiblePrime)
  const platform = detectPlatform()
  const MODES = modeOptions(platform)
  const [logText, setLogText] = useState('')
  const [logNotice, setLogNotice] = useState('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const [mode, setMode] = useState(captureSettings.mode)
  const [noiseLevel, setNoiseLevel] = useState(captureSettings.noiseReduction)
  const [filteredClip, setFilteredClip] = useState('')
  const [filteredMode, setFilteredMode] = useState<NoiseLevel>('off')
  const [noiseNotice, setNoiseNotice] = useState('')
  const [playFiltered, setPlayFiltered] = useState(false)
  const [device, setDevice] = useState(captureSettings.deviceId)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [label, setLabel] = useState('')
  const [phase, setPhase] = useState<'idle' | 'opening' | 'run' | 'stopping' | 'done'>('idle')
  const [level, setLevel] = useState(0)
  const [peak, setPeak] = useState(0)
  const [meterAvailable, setMeterAvailable] = useState(false)
  const [micStatus, setMicStatus] = useState('')
  const [recognition, setRecognition] = useState('')
  const [transcript, setTranscript] = useState('')
  const [clip, setClip] = useState('')
  const [bytes, setBytes] = useState(0)
  const [remaining, setRemaining] = useState(20)
  const url = useRef('')
  const filteredUrl = useRef('')
  const recordingBlob = useRef<Blob | null>(null)
  const localAbort = useRef<AbortController | null>(null)
  const context = useRef<AudioContext | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const meter = useRef<ReturnType<typeof setInterval> | null>(null)
  const generation = useRef(0)
  const running = useRef(false)
  const busy = phase === 'opening' || phase === 'run' || phase === 'stopping'

  async function refreshDevices() {
    try {
      const list = await navigator.mediaDevices?.enumerateDevices()
      setDevices(list?.filter(d => d.kind === 'audioinput') ?? [])
    } catch { /* device labels may remain hidden before permission */ }
  }
  function stopMeter() {
    if (meter.current) clearInterval(meter.current)
    meter.current = null
    if (context.current) void context.current.close().catch(() => {})
    context.current = null
  }
  function clearFiltered() {
    if (filteredUrl.current) URL.revokeObjectURL(filteredUrl.current)
    filteredUrl.current = ''
  }
  function clearClip() {
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = ''
    clearFiltered()
  }
  useEffect(() => {
    void refreshDevices()
    const r = recorder.current, t = transcriber.current
    r.onError = setMicStatus
    t.onChange = setTranscript
    t.onStatus = () => setRecognition(t.error || (t.listening ? '영어 인식 중' : '인식 대기 또는 종료'))
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices)
    return () => {
      generation.current++
      localAbort.current?.abort()
      recordingBlob.current = null
      running.current = false
      if (timer.current) clearInterval(timer.current)
      stopMeter()
      r.onError = null
      t.onChange = t.onStatus = null
      t.stop()
      r.close()
      clearClip()
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices)
    }
  }, [])

  async function recognizeLocally(blob: Blob, mine: number) {
    localAbort.current?.abort()
    const controller = new AbortController()
    localAbort.current = controller
    setPhase('stopping')
    setRecognition('기기 내 영어 인식 준비 중')
    setNoiseNotice('')
    setTranscript('')
    clearFiltered()
    setFilteredClip('')
    setPlayFiltered(false)
    try {
      if (noiseLevel !== 'off') {
        try {
          const source = await reduceRecordingNoise(blob, noiseLevel, status => {
            if (mine === generation.current && !controller.signal.aborted) setNoiseNotice(status)
          }, controller.signal)
          if (mine !== generation.current || controller.signal.aborted) return
          filteredUrl.current = URL.createObjectURL(source)
          setFilteredClip(filteredUrl.current)
          setFilteredMode(noiseLevel)
          setPlayFiltered(true)
          setNoiseNotice('AI 소음 제거 완료. 원본과 비교해 들어 보세요. 인식은 원본 녹음으로 합니다.')
        } catch (error) {
          if (mine !== generation.current || controller.signal.aborted) return
          setNoiseNotice((error as Error).message + ' 원본 녹음을 분석합니다.')
        }
      }
      const text = await transcribeRecording(blob, status => {
        if (mine === generation.current && !controller.signal.aborted) setRecognition(status)
      }, controller.signal)
      if (mine !== generation.current || controller.signal.aborted) return
      setTranscript(text)
      setRecognition(text ? '기기 내 영어 인식 완료' : '말소리를 인식하지 못했어요. 다시 시도해 주세요.')
    } catch (error) {
      if (mine !== generation.current || controller.signal.aborted) return
      setRecognition((error as Error).message)
    } finally {
      if (mine === generation.current && !controller.signal.aborted) setPhase('done')
    }
  }

  async function copyLog() {
    const current = MODES.find(m => m.value === mode)?.label ?? mode
    const text = speechDiagnostics({ '기기': PLATFORM_NAMES[platform], '테스트 방식': current, '브라우저': navigator.userAgent })
    setLogText(text)
    try {
      await navigator.clipboard.writeText(text)
      setLogNotice('진단 기록을 복사했어요. 붙여 넣어 보내 주세요.')
    } catch { setLogNotice('자동 복사가 막혀 아래 글을 길게 눌러 복사해 주세요.') }
  }

  async function finish() {
    if (!running.current) return
    running.current = false
    const mine = generation.current
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    setPhase('stopping')
    stopMeter()
    setLevel(0)
    const [blob, text] = await Promise.all([recorder.current.stop(), mode === 'both' || mode === 'recognize' ? transcriber.current.finish() : Promise.resolve('')])
    recorder.current.close()
    if (mine !== generation.current) return
    if (mode !== 'recognize') {
      if (blob?.size) {
        recordingBlob.current = blob
        url.current = URL.createObjectURL(blob)
        setClip(url.current)
        setBytes(blob.size)
        if (!recorder.current.error) setMicStatus('녹음 파일 생성 완료. 직접 재생해 말소리가 들리는지 확인하세요.')
      } else setMicStatus(recorder.current.error || '녹음 파일이 만들어지지 않았어요.')
    }
    if (mode === 'local' && blob?.size) { await recognizeLocally(blob, mine); return }
    if (mode === 'local') setRecognition('녹음 데이터가 없어 분석할 수 없어요.')
    if (mode === 'both' || mode === 'recognize') {
      setTranscript(text)
      setRecognition(transcriber.current.error || (text ? '영어 인식 완료' : '인식한 말이 없어요. 인식만 테스트해 보세요.'))
    }
    setPhase('done')
  }

  async function start() {
    const mine = ++generation.current
    const r = recorder.current, t = transcriber.current
    localAbort.current?.abort()
    recordingBlob.current = null
    t.stop()
    r.close()
    clearClip()
    setFilteredClip(''); setPlayFiltered(false); setNoiseNotice('')
    setClip(''); setBytes(0); setTranscript(''); setLevel(0); setPeak(0)
    setLabel(''); setMeterAvailable(false); setMicStatus(''); setRecognition('')
    setRemaining(20); setPhase('opening')
    logSpeech('mic-test', mode + (device ? ' device' : ''))
    unlockAudio()
    if (mode !== 'recognize') {
      // Resume on the user's tap, before the asynchronous permission prompt.
      try {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (C) {
          context.current = new C()
          void context.current.resume().catch(() => {})
        }
      } catch { /* recording can work without the meter */ }
      const ok = await r.open(device)
      if (mine !== generation.current) return
      if (!ok) {
        stopMeter()
        setPhase('done')
        setMicStatus(r.error)
        return
      }
      void refreshDevices()
      setLabel(r.track?.label || '브라우저가 선택한 마이크 (이름 비공개)')
      if (!r.start()) {
        stopMeter(); r.close(); setPhase('done'); return
      }
      setMicStatus('녹음 중')
      try {
        const ctx = context.current
        if (ctx && r.stream) {
          const source = ctx.createMediaStreamSource(r.stream)
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 1024
          source.connect(analyser) // Never connect microphone input to the speakers.
          const data = new Float32Array(analyser.fftSize)
          const byteData = new Uint8Array(analyser.fftSize)
          meter.current = setInterval(() => {
            setMeterAvailable(ctx.state === 'running')
            if (typeof analyser.getFloatTimeDomainData === 'function') analyser.getFloatTimeDomainData(data)
            else { analyser.getByteTimeDomainData(byteData); for (let i = 0; i < data.length; i++) data[i] = (byteData[i] - 128) / 128 }
            const rms = Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length)
            const value = Math.min(100, Math.round(rms * 500))
            setLevel(value)
            setPeak(p => Math.max(p, value))
          }, 100)
        }
      } catch { /* playback remains available */ }
    }
    if (mode === 'local') setRecognition('녹음이 끝나면 기기 내에서 영어를 분석합니다.')
    if (mode === 'both' || mode === 'recognize') {
      setRecognition('영어 인식 시작 중')
      // 기본 마이크면 브라우저가 직접 마이크를 열게 둡니다. 고른 마이크만 녹음 트랙으로 인식합니다.
      t.start(device ? r.track : undefined)
    }
    running.current = true
    setPhase('run')
    const end = Date.now() + 20_000
    timer.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setRemaining(left)
      if (!left) void finish()
    }, 200)
  }

  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">마이크 및 음성 인식 테스트</h1>
    <p className="sp-lead">시험 전에 이어폰이나 태블릿의 마이크가 실제로 녹음되는지, 영어가 글로 인식되는지 확인해요.</p>
    <section className="sp-mic-panel" aria-labelledby="mic-step1">
      <h2 id="mic-step1" className="sp-step"><span>1</span>장치 고르기</h2>
      <label className="sp-mic-label">테스트 방식
        <select value={mode} disabled={busy} onChange={e => { setMode(e.target.value as CaptureMode); setPhase('idle') }}>
          {MODES.map(m => <option key={m.value} value={m.value} disabled={m.value === 'local' && !localSpeechSupported()}>{m.label}</option>)}
        </select>
      </label>
      <label className="sp-mic-label">녹음 입력 장치
        <select value={device} disabled={busy || mode === 'recognize'} onChange={e => { setDevice(e.target.value); setPhase('idle') }}>
          <option value="">시스템 기본 마이크</option>
          {device && !devices.some(d => d.deviceId === device) && <option value={device}>이전에 선택한 마이크 (연결 확인 필요)</option>}
          {devices.filter(d => d.deviceId && d.deviceId !== 'default').map((d, i) =>
            <option key={d.deviceId} value={d.deviceId}>{d.label || '마이크 ' + (i + 1)}</option>)}
        </select>
      </label>
      <label className="sp-mic-label">AI 배경 소음 제거 (녹음 비교 듣기용)
        <select value={noiseLevel} disabled={busy || mode !== 'local' || !noiseReductionSupported()} onChange={e => setNoiseLevel(e.target.value as NoiseLevel)}>
          <option value="off">사용 안 함</option>
          <option value="balanced">균형</option>
          <option value="strong">카페 강력</option>
        </select>
      </label>
      {platform === 'ios' && <label className="sp-note">
        <input type="checkbox" disabled={busy} checked={audible} onChange={e => setAudible(setAudiblePrime(e.target.checked))}/> 인식 시작 소리 켜기
        <span> 두 번째 답변부터 인식되지 않을 때 켜요. 이 탭에서 애플 인식이 다시 시작될 때마다 짧게 Ready가 들려요.</span>
      </label>}
      {platform === 'ios' && <p className="sp-note">아이폰은 애플 음성 인식을 써요. 설정에서 Siri 또는 받아쓰기(일반 &gt; 키보드)를 켜 두세요. 아이폰에서 녹음과 실시간 인식을 함께 켜면 녹음이 무음이 되는 문제가 알려져 있어 기본값은 애플 음성 인식만이에요. 녹음도 남기려면 녹음 + 기기 내 영어 인식을 고르세요.</p>}
      <Guide title="장치와 지원 여부">
        <p>장치 이름은 마이크를 허용한 뒤 보일 수 있어요. 일부 태블릿에서는 시스템이 입력 장치를 고르고, 영어 인식만 쓰면 시스템 기본 마이크를 써요.</p>
        <p>소음 제거는 원본과 비교해 듣는 데만 써요. 영어 인식은 항상 원본 녹음으로 해요. 카페 말소리를 섞어 시험해 보니 소음 제거를 거친 소리로 인식하면 오류가 3배 넘게 늘었어요.</p>
        <p>녹음: {Recorder.supported() ? '지원' : '미지원'} / 브라우저 인식: {canTranscribe() ? '지원 (서비스 연결 필요)' : '미지원'} / 기기 내 인식: {localSpeechSupported() ? '실행 가능 (모델 로드 필요)' : '미지원'}</p>
      </Guide>
    </section>
    <section className="sp-mic-panel" aria-labelledby="mic-step2">
      <h2 id="mic-step2" className="sp-step"><span>2</span>말해 보기</h2>
      <p className="sp-note">시작을 누르고 최대 20초 동안 아래 문장을 읽어 보세요.</p>
      <div className="sp-mic-prompt"><span>테스트 문장</span><p lang="en">Hello, I am testing my microphone. I can speak English clearly.</p></div>
      <div className="sp-actions">
        <button type="button" className="sp-btn primary" disabled={busy || (mode === 'recognize' && !canTranscribe())} onClick={() => void start()}>{phase === 'opening' ? '마이크 권한 확인 중' : '테스트 시작'}</button>
        <button type="button" className="sp-btn" disabled={phase !== 'run'} onClick={() => void finish()}>테스트 종료</button>
        {phase === 'run' && <b>{remaining}초 남음</b>}
        {phase === 'stopping' && mode === 'local' && localAbort.current && <button type="button" className="sp-btn" onClick={() => { localAbort.current?.abort(); setRecognition('분석 취소됨. 녹음은 다시 분석할 수 있어요.'); setNoiseNotice('처리 취소됨'); setPhase('done') }}>분석 취소</button>}
      </div>
      <Guide title="인식 방식 안내">
        <p>기기 내 인식은 처음 쓸 때 약 160MB 모델과 실행 파일을 내려받아 시간이 걸릴 수 있어요. 와이파이에서 먼저 한 번 테스트하세요. 녹음이 끝난 뒤 분석하고 음성을 외부 서버로 보내지 않아요.</p>
        <p>브라우저 인식 방식은 브라우저 회사의 음성 서비스를 쓸 수 있어요.</p>
      </Guide>
    </section>
    {phase !== 'idle' && <div className="sp-mic-panel">
      <h2 className="sp-step"><span>3</span>결과</h2>
      {mode !== 'recognize' && <>
        <p><b>실제 입력:</b> {label || '확인 전'}</p>
        <label className="sp-mic-label">마이크 입력 음량 <meter min={0} max={100} value={level} aria-label="마이크 입력 음량" /></label>
        <p className="sp-muted">{meterAvailable ? '최대 입력: ' + peak + ' / 100' : '입력 음량 확인 대기 또는 미지원'}</p>
        <p role="status">{micStatus || '권한 요청 중'}</p>
        {phase === 'done' && peak === 0 && <p className="sp-note">음량 신호가 감지되지 않았어요. 재생해서 실제 말소리가 있는지 확인하세요.</p>}
        {clip && <>
          {filteredClip && <div className="sp-actions">
            <button type="button" className={'sp-btn' + (!playFiltered ? ' primary' : '')} aria-pressed={!playFiltered} onClick={() => setPlayFiltered(false)}>원본 녹음</button>
            <button type="button" className={'sp-btn' + (playFiltered ? ' primary' : '')} aria-pressed={playFiltered} onClick={() => setPlayFiltered(true)}>소음 제거 후 ({NOISE_LABELS[filteredMode]})</button>
          </div>}
          <ClipPlayer key={playFiltered && filteredClip ? filteredClip : clip} src={playFiltered && filteredClip ? filteredClip : clip} />
          <p className="sp-muted">원본 녹음 파일 크기: {Math.ceil(bytes / 1024)} KB</p>
        </>}
        {noiseNotice && <p role="status" className="sp-note">{noiseNotice}</p>}
      </>}
      {mode !== 'record' && <>
        <p role="status"><b>영어 인식:</b> {recognition || '대기 중'}</p>
        <p className="sp-transcript" lang="en">{transcript || '아직 인식된 문장이 없어요.'}</p>
      </>}
      {phase === 'done' && <div className="sp-actions">
        {recordingBlob.current && localSpeechSupported() && <button type="button" className="sp-btn" onClick={() => { setMode('local'); void recognizeLocally(recordingBlob.current!, generation.current) }}>이 녹음 기기 내 인식으로 다시 분석</button>}
        <button type="button" className="sp-btn primary" onClick={() => { captureSettings.mode = mode; captureSettings.deviceId = device; captureSettings.noiseReduction = noiseLevel; onExit() }}>이 설정으로 시험 준비</button>
      </div>}
    </div>}
    <Guide title="진단 기록">
      <p>인식이 이상하면 이 기록을 복사해 알려 주세요. 말한 내용은 들어가지 않고 시작, 끝남, 오류 코드, 단어 수, 시각만 이 탭에 남아요.</p>
      <div className="sp-actions">
        <button type="button" className="sp-btn" onClick={() => void copyLog()}>진단 기록 복사</button>
        <button type="button" className="sp-btn" onClick={() => { clearSpeechLog(); setLogText(''); setLogNotice('진단 기록을 지웠어요.') }}>기록 지우기</button>
      </div>
      {logNotice && <p role="status" className="sp-muted">{logNotice}</p>}
      {logText && <textarea className="sp-log" readOnly rows={8} value={logText} aria-label="진단 기록" onFocus={e => e.currentTarget.select()} />}
    </Guide>
    <Guide title="블루투스 이어폰에서 소리만 들릴 때">
      <ol className="sp-notes">
        <li>기기 설정에서 브라우저 마이크 권한을 허용하고, 이 사이트의 마이크 권한도 확인하세요.</li>
        <li>블루투스 이어폰에 통화용 마이크가 있는지 확인하세요. 출력 연결만으로 마이크를 쓸 수 있는 건 아니에요.</li>
        <li>삼성 인터넷에서 녹음은 잘 되는데 인식한 글이 없으면 기기 내 영어 인식 모드를 사용해 보세요. 잡음이 큰 곳에서는 이어폰 마이크에 가까이 대고 문장을 말하세요.</li>
        <li>이어폰을 해제하고 시스템 기본 마이크로 다시 테스트하세요. 태블릿에서는 앱 내부 브라우저 대신 Safari 또는 Chrome에서 직접 여는 편이 좋아요.</li>
      </ol>
    </Guide>
  </div>
}
