import { useEffect, useRef, useState } from 'react'
import { BUILTIN_BANK, OPIC_TYPES, pickRoleplay, refsFor, roleplayItems, seeded } from '../speaking/opic'
import type { BankRoleplay, OpicBank, OpicItem } from '../speaking/opic'
import { SOURCE_NAMES, sentences, words } from '../speaking/estimate'
import type { Answer } from '../speaking/estimate'
import { roleplayCheck } from '../speaking/roleplay'
import { captureSettings, Recorder, canSpeak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber, canUseRecognition } from '../speaking/transcribe'
import { loadOpicBank } from '../speaking/bank'
import { saveSpeakingResult } from '../speaking/resultStore'
import ClipPlayer from './ClipPlayer'
import OpicQuestion from './OpicQuestion'
import type { AskDone } from './OpicQuestion'

type Stage = 'intro' | 'question' | 'review'
const RANDOM = 'random'
const STEPS = [11, 12, 13]

/** OPIc 롤플레이 세 문항(11 질문하기, 12 문제 해결, 13 관련 경험)만 실제 흐름으로 연습합니다. */
export default function OpicRoleplay({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('intro')
  const [bank, setBank] = useState<OpicBank>(BUILTIN_BANK)
  const [bankNote, setBankNote] = useState('문항을 불러오는 중이에요.')
  const [choice, setChoice] = useState(RANDOM)
  const [role, setRole] = useState<BankRoleplay | null>(null)
  const [items, setItems] = useState<OpicItem[]>([])
  const [index, setIndex] = useState(0)
  const [voice, setVoice] = useState(canSpeak())
  const [listen, setListen] = useState(() => captureSettings.mode !== 'record' && canUseRecognition(captureSettings.mode))
  const [mic, setMic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [startedAt, setStartedAt] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Answer>>({})
  const [clips, setClips] = useState<Record<number, string>>({})
  const [saved, setSaved] = useState<'' | 'ok' | 'error'>('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const urls = useRef<Record<number, string>>({})
  const runId = useRef('')
  useEffect(() => { if (stage === 'review') recorder.current.close() }, [stage])
  const item = items[index]

  useEffect(() => {
    let alive = true
    void loadOpicBank().then(r => { if (alive) { setBank(r.bank); setBankNote(r.note) } })
    return () => { alive = false; stopSpeaking(); transcriber.current.stop(); recorder.current.close(); Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)) }
  }, [])

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
    setAnswers({})
  }
  function keep(q: OpicItem, d: AskDone) {
    if (d.answer) setAnswers(a => ({ ...a, [q.no]: d.answer }))
    if (!d.blob) return
    if (urls.current[q.no]) URL.revokeObjectURL(urls.current[q.no])
    urls.current = { ...urls.current, [q.no]: URL.createObjectURL(d.blob) }
    setClips(urls.current)
  }
  async function checkMic() {
    unlockAudio()
    setBusy(true)
    setMic(captureSettings.mode === 'recognize' ? false : await recorder.current.open())
    setBusy(false)
  }
  async function begin() {
    unlockAudio()
    setBusy(true)
    setMic(captureSettings.mode === 'recognize' ? false : await recorder.current.open())
    setBusy(false)
    forget()
    const picked = bank.roleplays.find(r => r.id === choice) ?? pickRoleplay(bank, seeded(Date.now()))
    setRole(picked)
    setItems(roleplayItems(picked))
    setIndex(0)
    setSaved('')
    runId.current = 'roleplay-' + Date.now()
    setStartedAt(Date.now())
    setStage('question')
  }
  function next(d: AskDone) {
    keep(item, d)
    if (index + 1 >= items.length) setStage('review')
    else setIndex(i => i + 1)
  }
  function end(d: AskDone) {
    keep(item, d)
    setStage('review')
  }

  const source = bank.source === 'private'
    ? `응시 후기의 기출 주제로 만든 비공개 롤플레이 ${bank.roleplays.length}세트를 써요.`
    : `${bankNote ? bankNote + ' ' : ''}기본 연습 롤플레이 ${bank.roleplays.length}세트예요.`

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 롤플레이 연습</h1>
    <p className="sp-lead">11번 질문하기, 12번 문제 해결, 13번 관련 경험 세 문항만 실제처럼 풀어요. 질문은 두 번까지 듣고 답변 시간 제한은 없어요. 끝나면 전체 등급 대신 롤플레이 근거와 보완할 점을 보여 줘요.</p>
    <fieldset className="sp-choice sp-grid"><legend>롤플레이 세트</legend>
      <label><input type="radio" name="rp-set" checked={choice === RANDOM} onChange={() => setChoice(RANDOM)} />무작위</label>
      {bank.roleplays.map(r => {
        const n = refsFor(bank, 'rp:' + r.id).length
        return <label key={r.id}><input type="radio" name="rp-set" checked={choice === r.id} onChange={() => setChoice(r.id)} />{r.name}{n > 0 && <span className="sp-muted">후기 {n}건</span>}</label>
      })}
    </fieldset>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={() => void checkMic()} disabled={busy}>{busy ? '확인 중' : '마이크 확인'}</button>
      <span className={mic ? '' : 'sp-muted'}>{mic === null ? '아직 확인하지 않았어요' : mic ? '마이크 연결됨 (녹음 테스트에서 실제 소리 확인)' : captureSettings.mode === 'recognize' ? '영어 인식만 사용하도록 설정됨' : recorder.current.error || '마이크를 쓸 수 없어 녹음 없이 진행해요'}</span>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
      <label className="sp-check"><input type="checkbox" checked={listen} disabled={!canUseRecognition(captureSettings.mode)} onChange={e => setListen(e.target.checked)} />답변을 글로 인식해 질문 수와 대안 수와 시제 세기</label>
    </div>
    <ul className="sp-notes">
      <li>{source} 무작위는 응시 후기가 많은 세트가 더 자주 나와요.</li>
      <li>질문이 끝나면 녹음이 시작돼요. 다 말했으면 Next 를 눌러요. 다시 듣기는 질문이 끝나고 5초 안에만 돼요.</li>
      <li>{captureSettings.mode === 'local' ? '기기 내 인식은 문항 녹음을 마치면 영어를 분석합니다. 첫 사용 시 약 160MB 모델을 내려받으며 음성은 서버로 전송되지 않습니다.' : canUseRecognition(captureSettings.mode) ? '음성 인식은 브라우저 기능을 써요. Chrome 과 Edge 는 인식하려고 소리를 브라우저 회사의 음성 서버로 보내요. 원하지 않으면 끄고 진행해요.' : '이 브라우저는 음성 인식을 지원하지 않아요. 답변 시간만 보여 줘요. Chrome 이나 Edge 에서 열면 질문 수와 대안 수와 시제까지 봐요.'}</li>
      <li>녹음과 인식한 글은 이 탭 메모리에만 있고 서버로 보내지 않아요.</li>
    </ul>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
      <button type="button" className="sp-btn primary" onClick={() => void begin()} disabled={busy}>시작</button>
    </div>
  </div>

  if (stage === 'question' && item) return <OpicQuestion key={item.no} item={item} steps={STEPS} voice={voice} listen={listen} mic={mic}
    recorder={recorder.current} transcriber={transcriber.current} startedAt={startedAt} onNext={next} onEnd={end} />

  const check = roleplayCheck(items.map(q => answers[q.no]).filter(Boolean))
  const refs = role ? refsFor(bank, 'rp:' + role.id) : []
  function saveResult() {
    try {
      saveSpeakingResult({ test: 'opic-roleplay', id: runId.current || 'roleplay-' + Date.now(), at: new Date().toISOString(), topic: bank.source === 'builtin' && role ? role.name : null,
        answered: check.answered, method: check.method, asks: check.asks, options: check.options, past: check.past })
      setSaved('ok')
    } catch {
      setSaved('error')
    }
  }
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">롤플레이 연습 돌아보기</h1>
    <p className="sp-lead">{role ? `${role.name} 세트` : '롤플레이'}를 {check.answered} / 3문항 답했어요. 롤플레이만으로는 전체 등급을 낼 수 없어 롤플레이 근거만 보여 줘요.</p>
    <section className="sp-summary sp-estimate" aria-labelledby="rp-basis">
      <h2 id="rp-basis">롤플레이 근거</h2>
      <ul className="sp-notes">{check.basis.map(b => <li key={b.text}>{b.text} <span className="sp-src">{SOURCE_NAMES[b.source]}</span></li>)}</ul>
      <h3>보완할 점</h3>
      <ol className="sp-notes">{check.tips.map(t => <li key={t}>{t}</li>)}</ol>
      <p className="sp-note">질문 표현과 대안 표현과 시제를 세는 기준은 OPIc 모의고사의 예상 등급과 같아요. 근거마다 ACTFL 등급 설명, 응시 후기, 이 앱이 정한 연습용 기준 중 어디서 왔는지 붙였어요. 실제 채점 방식은 공개되지 않았어요.</p>
    </section>
    <ol className="sp-review">{items.map(q => {
      const a = answers[q.no]
      return <li key={q.no} className="sp-review-item">
        <header><b>Q{q.no}</b><span>{OPIC_TYPES[q.type].label}</span>
          {a ? <span className="sp-muted">{a.seconds}초{a.text !== null ? `, ${words(a.text).length}단어, 약 ${sentences(a.text)}문장` : ''}</span> : <span className="sp-muted">풀지 않음</span>}</header>
        <p className="sp-question" lang="en">{q.text}</p>
        {a?.text && <p className="sp-transcript" lang="en">{a.text}</p>}
        {a && a.text === '' && <p className="sp-muted">인식한 말이 없어요.</p>}
        <ClipPlayer src={clips[q.no]} />
      </li>
    })}</ol>
    {refs.length > 0 && <details className="sp-sample"><summary>이 롤플레이가 나온 응시 후기 {refs.length}건</summary>
      <ul className="sp-notes">{refs.slice(0, 3).map(r => <li key={r.text}>{r.text}</li>)}</ul></details>}
    <section className="sp-summary">
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '말하기 첫 화면의 최근 기록에서 볼 수 있어요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : '답한 문항 수와 질문 수, 대안 수, 13번 시제를 이 브라우저에 남겨요. 비공개 문항 이름은 남기지 않아요.'}</span>
      </div>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { forget(); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
