import Guide from './Guide'
import { useEffect, useRef, useState } from 'react'
import { BUILTIN_BANK, LEVELS, OPIC_TYPES, adjustLevel, firstSession, refsFor, secondSession, seeded, surveySelections, surveyTopics } from '../speaking/opic'
import type { Adjust, Mix, OpicBank, OpicItem } from '../speaking/opic'
import { ACTIVITIES, COURSE, EMPTY_SURVEY, JOB, MIN_ACTIVITIES, RESIDENCE, STUDENT, activityCount, surveyGaps } from '../speaking/survey'
import type { SurveyAnswers, SurveyChoice } from '../speaking/survey'
import { estimate, sentences, SOURCE_NAMES, words } from '../speaking/estimate'
import type { Answer } from '../speaking/estimate'
import { captureSettings, Recorder, canSpeak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber, canUseRecognition } from '../speaking/transcribe'
import { loadOpicBank } from '../speaking/bank'
import ClipPlayer from './ClipPlayer'
import RetryCompare from './RetryCompare'
import OpicQuestion from './OpicQuestion'
import { readNotes, saveSurveyPicks } from '../speaking/practiceStore'
import type { AskDone } from './OpicQuestion'
import { saveSpeakingResult } from '../speaking/resultStore'
import { owner } from '../lib/scope'
import { saveReview } from '../speaking/reviewArchive'
import { opicChange, rangeText, retryKey, side, typeMeasure } from '../speaking/retry'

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

type Stage = 'intro' | 'survey' | 'self' | 'setup' | 'question' | 'adjust' | 'review' | 'retry'

function Choice({ c, value, onPick }: { c: SurveyChoice; value: string; onPick: (id: string) => void }) {
  return <fieldset className="sp-choice"><legend>{c.title}</legend>
    {c.options.map(x => <label key={x.id}><input type="radio" name={'opic-' + c.id} checked={value === x.id} onChange={() => onPick(x.id)} />{x.name}</label>)}
  </fieldset>
}

export default function OpicMock({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('intro')
  const [survey, setSurvey] = useState<SurveyAnswers>(EMPTY_SURVEY)
  const [bank, setBank] = useState<OpicBank>(BUILTIN_BANK)
  const [bankNote, setBankNote] = useState('문항을 불러오는 중이에요.')
  const [level, setLevel] = useState(0)
  const [second, setSecond] = useState(0)
  const [items, setItems] = useState<OpicItem[]>([])
  const [index, setIndex] = useState(0)
  const [voice, setVoice] = useState(canSpeak())
  const [listen, setListen] = useState(() => captureSettings.mode !== 'record' && canUseRecognition(captureSettings.mode))
  const [mic, setMic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [startedAt, setStartedAt] = useState(0)
  const [clips, setClips] = useState<Record<number, string>>({})
  const [answers, setAnswers] = useState<Record<number, Answer>>({})
  /** 문항별 다시 풀기: 다시 푸는 문항, 다시 푼 답. 녹음은 clips 의 retryKey(no) 칸에 둡니다. */
  const [retry, setRetry] = useState<OpicItem | null>(null)
  const [retryRun, setRetryRun] = useState(0)
  const [retryStart, setRetryStart] = useState(0)
  const [retryAnswers, setRetryAnswers] = useState<Record<number, Answer>>({})
  const retryFocus = useRef(0)
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState<'' | 'ok' | 'error'>('')
  const [archiveNote,setArchiveNote]=useState('')
  const runId = useRef('')
  const recordOwner = useRef(owner())
  const autoSaved = useRef('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const urls = useRef<Record<number, string>>({})
  const rand = useRef(seeded(Date.now()))
  useEffect(() => { if (stage === 'review') recorder.current.close() }, [stage])
  const item = items[index]
  const picks = surveySelections(survey)
  const [mix, setMix] = useState<Mix>('shuffle')
  const [focus, setFocus] = useState('')
  const recent = useRef<string[]>([])
  const activeBank = useRef(bank)
  const startedRun = useRef(false)
  const topics = surveyTopics(bank, picks)
  const selected = topics.some(t => t.id === focus) ? focus : ''

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
    setAnswers({})
    setRetryAnswers({})
    setRetry(null)
  }
  /** 문항 화면이 넘긴 답과 녹음을 남깁니다. */
  function keep(q: OpicItem, d: AskDone) {
    if (d.answer) setAnswers(a => ({ ...a, [q.no]: d.answer }))
    if (!d.blob) return
    if (urls.current[q.no]) URL.revokeObjectURL(urls.current[q.no])
    urls.current = { ...urls.current, [q.no]: URL.createObjectURL(d.blob) }
    setClips(urls.current)
  }

  useEffect(() => {
    let alive = true
    void loadOpicBank().then(r => { if (alive && !startedRun.current) { setBank(r.bank); setBankNote(r.note) } })
    return () => { alive = false; stopSpeaking(); transcriber.current.stop(); recorder.current.close(); Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)) }
  }, [])

  const set = (patch: Partial<SurveyAnswers>) => setSurvey(s => ({ ...s, ...patch }))
  function toggle(id: string) {
    setSurvey(s => ({ ...s, activities: s.activities.includes(id) ? s.activities.filter(x => x !== id) : [...s.activities, id] }))
  }
  async function checkMic() {
    unlockAudio()
    setBusy(true)
    setMic(captureSettings.mode === 'recognize' ? false : await recorder.current.open())
    setBusy(false)
  }
  async function begin() {
    startedRun.current = true
    unlockAudio()
    setBusy(true)
    setMic(captureSettings.mode === 'recognize' ? false : await recorder.current.open())
    setBusy(false)
    forget()
    setChecks({})
    setSaved('')
    setArchiveNote('')
    runId.current = 'opic-' + Date.now()
    rand.current = seeded(Date.now())
    activeBank.current = bank
    setItems(firstSession(bank, picks, level, rand.current, { mix, focus: selected, recent: recent.current }))
    setSecond(0)
    setIndex(0)
    setStartedAt(Date.now())
    setStage('question')
  }
  function next(d: AskDone) {
    keep(item, d)
    if (item.no === 7) setStage('adjust')
    else if (index + 1 >= items.length) setStage('review')
    else setIndex(i => i + 1)
  }
  function adjust(choice: Adjust) {
    const lv = adjustLevel(level, choice)
    setSecond(lv)
    const first = items.slice(0, 7)
    const rest = secondSession(activeBank.current, picks, first, lv, rand.current, { mix, focus, recent: recent.current })
    setItems([...first, ...rest])
    setIndex(7)
    setStage('question')
  }
  function end(d?: AskDone) {
    if (d && item) keep(item, d)
    stopSpeaking()
    setStage('review')
  }
  /** 돌아보기에서 고른 문항을 같은 문항 화면으로 다시 풉니다. 처음 답과 녹음은 그대로 둡니다. */
  async function retryItem(q: OpicItem) {
    unlockAudio()
    setBusy(true)
    setMic(captureSettings.mode === 'recognize' ? false : await recorder.current.open())
    setBusy(false)
    setRetry(q)
    setRetryRun(n => n + 1)
    setRetryStart(Date.now())
    setStage('retry')
  }
  function doneRetry(d: AskDone) {
    const q = retry
    stopSpeaking()
    if (q) {
      if (d.answer) setRetryAnswers(a => ({ ...a, [q.no]: d.answer }))
      const k = retryKey(q.no)
      if (d.blob) {
        if (urls.current[k]) URL.revokeObjectURL(urls.current[k])
        urls.current = { ...urls.current, [k]: URL.createObjectURL(d.blob) }
        setClips(urls.current)
      }
      retryFocus.current = q.no
    }
    setStage('review')
  }
  useEffect(() => {
    if (stage !== 'review' || !retryFocus.current) return
    const el = document.getElementById('op-retry-' + retryFocus.current)
    retryFocus.current = 0
    if (el) { el.scrollIntoView({ block: 'start' }); el.focus() }
  }, [stage])

  useEffect(() => {
    if (stage !== 'review' || !runId.current || runId.current === autoSaved.current || !level) return
    const reached = Math.min(items.length, Math.max(...Object.keys(answers).map(Number), ...Object.keys(clips).map(Number), 0))
    if (!reached) return
    const given = items.slice(0, reached).filter(q => answers[q.no]).map(q => ({ ...answers[q.no], prompt: q.text }))
    const result = estimate(given)
    try {
      saveSpeakingResult({ test:'opic', id:runId.current, at:new Date().toISOString(), level, second:second || null, answered:reached,
        checks:AREAS.filter(a => checks[a.id]).map(a => a.id), ...(result ? {estimate:{low:result.low,high:result.high,method:result.method}} : {}) }, recordOwner.current)
      autoSaved.current = runId.current
      setSaved('ok')
    } catch { setSaved('error') }
  }, [stage,items,answers,clips,level,second,checks])

  const source = bank.source === 'private'
    ? `기본 문항과 계정 전용 연습 문항을 함께 써요${bank.syncedAt ? ` (${bank.syncedAt.slice(0, 10)} 갱신)` : ''}.`
    : bankNote

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사</h1>
    <p className="sp-lead">배경 설문과 자가 평가로 시작해 15문항을 답해요. 7번 뒤에 난이도를 다시 고르고, 끝나면 예상 등급과 근거, 보완할 점을 보여 줘요.</p>
    <button type="button" className="sp-btn primary sp-start" onClick={() => setStage('survey')}>설문 시작</button>
    <h2 className="sp-part">시험 구성</h2>
    <table className="sp-table sp-format sp-facts-table"><tbody>
      <tr><th>공식 안내</th><td>12~15문항, 본 시험 40분, 오리엔테이션 포함 약 60분</td></tr>
      <tr><th>오리엔테이션</th><td>Background Survey, Self Assessment, 녹음 점검, 샘플 문항</td></tr>
      <tr><th>본 시험</th><td>1차 세션 약 7문항, 난이도 재조정, 2차 세션 약 5~8문항</td></tr>
      <tr><th>답변</th><td>질문은 두 번까지 듣고 문항별 답변 시간 제한이 없어요</td></tr>
      <tr><th>평가</th><td>전체 답변을 종합해 AL, IH, IM3, IM2, IM1, IL, NH, NM, NL 중 하나로 판정해요</td></tr>
    </tbody></table>
    <Guide title="문항 구성과 저장 안내">
      <ul className="sp-notes">
        <li>자기소개 뒤에 같은 주제의 세 문항이 세 묶음으로 이어져요. 돌발 질문은 설문에서 고르지 않은 생활 주제로 연습해요.</li>
        <li>11~13번은 롤플레이, 14~15번은 새 주제예요. 문제 번호와 돌발 비율은 이 앱의 연습 설정이고 실제 시험에서 고정된 순서를 뜻하지 않아요.</li>
        <li>{source}</li>
        <li>돌아보기에 들어가면 결과 요약을 이 기기에 저장해요. 녹음과 인식한 글은 이 탭 메모리에만 있고 계정 서버로 보내지 않아요.</li>
      </ul>
    </Guide>
  </div>

  if (stage === 'survey') {
    const gaps = surveyGaps(survey)
    return <div className="sp-view">
      <h1 className="sp-title">Background Survey</h1>
      <p className="sp-lead">직업, 학생 여부와 수강 이력, 거주 형태, 관심 활동을 바탕으로 연습 주제를 골라요.</p>
      <h2 className="sp-part">Part 1 of 4</h2>
      <Choice c={JOB} value={survey.job} onPick={id => set({ job: id })} />
      <h2 className="sp-part">Part 2 of 4</h2>
      <Choice c={STUDENT} value={survey.student} onPick={id => set({ student: id, course: '' })} />
      {(survey.student === 'yes' || survey.student === 'no') && <Choice c={COURSE[survey.student]} value={survey.course} onPick={id => set({ course: id })} />}
      <h2 className="sp-part">Part 3 of 4</h2>
      <Choice c={RESIDENCE} value={survey.residence} onPick={id => set({ residence: id })} />
      <h2 className="sp-part">Part 4 of 4</h2>
      <p className="sp-note">아래 네 묶음에서 모두 {MIN_ACTIVITIES}개 이상 골라요.</p>
      {ACTIVITIES.map(g => <fieldset key={g.id} className="sp-choice sp-grid"><legend>{g.title} <span className="sp-muted">{g.min}개 이상, 고름 {activityCount(survey, g)}개</span></legend>
        {g.options.map(t => <label key={t.id}><input type="checkbox" checked={survey.activities.includes(t.id)} onChange={() => toggle(t.id)} />{t.name}</label>)}
      </fieldset>)}
      <Guide title="설문 항목 출처와 저장 안내">
        <ul className="sp-notes">
          <li>설문 항목과 최소 개수는 ACTFL이 공개하지 않아 2026년 응시 안내 글 두 곳과 2022년 응시 기록을 맞춰 본 거예요. 안내 글마다 다른 항목은 모두 넣었어요.</li>
          <li>직업과 수강 이력은 이번 연습에서만 써요. 최근 서베이에는 거주 형태와 선택한 활동만 남겨요.</li>
        </ul>
      </Guide>
      <div className="sp-actions">
        <span className="sp-muted">{gaps[0] ?? `선택 ${survey.activities.length}개`}</span>
        <button type="button" className="sp-btn" onClick={() => setStage('intro')}>이전</button>
        <button type="button" className="sp-btn primary" disabled={gaps.length > 0} onClick={() => { saveSurveyPicks([survey.residence, ...survey.activities]); setStage('self') }}>다음</button>
      </div>
    </div>
  }

  if (stage === 'self') return <div className="sp-view">
    <h1 className="sp-title">Self Assessment</h1>
    <p className="sp-lead">지금 말하기 수준에 가장 가까운 단계를 골라요. 문구는 이 앱이 쓴 요약이라 실제 화면과 달라요.</p>
    <fieldset className="sp-choice"><legend>난이도</legend>
      {LEVELS.map(l => <label key={l.level}><input type="radio" name="opic-level" checked={level === l.level} onChange={() => setLevel(l.level)} /><b>{l.level}단계</b>{l.text}</label>)}
    </fieldset>
    <fieldset className="sp-choice">
      <legend>돌발 질문 배치</legend>
      {([['balanced', '서베이부터 시작해요. 5번이나 8번에 돌발 주제가 나와요.'],
        ['shuffle', '위치를 섞어요. 2번, 5번, 8번 중 한 곳에 돌발 주제가 나와요.'],
        ['intensive', '돌발 질문을 집중 연습해요. 세 묶음 중 두 묶음이 돌발 주제예요.']] as const).map(([id, text]) =>
        <label key={id}><input type="radio" name="opic-mix" checked={mix === id} onChange={() => setMix(id)} />{text}</label>)}
    </fieldset>
    <label className="sp-mic-label">집중할 서베이 주제
      <select value={selected} onChange={e => setFocus(e.target.value)}>
        <option value="">선택한 주제에서 무작위로 내기</option>
        {topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label>
    <p className="sp-muted">주제를 지정하면 첫 서베이 묶음에서 연습해요. 돌발 주제와 위치는 돌아보기에서 확인해요.</p>
    <p className="sp-note">5단계와 6단계를 고르면 콤보 세트에 과거 경험과 비교 문항이 더 나오고, 3단계 이상이면 14번과 15번에 비교와 사회 이슈 문항이 나와요.</p>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => setStage('survey')}>이전</button>
      <button type="button" className="sp-btn primary" disabled={!level} onClick={() => setStage('setup')}>다음</button>
    </div>
  </div>

  if (stage === 'setup') return <div className="sp-view">
    <h1 className="sp-title">녹음 점검</h1>
    <p className="sp-lead">마이크를 확인해요. 인식 없이도 연습할 수 있고, 답변 시간만으로는 등급을 추정하지 않아요.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={checkMic} disabled={busy}>{busy ? '확인 중' : '마이크 확인'}</button>
      <span className={mic ? '' : 'sp-muted'}>{mic === null ? '아직 확인하지 않았어요' : mic ? '마이크 연결됨 (녹음 테스트에서 실제 소리 확인)' : captureSettings.mode === 'recognize' ? '영어 인식만 사용하도록 설정됨' : recorder.current.error || '마이크를 쓸 수 없어 녹음 없이 진행해요'}</span>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
      <label className="sp-check"><input type="checkbox" checked={listen} disabled={!canUseRecognition(captureSettings.mode)} onChange={e => setListen(e.target.checked)} />답변을 글로 인식해 예상 등급 계산에 쓰기</label>
    </div>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => setStage('self')}>이전</button>
      <button type="button" className="sp-btn primary" onClick={() => void begin()} disabled={busy}>시작</button>
    </div>
    <Guide title="진행 방법 안내">
      <ul className="sp-notes">
        <li>질문이 끝나면 녹음이 시작돼요. 다 말했으면 Next를 눌러요.</li>
        <li>질문은 두 번까지 들을 수 있어요. 다시 듣기는 질문이 끝나고 5초 안에 Play를 눌러야 하고, 다시 들으면 그 문항 녹음과 인식을 새로 시작해요.</li>
        <li>{captureSettings.mode === 'local' ? '기기 내 인식은 문항 녹음을 마치면 영어를 분석해요. 처음 쓸 때 약 160MB 모델을 내려받고 음성은 서버로 보내지 않아요.' : canUseRecognition(captureSettings.mode) ? '음성 인식은 브라우저 기능을 써요. Chrome과 Edge는 인식을 위해 소리를 브라우저 회사의 음성 서버로 보내요. 원하지 않으면 끄고 진행해요.' : '이 브라우저는 음성 인식을 지원하지 않아요. Chrome이나 Edge에서 열면 말한 내용까지 보고 예상 등급을 내요.'}</li>
        <li>화면에는 연습용으로 경과 시간을 보여 줘요. 실제 본 시험 시간은 40분이에요.</li>
        <li>주제별 메모는 시험 도중에는 보이지 않고 끝난 뒤 돌아보기의 문항별 검토에서만 보여요.</li>
      </ul>
    </Guide>

  </div>

  if (stage === 'retry' && retry) return <OpicQuestion key={'retry-' + retryRun} item={retry} steps={[retry.no]} voice={voice} listen={listen} mic={mic}
    recorder={recorder.current} transcriber={transcriber.current} startedAt={retryStart} onNext={doneRetry} onEnd={doneRetry} />

  if (stage === 'question' && item) return <OpicQuestion key={item.no} item={item} steps={Array.from({ length: 15 }, (_, i) => i + 1)} voice={voice} listen={listen} mic={mic}
    recorder={recorder.current} transcriber={transcriber.current} startedAt={startedAt} limit={LIMIT} onNext={next} onEnd={end} />

  if (stage === 'adjust') return <div className="sp-view">
    <h1 className="sp-title">난이도 재조정</h1>
    <p className="sp-lead">1차 세션이 끝났어요. 남은 문항의 난이도를 골라요. 처음 고른 단계는 {level}단계예요.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={() => adjust('easier')}>쉬운 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('same')}>비슷한 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('harder')}>어려운 질문</button>
    </div>
    <p className="sp-note">6단계에서 어려운 질문을 골라도 6단계로 진행해요. 실제 시험은 고른 난이도에 따라 남은 문항 수가 달라질 수 있어요.</p>
    <div className="sp-actions"><button type="button" className="sp-btn sp-end" onClick={() => end()}>종료</button></div>
  </div>

  const reached = Math.min(items.length, Math.max(...Object.keys(answers).map(Number), ...Object.keys(clips).map(Number), 1))
  const shown = items.slice(0, reached)
  const given = shown.filter(q => answers[q.no]).map(q => ({ ...answers[q.no], prompt: q.text }))
  const result = estimate(given)
  // 주제별 메모는 시험이 끝난 돌아보기에서만 읽습니다.
  const notes = readNotes()
  const saveResult = () => {
    try {
      saveSpeakingResult({ test: 'opic', id: runId.current || 'opic-' + Date.now(), at: new Date().toISOString(), level, second: second || null, answered: reached,
        checks: AREAS.filter(a => checks[a.id]).map(a => a.id), ...(result ? { estimate: { low: result.low, high: result.high, method: result.method } } : {}) }, recordOwner.current)
      setSaved('ok')
      return true
    } catch {
      setSaved('error')
      return false
    }
  }
  const preserveReview=()=>{
    try {
      if(!runId.current || !reached) return
      const header='OPIc 모의고사 돌아보기\n난이도 '+level+'단계'+(second?', 재조정 후 '+second+'단계':'')+'. '+reached+'문항까지 진행했습니다.\n'+
        (result?'예상 등급\n'+result.low+' ~ '+result.high+' '+(result.method==='time'?'답변 시간 기준':'인식한 답변 기준')+'\n':'')
      const text=header+shown.map(q=>{
        const answer=answers[q.no]
        return 'Q'+q.no+' '+(answer?answer.seconds+'초':'답변 없음')+'\n'+(answer?.text??'인식한 답변 없음')
      }).join('\n\n')
      saveReview(runId.current,text,recordOwner.current)
      if(!saveResult())throw new Error('요약 기록을 저장하지 못했습니다.')
      setArchiveNote('인식 답변을 이 기기에 보관했어요. 계정 서버에는 보내지 않아요.')
    }catch{setArchiveNote('답변을 보관하지 못했어요. 화면을 닫기 전에 저장 공간을 확인해 주세요.')}
  }
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사 돌아보기</h1>
    <p className="sp-lead">난이도 {level}단계{second ? `, 재조정 후 ${second}단계` : ''}. {activeBank.current.source === 'private' ? '기본 및 계정 전용 문항' : '기본 연습 문항'}으로 {reached}문항까지 진행했습니다.</p>
    <section className="sp-summary sp-estimate">
      <h2>예상 등급</h2>
      {result ? <>
        <p><b className="sp-total">{result.low === result.high ? result.low : `${result.low} ~ ${result.high}`}</b> <span className="sp-muted">{result.method === 'transcript' ? '인식한 답변 기준' : '답변 시간 기준'}</span></p>
        <h3>근거</h3>
        <ul className="sp-notes">{result.basis.map(b => <li key={b.text}>{b.text} <span className="sp-src">{SOURCE_NAMES[b.source]}</span></li>)}</ul>
        <h3>보완할 점</h3>
        <ol className="sp-notes">{result.tips.map(t => <li key={t}>{t}</li>)}</ol>
        <p className="sp-note">ACTFL은 채점 방식을 공개하지 않습니다. 근거마다 ACTFL 등급 설명, 응시 후기, 이 앱이 정한 연습용 기준 중 어디서 왔는지 붙였습니다. 실제 등급과 다를 수 있고, 문법과 질문 적합성은 일부 표현과 핵심어로 추정합니다. 발음과 실제 의미는 녹음으로 확인합니다.</p>
      </> : <p className="sp-muted">인식된 답변이 부족해 등급을 추정하지 않습니다. 마이크와 음성 인식 설정을 확인합니다.</p>}
    </section>
    <ol className="sp-review">{shown.map(q => {
      const a = answers[q.no]
      const all = refsFor(activeBank.current, q.topicId)
      const kind = activeBank.current.topics.find(t => t.id === q.topicId)?.kind
      const section = q.no === 1 ? '도입' : q.no >= 11 && q.no <= 13 ? '롤플레이' : kind === 'unexpected' ? (q.no >= 14 ? '마지막 돌발' : '돌발') : '서베이'
      return <li key={q.no} className="sp-review-item">
        <header><b>Q{q.no}</b><span>{section}</span><span>{OPIC_TYPES[q.type].label}</span><span className="sp-muted">{q.topic}</span>
          {a && <span className="sp-muted">{a.seconds}초{a.text !== null ? `, ${words(a.text).length}단어, 완성된 절 약 ${sentences(a.text)}개` : ''}</span>}</header>
        <p className="sp-question" lang="en">{q.text}</p>
        {a?.text && <p className="sp-transcript" lang="en">{a.text}</p>}
        {a && a.text === '' && <p className="sp-muted">인식한 말이 없습니다.</p>}
        <ClipPlayer src={clips[q.no]} />
        <p className="sp-tip">{OPIC_TYPES[q.type].tip}</p>
        {notes[q.topicId] && <div className="sp-memo"><b>내 주제 메모</b>{notes[q.topicId]}</div>}
        {all.length > 0 && <details className="sp-sample"><summary>이 주제가 나온 응시 후기 {all.length}건</summary>
          <ul className="sp-notes">{all.slice(0, 3).map(r => <li key={r.text}>{r.text}</li>)}</ul></details>}
        <div className="rt-box">
          <button type="button" className="sp-btn" disabled={busy} onClick={() => void retryItem(q)}>{retryAnswers[q.no] ? '한 번 더 풀기' : '이 문항 다시 풀기'}</button>
          {!retryAnswers[q.no] && <span className="sp-muted">같은 문항 화면으로 다시 답하고 처음 답과 비교해요.</span>}
        </div>
        {retryAnswers[q.no] && (() => {
          const r = retryAnswers[q.no]
          const change = opicChange(given, { ...r, prompt: q.text })
          const b = side(a?.text, a?.seconds ?? null), n = side(r.text, r.seconds)
          const m = typeMeasure(q.type, a?.text ?? null, r.text)
          const num = (x: number | null, unit: string, pre = '') => (x === null ? '인식 없음' : pre + x + unit)
          return <section className="rt-compare" id={'op-retry-' + q.no} tabIndex={-1} aria-labelledby={'op-rh-' + q.no}>
            <h3 id={'op-rh-' + q.no}>다시 푼 답과 비교</h3>
            {r.text ? <p className="sp-transcript" lang="en">{r.text}</p> : r.text === '' ? <p className="sp-muted">다시 푼 답에서 인식한 말이 없어요.</p> : null}
            <ClipPlayer src={clips[retryKey(q.no)]} />
            <RetryCompare caption={`Q${q.no} 처음 답과 다시 푼 답 비교`} rows={[
              { label: '답변 시간', before: a ? a.seconds + '초' : '풀지 않음', after: r.seconds + '초' },
              { label: '단어 수', before: num(b.words, '단어'), after: num(n.words, '단어') },
              { label: '완성된 절', before: num(b.sentences, '개', '약 '), after: num(n.sentences, '개', '약 ') },
              ...(m ? [m] : []),
              { label: '예상 등급', before: rangeText(change.before), after: rangeText(change.after) },
            ]} />
            {change.added.length || change.removed.length ? <ul className="sp-notes">
              {change.added.map(x => <li key={'+' + x.text}>새로 생긴 근거: {x.text} <span className="sp-src">{SOURCE_NAMES[x.source]}</span></li>)}
              {change.removed.map(x => <li key={'-' + x.text}>없어진 근거: {x.text} <span className="sp-src">{SOURCE_NAMES[x.source]}</span></li>)}
            </ul> : <p className="sp-muted">이 문항만 바꿔도 예상 등급의 근거는 그대로예요.</p>}
            <p className="sp-muted">예상 등급 칸은 이 문항 답만 다시 푼 답으로 바꿔 계산한 값이에요. 다시 푼 답은 위 예상 등급과 결과 저장에 넣지 않아요.</p>
          </section>
        })()}
      </li>
    })}</ol>
    <section className="sp-summary">
      <h2>평가 영역 자가 점검</h2>
      <div className="sp-choice">{AREAS.map(a => <label key={a.id}><input type="checkbox" checked={!!checks[a.id]} onChange={() => { setChecks(c => ({ ...c, [a.id]: !c[a.id] })); setSaved('') }} /><b>{a.name}</b>{a.text}</label>)}</div>
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '이 기기에 저장했어요. 로그인한 계정에서 동기화를 켜면 요약 기록을 서버에도 저장해요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : '난이도, 답한 문항 수, 예상 등급, 점검한 영역을 이 브라우저에 남겨요.'}</span>
      </div>
      <div className="sp-actions">
        <button type="button" className="sp-btn" disabled={!reached} onClick={preserveReview}>인식 답변 보관</button>
        <span className="sp-muted" role="status">{archiveNote || '직접 선택하면 인식 답변을 이 기기에 저장해요. 녹음 파일은 포함하지 않아요.'}</span>
      </div>
      <h2>등급 설명</h2>
      <table className="sp-table"><tbody>{GRADES.map(([g, t]) => <tr key={g}><th>{g}</th><td>{t}</td></tr>)}</tbody></table>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { recent.current = [...new Set(shown.map(q => q.topicId))]; forget(); setLevel(0); setItems([]); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
