import { useEffect, useMemo, useRef, useState } from 'react'
import Guide from './Guide'
import { TOEIC_LEVELS, TOEIC_PARTS, TOEIC_SETS, maxRaw, partOf, retrySteps, toeicSteps } from '../speaking/toeic'
import { toeicRange } from '../speaking/estimate'
import type { ToeicQuestion, ToeicSchedule, ToeicSet } from '../speaking/toeic'
import { captureSettings, Recorder, beep, canSpeak, readingTime, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber, canUseRecognition } from '../speaking/transcribe'
import { transcribeRecording } from '../speaking/localSpeech'
import ClipPlayer from './ClipPlayer'
import RetryCompare from './RetryCompare'
import ReadCheck from './ReadCheck'
import ToeicRubric, { PartRubric } from './ToeicRubric'
import { checkReading } from '../speaking/readCheck'
import { retryKey, side } from '../speaking/retry'
import { saveSpeakingResult } from '../speaking/resultStore'

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
/** Countdown in the 00:00:45 form the ETS sample test shows. */
const hms = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `00:${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }

function Schedule({ data }: { data: ToeicSchedule }) {
  return <div className="sp-schedule" lang="en">
    <p className="sp-schedule-title">{data.title}</p>
    {data.notes.map(n => <p key={n} className="sp-schedule-note">{n}</p>)}
    <table className="sp-table"><thead><tr>{data.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
  </div>
}

function Prompt({ set, q, caption, voice }: { set: ToeicSet; q: ToeicQuestion; caption: string; voice: boolean }) {
  const part = partOf(q.no)
  if (part.kind === 'read') return <p className="sp-passage" lang="en">{q.text}</p>
  if (part.kind === 'picture') return <img className="sp-picture" src={import.meta.env.BASE_URL + q.picture.src} alt={q.picture.alt} />
  if (part.kind === 'respond') return <div lang="en"><p className="sp-context">{set.interview}</p><p className="sp-question">Question {q.no}. {q.text}</p></div>
  if (part.kind === 'opinion') return <p className="sp-question" lang="en">{q.text}</p>
  return <div><Schedule data={set.schedule} />
    {voice ? <p className="sp-muted sp-hint">질문은 음성으로만 나옵니다. 10번 질문은 두 번 들려줍니다.</p>
      : caption && <p className="sp-caption" lang="en">{caption}</p>}
  </div>
}

type Stage = 'intro' | 'run' | 'review'

export default function ToeicMock({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('intro')
  const [setId, setSetId] = useState(TOEIC_SETS[0].id)
  const [voice, setVoice] = useState(canSpeak())
  const [listen, setListen] = useState(() => captureSettings.mode !== 'record' && canUseRecognition(captureSettings.mode))
  const [recordingActive, setRecordingActive] = useState(false)
  const [captureError, setCaptureError] = useState('')
  const [recognitionStatus, setRecognitionStatus] = useState('')
  const [localStatus, setLocalStatus] = useState<Record<number, string>>({})
  const localBlobs = useRef<Record<number, Blob>>({})
  const [transcripts, setTranscripts] = useState<Record<number, string>>({})
  const [mic, setMic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [index, setIndex] = useState(0)
  const [deadline, setDeadline] = useState({ index: -1, at: 0 })
  const [now, setNow] = useState(() => Date.now())
  const [clips, setClips] = useState<Record<number, string>>({})
  const [scores, setScores] = useState<Record<number, number>>({})
  const [saved, setSaved] = useState<'' | 'ok' | 'error'>('')
  const runId = useRef('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const ending = useRef(false)
  const aliveView = useRef(true)
  const pendingSave = useRef<{ no: number; promise: Promise<void> } | null>(null)
  const urls = useRef<Record<number, string>>({})
  /** 문항별 다시 풀기. 녹음과 인식 글은 retryKey(no) 칸에 두어 처음 답을 덮지 않습니다. */
  const [retryNo, setRetryNo] = useState<number | null>(null)
  const [retried, setRetried] = useState<number[]>([])
  const [retryScores, setRetryScores] = useState<Record<number, number>>({})
  /** 기기 내 인식을 마친 녹음. 다시 풀고 돌아왔을 때 처음 녹음을 또 분석하지 않습니다. */
  const analyzed = useRef(new Set<number>())
  const set = TOEIC_SETS.find(s => s.id === setId) ?? TOEIC_SETS[0]
  const fullSteps = useMemo(() => toeicSteps(set), [set])
  const steps = useMemo(() => (retryNo ? retrySteps(set, retryNo) : fullSteps), [retryNo, set, fullSteps])
  const keyOf = (no: number) => (retryNo ? retryKey(no) : no)

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
    localBlobs.current = {}
    analyzed.current.clear()
    setLocalStatus({})
    setTranscripts({})
    setRetried([])
    setRetryScores({})
  }
  function save(no: number): Promise<void> {
    if (pendingSave.current?.no === no) return pendingSave.current.promise
    const promise = (async () => {
      const [blob, heard] = await Promise.all([recorder.current.stop(), listen && captureSettings.mode !== 'local' ? transcriber.current.finish() : Promise.resolve('')])
      if (!aliveView.current) return
      setRecordingActive(false)
      if (heard) setTranscripts(t => ({ ...t, [no]: heard }))
      if (!blob) return
      if (listen && captureSettings.mode === 'local') {
        localBlobs.current[no] = blob
        setLocalStatus(s => ({ ...s, [no]: '시험 종료 후 분석 예정' }))
      }
      if (urls.current[no]) URL.revokeObjectURL(urls.current[no])
      urls.current = { ...urls.current, [no]: URL.createObjectURL(blob) }
      setClips(urls.current)
    })()
    pendingSave.current = { no, promise }
    return promise
  }

  useEffect(() => {
    aliveView.current = true
    const r = recorder.current, t = transcriber.current
    r.onError = message => { setCaptureError(message); setRecordingActive(false) }
    t.onStatus = () => setRecognitionStatus(t.error || (t.listening ? '영어 인식 중' : '영어 인식 대기'))
    return () => {
      aliveView.current = false
      r.onError = null; t.onStatus = null
      stopSpeaking(); t.stop(); r.close()
      Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
      localBlobs.current = {}
    }
  }, [])
  useEffect(() => {
    if (stage === 'review') { recorder.current.close(); transcriber.current.stop() }
  }, [stage])
  useEffect(() => {
    if (stage !== 'review' || !listen || captureSettings.mode !== 'local') return
    const controller = new AbortController()
    void (async () => {
      for (const [rawNo, blob] of Object.entries(localBlobs.current)) {
        if (controller.signal.aborted) return
        const no = Number(rawNo)
        if (analyzed.current.has(no)) continue
        try {
          const text = await transcribeRecording(blob, message => {
            if (!controller.signal.aborted) setLocalStatus(s => ({ ...s, [no]: message }))
          }, controller.signal)
          if (controller.signal.aborted) return
          setTranscripts(t => ({ ...t, [no]: text }))
          setLocalStatus(s => ({ ...s, [no]: text ? '인식 완료' : '인식된 말이 없습니다.' }))
          analyzed.current.add(no)
        } catch (error) {
          if (controller.signal.aborted) return
          setLocalStatus(s => ({ ...s, [no]: (error as Error).message }))
        }
      }
    })()
    return () => controller.abort()
  }, [stage, listen])
  useEffect(() => {
    if (stage !== 'run') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'run') return
    if (index >= steps.length) { setStage('review'); return }
    let alive = true
    const next = () => { if (alive && !ending.current) setIndex(i => i + 1) }
    const step = steps[index]
    setNow(Date.now())
    if (step.type === 'narrate') {
      void (async () => {
        for (let k = 0; k < step.times && alive; k++) {
          if (k > 0) await wait(1200)
          if (!alive) return
          if (voice) await speak(step.say)
          else await wait(readingTime(step.say))
        }
        next()
      })()
      return () => { alive = false }
    }
    if (step.type === 'beep') {
      void beep().then(next)
      return () => { alive = false }
    }
    const ms = step.seconds * 1000
    setDeadline({ index, at: Date.now() + ms })
    if (step.phase === 'response') {
      pendingSave.current = null
      setCaptureError('')
      setRecognitionStatus('')
      setRecordingActive(mic ? recorder.current.start() : false)
      if (listen && captureSettings.mode === 'local') setRecognitionStatus('시험 종료 후 녹음된 영어를 기기 내에서 분석합니다.')
      // 기본 마이크면 브라우저가 직접 마이크를 열게 둡니다. 고른 마이크만 녹음 트랙으로 인식합니다.
      else if (listen) transcriber.current.start(captureSettings.deviceId ? recorder.current.track : undefined)
    }
    const timer = setTimeout(() => {
      if (step.phase === 'response') void save(keyOf(step.q)).then(next)
      else next()
    }, ms)
    return () => { alive = false; clearTimeout(timer) }
  }, [stage, index, steps, voice])

  async function start() {
    unlockAudio()
    setBusy(true)
    const ok = captureSettings.mode === 'recognize' ? false : await recorder.current.open()
    if (!aliveView.current) return
    ending.current = false
    setMic(ok)
    forget()
    setScores({})
    setSaved('')
    setRetryNo(null)
    runId.current = 'toeic-' + Date.now()
    setIndex(0)
    setBusy(false)
    setStage('run')
  }
  async function end() {
    if (ending.current) return
    ending.current = true
    stopSpeaking()
    const step = steps[index]
    if (step && step.type === 'timer' && step.phase === 'response') await save(keyOf(step.q))
    else { recorder.current.discard(); transcriber.current.stop() }
    setStage('review')
  }
  /** 돌아보기에서 고른 문항만 실제와 같은 준비 시간과 답변 시간으로 다시 풉니다. */
  async function retry(no: number) {
    unlockAudio()
    setBusy(true)
    const ok = captureSettings.mode === 'recognize' ? false : await recorder.current.open()
    if (!aliveView.current) return
    const k = retryKey(no)
    if (urls.current[k]) { URL.revokeObjectURL(urls.current[k]); const { [k]: _, ...rest } = urls.current; urls.current = rest; setClips(rest) }
    delete localBlobs.current[k]
    analyzed.current.delete(k)
    setTranscripts(t => { const { [k]: _, ...rest } = t; return rest })
    setLocalStatus(st => { const { [k]: _, ...rest } = st; return rest })
    setRetryScores(st => { const { [no]: _, ...rest } = st; return rest })
    setRetried(list => (list.includes(no) ? list : [...list, no]))
    ending.current = false
    setMic(ok)
    setRetryNo(no)
    setIndex(0)
    setBusy(false)
    setStage('run')
  }
  useEffect(() => {
    if (stage !== 'review' || !retryNo) return
    const el = document.getElementById('tc-retry-' + retryNo)
    if (el) { el.scrollIntoView({ block: 'start' }); el.focus() }
  }, [stage])

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">TOEIC Speaking 모의고사</h1>
    <p className="sp-lead">실제 시험과 같은 11문항을 같은 준비 시간과 답변 시간으로 풀어요. 시작하면 멈추지 않고 끝까지 이어져요.</p>
    <div className="sp-options">
      <fieldset className="sp-choice"><legend>회차</legend>
        {TOEIC_SETS.map(s => <label key={s.id}><input type="radio" name="toeic-set" checked={setId === s.id} onChange={() => setSetId(s.id)} /><span><b>{s.title}</b> {s.topics}</span></label>)}
      </fieldset>
      <label className="sp-check"><input type="checkbox" checked={listen} disabled={!canUseRecognition(captureSettings.mode)} onChange={e => setListen(e.target.checked)} />답변을 영어 글로 인식하기</label>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
    </div>
    <button type="button" className="sp-btn primary sp-start" onClick={start} disabled={busy}>{busy ? '마이크 확인 중' : '시작'}</button>
    <h2 className="sp-part">시험 구성</h2>
    <div className="sp-scroll"><table className="sp-table sp-format"><thead><tr><th>문항</th><th>유형</th><th>준비</th><th>답변</th><th>배점</th></tr></thead>
      <tbody>{TOEIC_PARTS.map(p => <tr key={p.kind}><td>{p.first === p.last ? p.first : p.first + '~' + p.last}</td><td>{p.label}</td>
        <td>{p.reading ? `읽기 ${p.reading}초, 문항마다 ${p.prep}초` : `${p.prep}초`}</td><td>{[...new Set(p.response)].map(s => s + '초').join(', ')}</td><td className="sp-nowrap">0~{p.scale}점</td></tr>)}</tbody></table></div>
    <details className="sp-sample"><summary>채점 기준표</summary>
      <ToeicRubric />
      {TOEIC_PARTS.map(p => <section key={p.kind} aria-label={p.label + ' 점수별 설명'}><h2 className="sp-part">{p.label} ({p.first === p.last ? p.first : p.first + ' ~ ' + p.last}번)</h2><PartRubric part={p} /></section>)}
    </details>
    <Guide title="녹음과 인식 안내">
      <ul className="sp-notes">
        <li>문항과 그림은 모두 이 앱에서 새로 만든 연습용이에요. 형식과 시간은 ETS TOEIC Speaking 응시자 안내서를 따라요.</li>
        <li>마이크를 허용하면 답변 시간마다 녹음해요. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않으며 화면을 나가면 지워져요.</li>
        <li>{captureSettings.mode === 'local' ? '시험 시간에 영향을 주지 않도록 시험이 끝난 뒤 녹음한 영어를 기기 안에서 분석해요. 처음 쓸 때 약 160MB 모델을 내려받아요.' : '영어 인식은 브라우저의 음성 서비스로 소리가 전송될 수 있어요. 원하지 않으면 끄고 진행해요.'}</li>
        <li>질문 음성은 브라우저 음성 합성을 써서 브라우저마다 목소리가 달라요.</li>
      </ul>
    </Guide>
  </div>

  if (stage === 'run') {
    const step = steps[Math.min(index, steps.length - 1)]
    const part = partOf(step.q)
    const q = set.questions.find(x => x.no === step.q)
    const timed = step.type === 'timer'
    const left = !timed ? 0 : deadline.index === index ? deadline.at - now : step.seconds * 1000
    const phase = step.type === 'narrate' ? (step.directions ? '안내' : '듣기') : step.type === 'beep' ? '답변 시작' : step.phase === 'prep' ? '준비 시간' : step.phase === 'reading' ? '읽기 시간' : '답변 시간'
    const caption = step.type === 'narrate' && step.caption ? step.say : ''
    const recording = timed && step.phase === 'response'
    const label = !timed ? '' : step.phase === 'response' ? 'RESPONSE TIME' : 'PREPARATION TIME'
    return <div className="sp-view sp-exam-view">
      <div className="ex ex-toeic">
        <div className="ex-head"><span className="ex-brand">TOEIC Speaking</span><span className="ex-q">{retryNo ? `다시 풀기, Question ${step.q}` : `Question ${step.q} of 11`}</span></div>
        <div className="ex-sub">Questions {part.first === part.last ? part.first : part.first + '-' + part.last}: {part.name}</div>
        <div className="ex-body">
          {step.type === 'narrate' && step.directions
            ? <div className="sp-directions"><p lang="en"><b>Directions:</b> {part.directions}</p><p className="sp-muted">평가 항목: {part.criteria}. 문항마다 0 ~ {part.scale}점이에요.</p></div>
            : <Prompt set={set} q={q} caption={caption || (voice || (timed && step.phase === 'reading') ? '' : q.text)} voice={voice} />}
        </div>
        {timed && <div className={'ex-timer' + (recording ? ' rec' : '')}><div><span>{label}</span><b>{hms(left)}</b></div></div>}
        <div className="sp-track" aria-hidden="true"><i style={{ width: timed ? Math.min(100, Math.max(0, 100 - left / (step.seconds * 10))) + '%' : '0%' }} /></div>
        {recording && (captureError || (!mic && captureSettings.mode !== 'recognize' && recorder.current.error)) && <p role="status" className="sp-note">{captureError || recorder.current.error}</p>}
        {recording && listen && recognitionStatus && <p role="status" className="sp-note">{recognitionStatus}</p>}
        <div className="ex-foot">
          <span className={'ex-recline' + (recording ? ' sp-rec' : '')} aria-live="polite"><span className={'ex-dot' + (recording && recordingActive ? ' on' : '')} />{phase}{recording ? (recordingActive ? ' 녹음 중' : ' 녹음 없음') : ''}</span>
          <button type="button" className="sp-btn ex-next" onClick={end}>종료</button>
        </div>
      </div>
    </div>
  }

  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  const rated = Object.keys(scores).length
  const range = rated === 11 ? toeicRange(total, maxRaw()) : null
  const levelOf = (score: number) => TOEIC_LEVELS.find(l => { const [lo, hi] = l.range.split('~').map(Number); return score >= lo && score <= hi })?.level ?? 1
  // Parts whose self-rated share is lowest come first in the advice.
  const weak = range ? TOEIC_PARTS.map(p => {
    const nos = Array.from({ length: p.last - p.first + 1 }, (_, i) => p.first + i)
    const got = nos.reduce((a, n) => a + (scores[n] ?? 0), 0)
    return { p, share: got / (nos.length * p.scale) }
  }).filter(x => x.share < 0.67).sort((a, b) => a.share - b.share).slice(0, 2) : []
  const saveResult = () => {
    try {
      saveSpeakingResult({ test: 'toeic', id: runId.current || 'toeic-' + Date.now(), at: new Date().toISOString(), setId: set.id, title: set.title, total, max: maxRaw(), rated })
      setSaved('ok')
    } catch {
      setSaved('error')
    }
  }
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">{set.title} 돌아보기</h1>
    <p className="sp-lead">녹음을 들으며 문항마다 채점 기준에 맞춰 스스로 점수를 고릅니다.</p>
    <ol className="sp-review">{set.questions.map(q => {
      const part = partOf(q.no)
      return <li key={q.no} className="sp-review-item">
        <header><b>Q{q.no}</b><span>{part.label}</span><span className="sp-muted">평가: {part.criteria}</span></header>
        {part.kind === 'info' && q.no === part.first && <Schedule data={set.schedule} />}
        {part.kind === 'picture' ? <img className="sp-thumb" src={import.meta.env.BASE_URL + q.picture.src} alt={q.picture.alt} />
          : <p lang="en" className={part.kind === 'read' ? 'sp-passage small' : 'sp-question'}>{part.kind === 'respond' && q.no === part.first ? set.interview + ' ' : ''}{part.kind === 'info' && q.no === part.first ? set.call + ' ' : ''}{q.text}</p>}
        <ClipPlayer src={clips[q.no]} />
        {listen && <p className="sp-transcript" lang="en">{transcripts[q.no] || localStatus[q.no] || '인식된 답변 없음'}</p>}
        {listen && part.kind === 'read' && transcripts[q.no] && <ReadCheck passage={q.text} heard={transcripts[q.no]} />}
        {q.sample && <details className="sp-sample"><summary>예시 답변</summary><p lang="en">{q.sample}</p></details>}
        {q.no === part.first && <p className="sp-tip">{part.tip}</p>}
        <label className="sp-score">자가 채점
          <select value={scores[q.no] ?? ''} onChange={e => {
            const v = e.target.value
            setScores(s => { const n = { ...s }; if (v === '') delete n[q.no]; else n[q.no] = Number(v); return n })
            setSaved('')
          }}><option value="">선택</option>{part.rubric.map((r, i) => <option key={i} value={i}>{i}점: {r}</option>)}</select>
        </label>
        <details className="sp-sample"><summary>{part.label} 채점 기준표</summary><PartRubric part={part} /></details>
        <div className="rt-box">
          <button type="button" className="sp-btn" disabled={busy} onClick={() => void retry(q.no)}>{retried.includes(q.no) ? '한 번 더 풀기' : '이 문항 다시 풀기'}</button>
          {!retried.includes(q.no) && <span className="sp-muted">준비 시간과 답변 시간은 실제와 같아요. 다시 자가 채점하고 처음 답과 비교해요.</span>}
        </div>
        {retried.includes(q.no) && (() => {
          const k = retryKey(q.no)
          const b = side(transcripts[q.no]), n = side(transcripts[k])
          const num = (x: number | null, unit: string, pre = '') => (x === null ? '인식 없음' : pre + x + unit)
          const score = (x: number | undefined) => (x === undefined ? '안 함' : `${x} / ${part.scale}점`)
          return <section className="rt-compare" id={'tc-retry-' + q.no} tabIndex={-1} aria-labelledby={'tc-rh-' + q.no}>
            <h3 id={'tc-rh-' + q.no}>다시 푼 답과 비교</h3>
            <ClipPlayer src={clips[k]} />
            {listen && <p className="sp-transcript" lang="en">{transcripts[k] || localStatus[k] || '인식된 답변 없음'}</p>}
            {listen && part.kind === 'read' && transcripts[k] && <ReadCheck passage={q.text} heard={transcripts[k]} title="다시 읽은 답의 발음 확인" />}
            <label className="sp-score">다시 자가 채점
              <select value={retryScores[q.no] ?? ''} onChange={e => {
                const v = e.target.value
                setRetryScores(st => { const x = { ...st }; if (v === '') delete x[q.no]; else x[q.no] = Number(v); return x })
              }}><option value="">선택</option>{part.rubric.map((r, i) => <option key={i} value={i}>{i}점: {r}</option>)}</select>
            </label>
            <RetryCompare caption={`Q${q.no} 처음 답과 다시 푼 답 비교`} rows={[
              ...(listen ? [{ label: '단어 수', before: num(b.words, '단어'), after: num(n.words, '단어') }, { label: '문장 수', before: num(b.sentences, '문장', '약 '), after: num(n.sentences, '문장', '약 ') }] : []),
              ...(listen && part.kind === 'read' ? [{ label: '인식 비율', before: transcripts[q.no] ? checkReading(q.text, transcripts[q.no]).ratio + '%' : '인식 없음', after: transcripts[k] ? checkReading(q.text, transcripts[k]).ratio + '%' : '인식 없음' }] : []),
              { label: '자가 채점', before: score(scores[q.no]), after: score(retryScores[q.no]) },
            ]} />
            <p className="sp-muted">다시 푼 답과 점수는 자가 채점 합계, 예상 점수, 결과 저장에 넣지 않아요.</p>
          </section>
        })()}
      </li>
    })}</ol>
    <section className="sp-summary">
      <h2>자가 채점 합계</h2>
      <p><b className="sp-total">{total}</b> / {maxRaw()}점 <span className="sp-muted">채점한 문항 {rated} / 11</span></p>
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={!rated || saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '말하기 첫 화면의 최근 기록에서 볼 수 있어요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : rated ? '자가 채점 합계를 이 브라우저에 남겨요.' : '한 문항 이상 채점하면 저장할 수 있어요.'}</span>
      </div>
      {range ? <div className="sp-estimate">
        <h2>예상 점수</h2>
        <p><b className="sp-total">{range.low}~{range.high}점</b> <span className="sp-muted">{levelOf(range.low) === levelOf(range.high) ? `Level ${levelOf(range.low)}` : `Level ${levelOf(range.low)} ~ ${levelOf(range.high)}`}</span></p>
        <h3>근거</h3>
        <ul className="sp-notes"><li>자가 채점 합계 {total} / {maxRaw()}점을 200점 만점에 비례해 10점 단위로 바꾼 점수와, 자가 채점이 후해지기 쉬워 그 아래 10점을 범위로 잡았습니다.</li>
          {TOEIC_PARTS.map(p => { const nos = Array.from({ length: p.last - p.first + 1 }, (_, i) => p.first + i); return <li key={p.kind}>{p.label}: {nos.reduce((a, n) => a + (scores[n] ?? 0), 0)} / {nos.length * p.scale}점</li> })}</ul>
        <h3>보완할 점</h3>
        <ol className="sp-notes">{weak.length ? weak.map(({ p }) => <li key={p.kind}><b>{p.label}</b> {p.tip}</li>) : <li>모든 유형이 배점의 3분의 2 이상입니다. 11번 의견 말하기를 이유 두 가지와 예시로 60초 채우는 연습을 이어 갑니다.</li>}</ol>
        <p className="sp-note">ETS는 환산표를 공개하지 않습니다. 실제 점수는 문항별 점수를 합산해 0~200점, 10점 단위로 환산하므로 이 범위는 연습용 추정입니다. 이 시험은 응시 후기 기반 문항 자료가 없어 새로 만든 연습 문항만 씁니다.</p>
      </div> : <p className="sp-note">11문항을 모두 채점하면 예상 점수 범위와 보완할 점을 보여 줍니다. ETS는 환산표를 공개하지 않으므로 범위는 연습용 추정입니다.</p>}
      <h2>채점 기준</h2>
      <ToeicRubric />
      <table className="sp-table"><thead><tr><th>레벨</th><th>점수 범위</th></tr></thead>
        <tbody>{TOEIC_LEVELS.map(l => <tr key={l.level}><td>Level {l.level}</td><td>{l.range}</td></tr>)}</tbody></table>
      <p className="sp-muted">레벨과 점수 범위는 ETS 의 말하기 능력 수준 설명 자료를 따라요. 2022년 6월 개편부터 공식 성적표에는 이 레벨 표기가 빠졌고 점수 범위는 그대로예요.</p>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { forget(); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
