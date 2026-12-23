import { useEffect, useRef, useState } from 'react'
import { LEVELS, MIN_SURVEY, OPIC_TYPES, SURVEY, adjustLevel, firstSession, secondSession, seeded } from '../speaking/opic'
import type { Adjust, OpicItem } from '../speaking/opic'
import { Recorder, canSpeak, clock, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import ClipPlayer from './ClipPlayer'
import { saveSpeakingResult } from '../speaking/resultStore'

const AREAS = [
  { id: 'function', name: 'Function', text: '묘사, 서술, 비교, 질문, 문제 해결처럼 질문이 요구한 일을 해냈습니다' },
  { id: 'accuracy', name: 'Accuracy', text: '문법, 어휘, 발음이 듣는 사람이 이해하기에 충분히 정확했습니다' },
  { id: 'content', name: 'Content/Context', text: '익숙한 주제부터 낯선 상황까지 맥락에 맞는 내용을 말했습니다' },
  { id: 'text', name: 'Text Type', text: '단어나 짧은 문장이 아니라 문장을 이어 문단 단위로 말했습니다' },
]

const GRADES = [
  ['AL', '시제를 일관되게 쓰고 문단을 조리 있게 구성하며 낯선 상황의 문제도 설명하고 해결합니다'],
  ['IH', '예상하지 못한 상황에서도 대부분 사건을 설명하고 문제를 풀며 발화량과 어휘가 풍부합니다'],
  ['IM', '익숙한 주제에서 문장을 이어 자연스럽게 말하고 여러 표현을 시도합니다. OPIc은 IM3, IM2, IM1로 나눕니다'],
  ['IL', '일상 주제를 문장으로 말하고 좋아하는 주제에서는 자신 있게 대화에 참여합니다'],
  ['NH', '일상 주제 대부분을 문장으로 말하고 개인 정보를 묻고 답합니다'],
  ['NM', '외운 단어와 문장으로 말합니다'],
  ['NL', '영어 단어를 나열하는 수준으로 말합니다'],
]

const LIMIT = 40 * 60 * 1000

type Stage = 'intro' | 'survey' | 'self' | 'setup' | 'question' | 'adjust' | 'review'

export default function OpicMock({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('intro')
  const [picks, setPicks] = useState<string[]>([])
  const [level, setLevel] = useState(0)
  const [second, setSecond] = useState(0)
  const [items, setItems] = useState<OpicItem[]>([])
  const [index, setIndex] = useState(0)
  const [plays, setPlays] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [showText, setShowText] = useState(false)
  const [voice, setVoice] = useState(canSpeak())
  const [mic, setMic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [startedAt, setStartedAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [clips, setClips] = useState<Record<number, string>>({})
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState<'' | 'ok' | 'error'>('')
  const runId = useRef('')
  const recorder = useRef(new Recorder())
  const urls = useRef<Record<number, string>>({})
  const token = useRef(0)
  const rand = useRef(seeded(Date.now()))
  const item = items[index]

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
  }
  async function save(no: number) {
    const blob = await recorder.current.stop()
    setRecording(false)
    if (!blob) return
    if (urls.current[no]) URL.revokeObjectURL(urls.current[no])
    urls.current = { ...urls.current, [no]: URL.createObjectURL(blob) }
    setClips(urls.current)
  }
  async function play(text: string) {
    const mine = ++token.current
    recorder.current.discard()
    setRecording(false)
    setPlays(p => p + 1)
    setPlaying(true)
    if (voice) await speak(text)
    if (token.current !== mine) return
    setPlaying(false)
    if (recorder.current.stream) { recorder.current.start(); setRecording(true) }
  }

  useEffect(() => () => { token.current++; stopSpeaking(); recorder.current.close(); Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)) }, [])
  useEffect(() => {
    if (stage !== 'question' && stage !== 'adjust') return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'question' || !item) return
    setPlays(0)
    setShowText(!voice)
    void play(item.text)
    return () => { token.current++; stopSpeaking() }
  }, [stage, index])

  function toggle(id: string) {
    setPicks(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])
  }
  async function checkMic() {
    unlockAudio()
    setBusy(true)
    setMic(await recorder.current.open())
    setBusy(false)
  }
  async function begin() {
    unlockAudio()
    if (mic === null) {
      setBusy(true)
      setMic(await recorder.current.open())
      setBusy(false)
    }
    forget()
    setChecks({})
    setSaved('')
    runId.current = 'opic-' + Date.now()
    rand.current = seeded(Date.now())
    setItems(firstSession(picks, level, rand.current))
    setSecond(0)
    setIndex(0)
    setStartedAt(Date.now())
    setNow(Date.now())
    setStage('question')
  }
  async function next() {
    token.current++
    stopSpeaking()
    setPlaying(false)
    await save(item.no)
    if (item.no === 7) setStage('adjust')
    else if (index + 1 >= items.length) setStage('review')
    else setIndex(i => i + 1)
  }
  function adjust(choice: Adjust) {
    const lv = adjustLevel(level, choice)
    setSecond(lv)
    setItems(list => [...list.slice(0, 7), ...secondSession(lv, rand.current)])
    setIndex(7)
    setStage('question')
  }
  function end() {
    token.current++
    stopSpeaking()
    void save(item?.no ?? 0).then(() => setStage('review'))
  }

  const elapsed = startedAt ? now - startedAt : 0

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사</h1>
    <p className="sp-lead">설문과 자가 평가로 문항을 고르고 15문항을 차례로 답합니다. 7번 뒤에 난이도를 다시 고릅니다.</p>
    <table className="sp-table sp-format"><tbody>
      <tr><th>공식 안내</th><td>12~15문항, 본 시험 40분, 오리엔테이션 포함 약 60분</td></tr>
      <tr><th>오리엔테이션</th><td>Background Survey, Self Assessment, 녹음 점검, 샘플 문항</td></tr>
      <tr><th>본 시험</th><td>1차 세션 약 7문항, 난이도 재조정, 2차 세션 약 5~8문항</td></tr>
      <tr><th>답변</th><td>질문은 두 번까지 듣고 문항별 답변 시간 제한이 없습니다</td></tr>
      <tr><th>평가</th><td>전체 답변을 종합해 AL, IH, IM3, IM2, IM1, IL, NH, NM, NL 중 하나로 판정합니다</td></tr>
    </tbody></table>
    <ul className="sp-notes">
      <li>이 모의고사는 15문항으로 고정합니다. 문항 순서는 응시 후기에서 공통으로 말하는 자기소개, 콤보 두 세트, 난이도 재조정, 콤보 한 세트, 롤플레이, 14번과 15번 순서를 따릅니다.</li>
      <li>자가 평가 단계에 따라 문항 유형이 바뀌는 규칙은 공식 공개 자료가 없어 이 앱이 정한 연습용 규칙입니다.</li>
      <li>질문은 모두 이 앱에서 새로 만든 연습용입니다. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않습니다.</li>
    </ul>
    <button type="button" className="sp-btn primary" onClick={() => setStage('survey')}>설문 시작</button>
  </div>

  if (stage === 'survey') {
    const groups = [...new Set(SURVEY.map(t => t.group))]
    return <div className="sp-view">
      <h1 className="sp-title">Background Survey</h1>
      <p className="sp-lead">즐겨 하는 활동을 {MIN_SURVEY}개 이상 고릅니다. 고른 주제에서 1차 세션 문항이 나옵니다. 사는 곳 주제는 항상 후보에 들어갑니다.</p>
      {groups.map(g => <fieldset key={g} className="sp-choice sp-grid"><legend>{g}</legend>
        {SURVEY.filter(t => t.group === g).map(t => <label key={t.id}><input type="checkbox" checked={picks.includes(t.id)} onChange={() => toggle(t.id)} />{t.name}</label>)}
      </fieldset>)}
      <p className="sp-note">실제 설문은 항목이 훨씬 많고 12개 이상 골라야 넘어간다는 응시 후기가 있습니다.</p>
      <div className="sp-actions">
        <span className="sp-muted">선택 {picks.length}개</span>
        <button type="button" className="sp-btn" onClick={() => setStage('intro')}>이전</button>
        <button type="button" className="sp-btn primary" disabled={picks.length < MIN_SURVEY} onClick={() => setStage('self')}>다음</button>
      </div>
    </div>
  }

  if (stage === 'self') return <div className="sp-view">
    <h1 className="sp-title">Self Assessment</h1>
    <p className="sp-lead">지금 말하기 수준에 가장 가까운 단계를 고릅니다. 문구는 이 앱이 쓴 요약이며 실제 화면과 다릅니다.</p>
    <fieldset className="sp-choice"><legend>난이도</legend>
      {LEVELS.map(l => <label key={l.level}><input type="radio" name="opic-level" checked={level === l.level} onChange={() => setLevel(l.level)} /><b>{l.level}단계</b>{l.text}</label>)}
    </fieldset>
    <p className="sp-note">5단계와 6단계를 고르면 콤보 세트에 과거 경험과 비교 문항이 더 나오고, 3단계 이상이면 14번과 15번에 비교와 사회 이슈 문항이 나옵니다.</p>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => setStage('survey')}>이전</button>
      <button type="button" className="sp-btn primary" disabled={!level} onClick={() => setStage('setup')}>다음</button>
    </div>
  </div>

  if (stage === 'setup') return <div className="sp-view">
    <h1 className="sp-title">녹음 점검</h1>
    <p className="sp-lead">마이크를 확인합니다. 허용하지 않아도 녹음 없이 진행할 수 있습니다.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={checkMic} disabled={busy}>{busy ? '확인 중' : '마이크 확인'}</button>
      <span className={mic ? '' : 'sp-muted'}>{mic === null ? '아직 확인하지 않았습니다' : mic ? '녹음할 수 있습니다' : '마이크를 쓸 수 없어 녹음 없이 진행합니다'}</span>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
    </div>
    <ul className="sp-notes">
      <li>질문이 끝나면 녹음이 시작됩니다. 다 말했으면 다음을 누릅니다.</li>
      <li>다시 듣기는 문항마다 한 번 쓸 수 있습니다. 다시 들으면 그 문항 녹음을 새로 시작합니다.</li>
      <li>화면에는 연습용으로 경과 시간을 보여 줍니다. 실제 본 시험 시간은 40분입니다.</li>
    </ul>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => setStage('self')}>이전</button>
      <button type="button" className="sp-btn primary" onClick={() => void begin()} disabled={busy}>시작</button>
    </div>
  </div>

  if (stage === 'question' && item) return <div className="sp-view">
    <div className="sp-run">
      <div className="sp-bar"><span><b>Question {item.no}</b> of 15</span>
        <span className={elapsed > LIMIT ? 'sp-rec' : 'sp-muted'}>경과 {clock(elapsed)} / 40:00</span></div>
      <div className="sp-status">
        <span className={'sp-phase' + (recording ? ' sp-rec' : '')} aria-live="polite">{playing ? '질문 듣는 중' : recording ? '녹음 중' : mic ? '대기' : '녹음 없이 진행'}</span>
        <span className="sp-muted">들은 횟수 {plays} / 2</span>
      </div>
      <div className="sp-body">
        {showText ? <p className="sp-question" lang="en">{item.text}</p>
          : <p className="sp-muted">질문은 음성으로 나옵니다. 다 말했으면 다음을 누릅니다.</p>}
        {elapsed > LIMIT && <p className="sp-note">실제 본 시험 시간 40분을 넘었습니다.</p>}
      </div>
    </div>
    <div className="sp-actions">
      <button type="button" className="sp-btn" disabled={!voice || playing || plays >= 2} onClick={() => void play(item.text)}>다시 듣기</button>
      <button type="button" className="sp-btn" disabled={!playing} onClick={() => stopSpeaking()}>정지</button>
      <button type="button" className="sp-btn" onClick={() => setShowText(v => !v)}>{showText ? '글 숨기기' : '글로 보기'}</button>
      <button type="button" className="sp-btn primary" onClick={() => void next()}>다음</button>
      <button type="button" className="sp-btn sp-end" onClick={end}>종료</button>
    </div>
  </div>

  if (stage === 'adjust') return <div className="sp-view">
    <h1 className="sp-title">난이도 재조정</h1>
    <p className="sp-lead">1차 세션이 끝났습니다. 남은 문항의 난이도를 고릅니다. 처음 고른 단계는 {level}단계입니다.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={() => adjust('easier')}>쉬운 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('same')}>비슷한 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('harder')}>어려운 질문</button>
    </div>
    <p className="sp-note">6단계에서 어려운 질문을 골라도 6단계로 진행합니다. 실제 시험은 고른 난이도에 따라 남은 문항 수가 달라질 수 있습니다.</p>
  </div>

  const reached = Math.min(items.length, Math.max(...Object.keys(clips).map(Number), index + 1, 1))
  const saveResult = () => {
    try {
      saveSpeakingResult({ test: 'opic', id: runId.current || 'opic-' + Date.now(), at: new Date().toISOString(), level, second: second || null, answered: reached, checks: AREAS.filter(a => checks[a.id]).map(a => a.id) })
      setSaved('ok')
    } catch {
      setSaved('error')
    }
  }
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사 돌아보기</h1>
    <p className="sp-lead">난이도 {level}단계{second ? `, 재조정 후 ${second}단계` : ''}. 녹음을 들으며 문항 유형에 맞게 답했는지 확인합니다.</p>
    <ol className="sp-review">{items.slice(0, reached).map(q => <li key={q.no} className="sp-review-item">
      <header><b>Q{q.no}</b><span>{OPIC_TYPES[q.type].label}</span><span className="sp-muted">{q.topic}</span></header>
      <p className="sp-question" lang="en">{q.text}</p>
      <ClipPlayer src={clips[q.no]} />
      <p className="sp-tip">{OPIC_TYPES[q.type].tip}</p>
    </li>)}</ol>
    <section className="sp-summary">
      <h2>평가 영역 자가 점검</h2>
      <p className="sp-note">OPIc은 전체 답변을 종합해 등급을 정하므로 이 화면은 등급을 계산하지 않습니다.</p>
      <div className="sp-choice">{AREAS.map(a => <label key={a.id}><input type="checkbox" checked={!!checks[a.id]} onChange={() => { setChecks(c => ({ ...c, [a.id]: !c[a.id] })); setSaved('') }} /><b>{a.name}</b>{a.text}</label>)}</div>
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '말하기 첫 화면의 최근 기록에서 볼 수 있어요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : '난이도와 답한 문항 수와 점검한 영역을 이 브라우저에 남겨요.'}</span>
      </div>
      <h2>등급 설명</h2>
      <table className="sp-table"><tbody>{GRADES.map(([g, t]) => <tr key={g}><th>{g}</th><td>{t}</td></tr>)}</tbody></table>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { forget(); setPicks([]); setLevel(0); setItems([]); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
