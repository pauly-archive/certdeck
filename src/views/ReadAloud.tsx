import Guide from './Guide'
import { useEffect, useMemo, useRef, useState } from 'react'
import { TOEIC_SETS, partOf } from '../speaking/toeic'
import { readingSentences } from '../speaking/readCheck'
import { captureSettings, Recorder, canSpeak, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber, canUseRecognition } from '../speaking/transcribe'
import { transcribeRecording } from '../speaking/localSpeech'
import ClipPlayer from './ClipPlayer'
import ReadCheck from './ReadCheck'

type Phase = 'idle' | 'reading' | 'checking'

/** TOEIC 소리 내어 읽기 지문을 한 문장씩 읽고 음성 인식 결과와 맞춰 보는 연습. 시간 제한은 없습니다. */
export default function ReadAloud({ onExit }: { onExit: () => void }) {
  const sentences = useMemo(() => readingSentences(TOEIC_SETS.flatMap(s => s.questions.filter(q => partOf(q.no)?.kind === 'read').map(q => q.text))), [])
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [heard, setHeard] = useState<string | null>(null)
  const [live, setLive] = useState('')
  const [status, setStatus] = useState('')
  const [clip, setClip] = useState('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const opened = useRef(false)
  const token = useRef(0)
  const mounted = useRef(true)
  const mode = captureSettings.mode
  const listen = mode !== 'record' && canUseRecognition(mode)
  const sentence = sentences[index] ?? ''

  useEffect(() => {
    mounted.current = true
    const t = transcriber.current
    t.onChange = setLive
    t.onStatus = () => setStatus(t.error || (t.listening ? '영어 인식 중' : '영어 인식 대기'))
    return () => {
      mounted.current = false
      token.current++
      stopSpeaking()
      t.onChange = t.onStatus = null
      t.stop()
      recorder.current.close()
    }
  }, [])
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip) }, [clip])

  async function listenSentence() {
    unlockAudio()
    const mine = ++token.current
    setPlaying(true)
    await speak(sentence)
    if (token.current === mine && mounted.current) setPlaying(false)
  }
  function stopListen() {
    token.current++
    stopSpeaking()
    setPlaying(false)
  }
  async function startReading() {
    unlockAudio()
    stopListen()
    setHeard(null)
    setLive('')
    setStatus('')
    if (clip) { URL.revokeObjectURL(clip); setClip('') }
    if (mode !== 'recognize' && !opened.current) opened.current = await recorder.current.open()
    if (!mounted.current) return
    if (opened.current && recorder.current.stream) recorder.current.start()
    if (listen && mode !== 'local') transcriber.current.start(captureSettings.deviceId ? recorder.current.track : undefined)
    setPhase('reading')
  }
  async function stopReading() {
    setPhase('checking')
    const local = listen && mode === 'local'
    const [blob, liveText] = await Promise.all([recorder.current.stop(), listen && !local ? transcriber.current.finish() : Promise.resolve('')])
    let text = liveText
    if (local && blob) {
      try { text = await transcribeRecording(blob, m => { if (mounted.current) setStatus(m) }) }
      catch (error) { if (mounted.current) setStatus((error as Error).message) }
    }
    if (!mounted.current) return
    if (blob) setClip(URL.createObjectURL(blob))
    setHeard(listen ? text : null)
    setPhase('idle')
  }
  function go(next: (i: number) => number) {
    if (phase !== 'idle') return
    stopListen()
    setHeard(null)
    setLive('')
    if (clip) { URL.revokeObjectURL(clip); setClip('') }
    setIndex(next)
  }
  const move = (step: number) => go(i => (i + step + sentences.length) % sentences.length)

  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">문장 읽기 연습</h1>
    <p className="sp-lead">TOEIC 1번과 2번 소리 내어 읽기 지문을 한 문장씩 읽어요. 다 읽으면 인식되지 않은 단어와 덧붙은 단어를 보여 줘요. 시간 제한은 없어요.</p>
    {!listen && <p className="sp-note">이 브라우저나 지금 설정에서는 음성 인식을 쓸 수 없어 발음 확인은 하지 않아요. 녹음을 들으며 연습해요. 말하기 목록의 마이크 테스트에서 인식 방식을 바꿀 수 있어요.</p>}
    <section className="sp-summary" aria-labelledby="ra-now">
      <div className="ra-head">
        <h2 id="ra-now">{index + 1} / {sentences.length}번째 문장</h2>
        <label className="sp-mic-label ra-jump">문장 고르기
          <select value={index} disabled={phase !== 'idle'} onChange={e => { const n = Number(e.target.value); go(() => n) }}>
            {sentences.map((t, i) => <option key={i} value={i}>{i + 1}. {t.length > 36 ? t.slice(0, 36) + '...' : t}</option>)}
          </select>
        </label>
      </div>
      <p className="sp-passage" lang="en">{sentence}</p>
      <div className="sp-options">
        <button type="button" className="sp-btn" onClick={() => void listenSentence()} disabled={!canSpeak() || playing || phase !== 'idle'}>듣기</button>
        <button type="button" className="sp-btn" onClick={stopListen} disabled={!playing}>정지</button>
        {phase === 'reading'
          ? <button type="button" className="sp-btn primary" onClick={() => void stopReading()}>다 읽었어요</button>
          : <button type="button" className="sp-btn primary" onClick={() => void startReading()} disabled={phase !== 'idle'}>읽기 시작</button>}
        <span className="sp-muted" aria-live="polite">{playing ? '문장을 읽어 주는 중이에요' : phase === 'reading' ? (opened.current ? '녹음 중이에요' : listen ? '인식 중이에요' : '녹음할 수 없어요') : phase === 'checking' ? '확인하는 중이에요' : ''}</span>
      </div>
      {phase === 'reading' && listen && mode !== 'local' && <p className="sp-transcript" lang="en">{live || '아직 인식한 말이 없어요'}</p>}
      {status && phase !== 'reading' && <p className="sp-muted" role="status">{status}</p>}
      {recorder.current.error && <p className="sp-note" role="status">{recorder.current.error}</p>}
      {clip && <ClipPlayer src={clip} />}
      {heard !== null && <ReadCheck passage={sentence} heard={heard} />}
      <div className="sp-actions">
        <button type="button" className="sp-btn" onClick={() => move(-1)} disabled={phase !== 'idle'}>이전 문장</button>
        <button type="button" className="sp-btn" onClick={() => move(1)} disabled={phase !== 'idle'}>다음 문장</button>
      </div>
    </section>
    <Guide title="문장과 인식 안내">
      <ul className="sp-notes">
        <li>문장은 이 앱이 새로 쓴 연습 지문 {TOEIC_SETS.length}회분에서 나눈 {sentences.length}개예요.</li>
        {listen && <li>{mode === 'local' ? '기기 내 영어 인식으로 녹음을 분석해요. 처음에는 모델을 내려받느라 시간이 걸려요.' : '브라우저 음성 인식을 써요. Chrome과 Edge는 인식하려고 소리를 브라우저 회사의 음성 서버로 보내요.'}</li>}
        <li>녹음과 인식한 글은 이 탭 메모리에만 두고 저장하지 않아요.</li>
      </ul>
    </Guide>
  </div>
}
