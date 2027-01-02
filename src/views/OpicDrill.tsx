import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILTIN_BANK, OPIC_TYPES } from '../speaking/opic'
import type { OpicItem } from '../speaking/opic'
import { drillPool, drillSet } from '../speaking/drill'
import type { Scope } from '../speaking/drill'
import { loadOpicBank } from '../speaking/bank'
import { Recorder, canSpeak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber } from '../speaking/transcribe'
import OpicQuestion from './OpicQuestion'
import type { AskDone } from './OpicQuestion'
import ClipPlayer from './ClipPlayer'

const scopes = { survey: '서베이', unexpected: '돌발', roleplay: '롤플레이' }
type Attempt = { item: OpicItem; seconds?: number; clip?: string }

export default function OpicDrill({ onExit }: { onExit: () => void }) {
  const [bank, setBank] = useState(BUILTIN_BANK)
  const [scope, setScope] = useState<Scope>('unexpected')
  const [topic, setTopic] = useState('')
  const [type, setType] = useState('')
  const [size, setSize] = useState(3)
  const [voice, setVoice] = useState(canSpeak)
  const [record, setRecord] = useState(false)
  const [busy, setBusy] = useState(false)
  const [batch, setBatch] = useState<OpicItem[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [started, setStarted] = useState(0)
  const [review, setReview] = useState(false)
  const [recorder] = useState(() => new Recorder())
  const [transcriber] = useState(() => new Transcriber())
  const urls = useRef<string[]>([])
  const mounted = useRef(true)
  const pool = useMemo(() => drillPool(bank, scope), [bank, scope])
  const topics = [...new Map(pool.map(q => [q.topicId, q.topic])).entries()]
  const group = topic ? pool.filter(q => q.topicId === topic) : pool
  const types = [...new Set(group.map(q => q.type))]
  const choices = type ? group.filter(q => q.type === type) : group
  const available = new Set(choices.map(q => q.text)).size
  const current = batch[attempts.length]

  function release() {
    for (const url of urls.current) URL.revokeObjectURL(url)
    urls.current = []
  }
  useEffect(() => {
    mounted.current = true
    void loadOpicBank().then(({ bank }) => { if (mounted.current) setBank(bank) })
    return () => {
      mounted.current = false
      recorder.close()
      transcriber.stop()
      stopSpeaking()
      release()
    }
  }, [recorder, transcriber])

  async function start(items: OpicItem[]) {
    if (!items.length || busy) return
    setBusy(true)
    if (voice) unlockAudio()
    if (record) await recorder.open()
    if (!mounted.current) { recorder.close(); return }
    release()
    setAttempts([])
    setReview(false)
    setBatch(items)
    setStarted(Date.now())
    setBusy(false)
  }
  function finish(d: AskDone, end: boolean) {
    const clip = d.blob ? URL.createObjectURL(d.blob) : undefined
    if (clip) urls.current.push(clip)
    setAttempts([...attempts, { item: current, seconds: d.answer?.seconds, clip }])
    if (end || attempts.length + 1 === batch.length) {
      recorder.close()
      setReview(true)
    }
  }

  if (current && !review) return <OpicQuestion key={current.no} item={current} steps={batch.map(q => q.no)}
    recorder={recorder} transcriber={transcriber} voice={voice} listen={false} mic={!!recorder.stream}
    startedAt={started} onNext={d => finish(d, false)} onEnd={d => finish(d, true)} />

  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 유형별 말하기</h1>
    {review && <section className="sp-summary">
      <h2>답변 돌아보기</h2>
      <ol className="sp-review">{attempts.map(({ item, seconds, clip }) => <li className="sp-review-item" key={item.no}>
        <header><b>{item.no}번 {item.topic}</b> {OPIC_TYPES[item.type].label} {seconds == null ? '답변 없음' : seconds + '초'}</header>
        <p lang="en" className="sp-question">{item.text}</p>
        <ClipPlayer src={clip} />
        <p className="sp-tip">{OPIC_TYPES[item.type].tip}</p>
        <button className="sp-btn" type="button" disabled={busy} onClick={() => void start([{ ...item, no: 1 }])}>이 문항 다시 풀기</button>
      </li>)}</ol>
    </section>}
    <fieldset className="sp-choice" disabled={busy}>
      <legend>연습 범위</legend>
      {(Object.keys(scopes) as Scope[]).map(id => <label key={id}>
        <input type="radio" name="scope" checked={scope === id} onChange={() => { setScope(id); setTopic(''); setType('') }} />{scopes[id]}
      </label>)}
    </fieldset>
    <div className="sp-options">
      <label className="sp-mic-label">주제
        <select value={topic} onChange={e => { setTopic(e.target.value); setType('') }}>
          <option value="">모든 주제</option>
          {topics.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="sp-mic-label">질문 유형
        <select value={type} onChange={e => setType(e.target.value)}>
          <option value="">유형 섞기</option>
          {types.map(id => <option key={id} value={id}>{OPIC_TYPES[id].label}</option>)}
        </select>
      </label>
      <label className="sp-mic-label">문항 수
        <select value={size} onChange={e => setSize(Number(e.target.value))}>
          {[1, 3, 5, 10].map(n => <option key={n} value={n}>{n}개</option>)}
        </select>
      </label>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
      <label className="sp-check"><input type="checkbox" checked={record} onChange={e => setRecord(e.target.checked)} />답변 녹음하기</label>
    </div>
    <p className="sp-muted" aria-live="polite">조건에 맞는 {available}문항 중 {Math.min(available, size)}문항을 연습해요.</p>
    <p className="sp-note">모의고사 점수에는 반영하지 않아요. 녹음은 다시 시작하거나 화면을 나가면 지워져요.</p>
    <button type="button" className="sp-btn primary sp-start" disabled={busy || !available}
      onClick={() => void start(drillSet(choices, size, Math.random, batch.map(q => q.text)))}>{busy ? '준비 중' : review ? '새 문항 연습' : '연습 시작'}</button>
  </div>
}
