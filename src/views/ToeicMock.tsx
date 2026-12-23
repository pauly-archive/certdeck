import { useEffect, useMemo, useRef, useState } from 'react'
import { TOEIC_LEVELS, TOEIC_PARTS, TOEIC_SETS, maxRaw, partOf, toeicSteps } from '../speaking/toeic'
import type { ToeicQuestion, ToeicSchedule, ToeicSet } from '../speaking/toeic'
import { Recorder, beep, canSpeak, clock, readingTime, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import ClipPlayer from './ClipPlayer'
import { saveSpeakingResult } from '../speaking/resultStore'

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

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
  const urls = useRef<Record<number, string>>({})
  const set = TOEIC_SETS.find(s => s.id === setId) ?? TOEIC_SETS[0]
  const steps = useMemo(() => toeicSteps(set), [set])

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
  }
  async function save(no: number) {
    const blob = await recorder.current.stop()
    if (!blob) return
    if (urls.current[no]) URL.revokeObjectURL(urls.current[no])
    urls.current = { ...urls.current, [no]: URL.createObjectURL(blob) }
    setClips(urls.current)
  }

  useEffect(() => () => { stopSpeaking(); recorder.current.close(); Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)) }, [])
  useEffect(() => {
    if (stage !== 'run') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'run') return
    if (index >= steps.length) { setStage('review'); return }
    let alive = true
    const next = () => { if (alive) setIndex(i => i + 1) }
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
    if (step.phase === 'response') recorder.current.start()
    const timer = setTimeout(() => {
      if (step.phase === 'response') void save(step.q).then(next)
      else next()
    }, ms)
    return () => { alive = false; clearTimeout(timer) }
  }, [stage, index, steps, voice])

  async function start() {
    unlockAudio()
    setBusy(true)
    const ok = await recorder.current.open()
    setMic(ok)
    forget()
    setScores({})
    setSaved('')
    runId.current = 'toeic-' + Date.now()
    setIndex(0)
    setBusy(false)
    setStage('run')
  }
  async function end() {
    stopSpeaking()
    const step = steps[index]
    if (step && step.type === 'timer' && step.phase === 'response') await save(step.q)
    else recorder.current.discard()
    setStage('review')
  }

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">TOEIC Speaking 모의고사</h1>
    <p className="sp-lead">실제 시험과 같은 11문항, 같은 준비 시간과 답변 시간으로 진행합니다. 시작하면 멈추지 않고 끝까지 이어집니다.</p>
    <table className="sp-table sp-format"><thead><tr><th>문항</th><th>유형</th><th>준비</th><th>답변</th><th>배점</th></tr></thead>
      <tbody>{TOEIC_PARTS.map(p => <tr key={p.kind}><td>{p.first === p.last ? p.first : p.first + '~' + p.last}</td><td>{p.label}</td>
        <td>{p.reading ? `읽기 ${p.reading}초, 문항마다 ${p.prep}초` : `${p.prep}초`}</td><td>{[...new Set(p.response)].map(s => s + '초').join(', ')}</td><td>0~{p.scale}점</td></tr>)}</tbody></table>
    <div className="sp-options">
      <fieldset className="sp-choice"><legend>회차</legend>
        {TOEIC_SETS.map(s => <label key={s.id}><input type="radio" name="toeic-set" checked={setId === s.id} onChange={() => setSetId(s.id)} />{s.title}</label>)}
      </fieldset>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
    </div>
    <ul className="sp-notes">
      <li>문항과 그림은 모두 이 앱에서 새로 만든 연습용입니다. 형식과 시간은 ETS TOEIC Speaking 응시자 안내서를 따릅니다.</li>
      <li>마이크를 허용하면 답변 시간마다 녹음합니다. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않으며 화면을 나가면 지워집니다.</li>
      <li>음성은 브라우저 음성 합성을 씁니다. 브라우저마다 목소리가 다릅니다.</li>
    </ul>
    <button type="button" className="sp-btn primary" onClick={start} disabled={busy}>{busy ? '마이크 확인 중' : '시작'}</button>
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
    return <div className="sp-view">
      <div className="sp-run">
        <div className="sp-bar">
          <span><b>Question {step.q}</b> of 11</span><span className="sp-muted">{part.name}</span>
        </div>
        <div className="sp-status">
          <span className={'sp-phase' + (recording ? ' sp-rec' : '')} aria-live="polite">{phase}{recording ? (mic ? ' 녹음 중' : ' 녹음 없음') : ''}</span>
          <span className="sp-time">{timed ? clock(left) : ''}</span>
        </div>
        <div className="sp-track" aria-hidden="true"><i style={{ width: timed ? Math.min(100, Math.max(0, 100 - left / (step.seconds * 10))) + '%' : '0%' }} /></div>
        <div className="sp-body">
          {step.type === 'narrate' && step.directions
            ? <div className="sp-directions"><p className="sp-part">Questions {part.first === part.last ? part.first : part.first + '-' + part.last}: {part.name}</p><p lang="en">{part.directions}</p></div>
            : <Prompt set={set} q={q} caption={caption || (voice || (timed && step.phase === 'reading') ? '' : q.text)} voice={voice} />}
        </div>
      </div>
      <div className="sp-actions"><button type="button" className="sp-btn" onClick={end}>종료</button></div>
    </div>
  }

  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  const rated = Object.keys(scores).length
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
        {q.sample && <details className="sp-sample"><summary>예시 답변</summary><p lang="en">{q.sample}</p></details>}
        {q.no === part.first && <p className="sp-tip">{part.tip}</p>}
        <label className="sp-score">자가 채점
          <select value={scores[q.no] ?? ''} onChange={e => {
            const v = e.target.value
            setScores(s => { const n = { ...s }; if (v === '') delete n[q.no]; else n[q.no] = Number(v); return n })
            setSaved('')
          }}><option value="">선택</option>{part.rubric.map((r, i) => <option key={i} value={i}>{i}점: {r}</option>)}</select>
        </label>
      </li>
    })}</ol>
    <section className="sp-summary">
      <h2>자가 채점 합계</h2>
      <p><b className="sp-total">{total}</b> / {maxRaw()}점 <span className="sp-muted">채점한 문항 {rated} / 11</span></p>
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={!rated || saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '말하기 첫 화면의 최근 기록에서 볼 수 있어요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : rated ? '자가 채점 합계를 이 브라우저에 남겨요.' : '한 문항 이상 채점하면 저장할 수 있어요.'}</span>
      </div>
      <p className="sp-note">실제 점수는 문항별 점수를 합산해 0~200점, 10점 단위로 환산합니다. ETS는 환산표를 공개하지 않으므로 이 화면은 예상 점수를 계산하지 않습니다.</p>
      <table className="sp-table"><thead><tr><th>레벨</th><th>점수 범위</th></tr></thead>
        <tbody>{TOEIC_LEVELS.map(l => <tr key={l.level}><td>Level {l.level}</td><td>{l.range}</td></tr>)}</tbody></table>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { forget(); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
