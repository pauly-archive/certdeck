import { useEffect, useRef, useState } from 'react'
import type { OpicItem } from '../speaking/opic'
import { words } from '../speaking/estimate'
import type { Answer } from '../speaking/estimate'
import { captureSettings, clock, speak, stopSpeaking } from '../speaking/media'
import type { Recorder } from '../speaking/media'
import type { Transcriber } from '../speaking/transcribe'
import { transcribeRecording } from '../speaking/localSpeech'
import ExamAvatar from './ExamAvatar'

/** 한 문항을 마쳤을 때 넘기는 값. 질문을 다 듣기 전에 넘기면 answer 가 null 입니다. */
export interface AskDone { answer: Answer | null; blob: Blob | null }

interface Props {
  item: OpicItem
  /** 위쪽 칸에 보일 문항 번호들 */
  steps: number[]
  voice: boolean
  listen: boolean
  mic: boolean | null
  recorder: Recorder
  transcriber: Transcriber
  startedAt: number
  /** 이 시간이 지나면 실제 본 시험 시간을 넘었다고 알립니다. 모의고사만 씁니다 */
  limit?: number
  onNext: (done: AskDone) => void
  onEnd: (done: AskDone) => void
}

/**
 * OPIc 문항 화면. 질문은 두 번까지 듣고 다시 듣기는 질문이 끝나고 5초 안에만 됩니다.
 * 질문이 끝나면 녹음과 음성 인식을 시작하고 Next 를 누르면 마칩니다. 답변 시간 제한은 없습니다.
 * 모의고사와 롤플레이 연습과 문항별 다시 풀기가 같이 씁니다. 문항이 바뀌면 key 로 새로 그립니다.
 */
export default function OpicQuestion({ item, steps, voice, listen, mic, recorder, transcriber, startedAt, limit, onNext, onEnd }: Props) {
  const [plays, setPlays] = useState(0)
  const [replayUntil, setReplayUntil] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [captureError, setCaptureError] = useState('')
  const [recognitionStatus, setRecognitionStatus] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const analysisAbort = useRef<AbortController | null>(null)
  const [showText, setShowText] = useState(!voice)
  const [live, setLive] = useState('')
  const [showLive, setShowLive] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const token = useRef(0)
  const answerStart = useRef(0)
  const done = useRef(false)
  const mounted = useRef(true)

  function startAnswer() {
    answerStart.current = Date.now()
    setLive('')
    setCaptureError(recorder.stream ? '' : recorder.error)
    setRecognitionStatus('')
    setRecording(recorder.stream ? recorder.start() : false)
    if (listen && captureSettings.mode === 'local') setRecognitionStatus('답변 종료 후 기기 내에서 영어 인식')
    // 기본 마이크면 브라우저가 직접 마이크를 열게 둡니다. 고른 마이크만 녹음 트랙으로 인식합니다.
    else if (listen) transcriber.start(captureSettings.deviceId ? recorder.track : undefined)
  }
  async function play(text: string) {
    const mine = ++token.current
    recorder.discard()
    transcriber.stop()
    answerStart.current = 0
    setRecording(false)
    setPlays(p => p + 1)
    setPlaying(true)
    if (voice) await speak(text)
    if (token.current !== mine) return
    setPlaying(false)
    setReplayUntil(Date.now() + 5000)
    setNow(Date.now())
    startAnswer()
  }
  async function finish(): Promise<AskDone> {
    token.current++
    stopSpeaking()
    setPlaying(false)
    const seconds = answerStart.current ? Math.round((Date.now() - answerStart.current) / 1000) : 0
    const local = listen && captureSettings.mode === 'local'
    const [blob, liveText] = await Promise.all([recorder.stop(), listen && !local ? transcriber.finish() : Promise.resolve('')])
    let heard = liveText
    setRecording(false)
    if (local && blob && mounted.current) {
      setAnalyzing(true)
      const controller = new AbortController()
      analysisAbort.current = controller
      try { heard = await transcribeRecording(blob, setRecognitionStatus, controller.signal) }
      catch (error) { if (mounted.current) setRecognitionStatus((error as Error).message) }
      if (mounted.current) setAnalyzing(false)
    }
    const text = listen && heard ? heard : null
    const answer = answerStart.current ? { no: item.no, type: item.type, text, seconds } : null
    answerStart.current = 0
    return { answer, blob }
  }
  async function next() {
    if (done.current) return
    done.current = true
    const result = await finish()
    if (mounted.current) onNext(result)
  }
  async function end() {
    if (done.current) return
    done.current = true
    const result = await finish()
    if (mounted.current) onEnd(result)
  }

  useEffect(() => {
    mounted.current = true
    recorder.onError = message => { setCaptureError(message); setRecording(false) }
    transcriber.onChange = setLive
    transcriber.onStatus = () => setRecognitionStatus(transcriber.error || (transcriber.listening ? '영어 인식 중' : '영어 인식 대기'))
    const t = setInterval(() => setNow(Date.now()), 500)
    void play(item.text)
    return () => { mounted.current = false; analysisAbort.current?.abort(); clearInterval(t); token.current++; stopSpeaking(); recorder.onError = null; recorder.discard(); transcriber.onChange = transcriber.onStatus = null; transcriber.stop() }
  }, [])

  const elapsed = startedAt ? now - startedAt : 0
  const over = limit !== undefined && elapsed > limit
  const canReplay = !done.current && voice && !playing && plays < 2 && now < replayUntil
  return <div className="sp-view sp-exam-view">
    <div className="ex ex-opic">
      <div className="ex-head"><span className="ex-brand">OPIc</span>
        <ol className="ex-steps" aria-label={`Question ${item.no}, ${steps.length}문항 중 ${steps.indexOf(item.no) + 1}번째`}>{steps.map(n => <li key={n} className={n === item.no ? 'now' : n < item.no ? 'done' : ''}>{n}</li>)}</ol>
        <span className={over ? 'sp-rec' : ''}>{clock(elapsed)}</span></div>
      <div className="ex-main">
        <figure className="ex-avatar"><ExamAvatar talking={playing} /><figcaption>Interviewer</figcaption></figure>
        <div className="ex-panel">
          <div className="ex-play">
            <button type="button" aria-label="다시 듣기" disabled={!canReplay} onClick={() => void play(item.text)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg></button>
            <p><b>Play</b> {playing ? '질문을 듣는 중입니다' : canReplay ? `다시 듣기는 질문이 끝나고 5초 안에 한 번 쓸 수 있습니다 (${Math.ceil((replayUntil - now) / 1000)}초)` : plays >= 2 ? '질문을 두 번 들었습니다' : '다시 듣기 시간이 지났습니다'}</p>
          </div>
          <div className="ex-recline" aria-live="polite"><span className={'ex-dot' + (recording || (recognitionStatus === '영어 인식 중' && !playing) ? ' on' : '')} />{playing ? '질문 재생 중' : recording ? '녹음 중' : listen ? recognitionStatus || '영어 인식 대기' : mic ? '대기' : '녹음 없이 진행'}
            {listen && !playing && <span className="sp-muted">{words(live).length}단어</span>}</div>
          {!playing && captureError && <p role="status" className="sp-note">{captureError}</p>}
          {!playing && listen && recognitionStatus && <p role="status" className="sp-note">{recognitionStatus}</p>}
          {showText ? <p className="sp-question" lang="en">{item.text}</p> : <p className="ex-blank">실제 시험처럼 질문은 소리로만 나옵니다. 글로 보기를 누르면 이 자리에 질문이 나옵니다.</p>}
          {listen && showLive && <p className="sp-transcript" lang="en">{live || '아직 인식한 말이 없습니다'}</p>}
          {over && <p className="sp-note">실제 본 시험 시간 40분을 넘었습니다.</p>}
        </div>
      </div>
      <div className="ex-foot">
        <button type="button" className="sp-btn" disabled={!playing} onClick={() => stopSpeaking()}>정지</button>
        <button type="button" className="sp-btn" onClick={() => setShowText(v => !v)}>{showText ? '글 숨기기' : '글로 보기'}</button>
        {listen && <button type="button" className="sp-btn" onClick={() => setShowLive(v => !v)}>{showLive ? '인식 숨기기' : '인식 보기'}</button>}
        {analyzing && <button type="button" className="sp-btn" onClick={() => analysisAbort.current?.abort()}>인식 건너뛰기</button>}
        <button type="button" className="sp-btn" disabled={analyzing} onClick={() => void end()}>종료</button>
        <button type="button" className="sp-btn primary ex-next" disabled={analyzing} onClick={() => void next()}>{analyzing ? '답변 분석 중' : 'Next'}</button>
      </div>
    </div>
  </div>
}
