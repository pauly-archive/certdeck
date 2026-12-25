import { useEffect, useRef, useState } from 'react'
import { BUILTIN_BANK, LEVELS, OPIC_TYPES, adjustLevel, firstSession, refsFor, secondSession, seeded } from '../speaking/opic'
import type { Adjust, OpicBank, OpicItem } from '../speaking/opic'
import { ACTIVITIES, COURSE, EMPTY_SURVEY, JOB, MIN_ACTIVITIES, RESIDENCE, STUDENT, activityCount, surveyGaps } from '../speaking/survey'
import type { SurveyAnswers, SurveyChoice } from '../speaking/survey'
import { estimate, sentences, SOURCE_NAMES, words } from '../speaking/estimate'
import type { Answer } from '../speaking/estimate'
import { Recorder, canSpeak, clock, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import { Transcriber, canTranscribe } from '../speaking/transcribe'
import { loadOpicBank } from '../speaking/bank'
import ClipPlayer from './ClipPlayer'
import ExamAvatar from './ExamAvatar'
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
  const [plays, setPlays] = useState(0)
  const [replayUntil, setReplayUntil] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [showText, setShowText] = useState(false)
  const [voice, setVoice] = useState(canSpeak())
  const [listen, setListen] = useState(canTranscribe())
  const [live, setLive] = useState('')
  const [showLive, setShowLive] = useState(false)
  const [mic, setMic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [startedAt, setStartedAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [clips, setClips] = useState<Record<number, string>>({})
  const [answers, setAnswers] = useState<Record<number, Answer>>({})
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState<'' | 'ok' | 'error'>('')
  const runId = useRef('')
  const recorder = useRef(new Recorder())
  const transcriber = useRef(new Transcriber())
  const answerStart = useRef(0)
  const urls = useRef<Record<number, string>>({})
  const token = useRef(0)
  const rand = useRef(seeded(Date.now()))
  const item = items[index]
  const picks = [survey.residence, ...survey.activities].filter(Boolean)

  function forget() {
    Object.values(urls.current).forEach(u => URL.revokeObjectURL(u))
    urls.current = {}
    setClips({})
    setAnswers({})
  }
  function startAnswer() {
    answerStart.current = Date.now()
    setLive('')
    if (listen) transcriber.current.start()
    if (recorder.current.stream) { recorder.current.start(); setRecording(true) }
  }
  async function save(q: OpicItem | undefined) {
    const heard = transcriber.current.stop()
    const text = listen && !transcriber.current.blocked ? heard : null
    const blob = await recorder.current.stop()
    setRecording(false)
    if (!q) return
    if (answerStart.current) {
      const seconds = Math.round((Date.now() - answerStart.current) / 1000)
      setAnswers(a => ({ ...a, [q.no]: { no: q.no, type: q.type, text, seconds } }))
      answerStart.current = 0
    }
    if (!blob) return
    if (urls.current[q.no]) URL.revokeObjectURL(urls.current[q.no])
    urls.current = { ...urls.current, [q.no]: URL.createObjectURL(blob) }
    setClips(urls.current)
  }
  async function play(text: string) {
    const mine = ++token.current
    recorder.current.discard()
    transcriber.current.stop()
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

  useEffect(() => {
    let alive = true
    void loadOpicBank().then(r => { if (alive) { setBank(r.bank); setBankNote(r.note) } })
    transcriber.current.onChange = setLive
    return () => { alive = false; token.current++; stopSpeaking(); transcriber.current.stop(); recorder.current.close(); Object.values(urls.current).forEach(u => URL.revokeObjectURL(u)) }
  }, [])
  useEffect(() => {
    if (stage !== 'question' && stage !== 'adjust') return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [stage])
  useEffect(() => {
    if (stage !== 'question' || !item) return
    setPlays(0)
    setShowText(!voice)
    setReplayUntil(0)
    void play(item.text)
    return () => { token.current++; stopSpeaking() }
  }, [stage, index])

  const set = (patch: Partial<SurveyAnswers>) => setSurvey(s => ({ ...s, ...patch }))
  function toggle(id: string) {
    setSurvey(s => ({ ...s, activities: s.activities.includes(id) ? s.activities.filter(x => x !== id) : [...s.activities, id] }))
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
    setItems(firstSession(bank, picks, level, rand.current))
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
    await save(item)
    if (item.no === 7) setStage('adjust')
    else if (index + 1 >= items.length) setStage('review')
    else setIndex(i => i + 1)
  }
  function adjust(choice: Adjust) {
    const lv = adjustLevel(level, choice)
    setSecond(lv)
    setItems(list => [...list.slice(0, 7), ...secondSession(bank, picks, list.slice(0, 7), lv, rand.current)])
    setIndex(7)
    setStage('question')
  }
  function end() {
    token.current++
    stopSpeaking()
    void save(stage === 'question' ? item : undefined).then(() => setStage('review'))
  }

  const elapsed = startedAt ? now - startedAt : 0
  const source = bank.source === 'private'
    ? `응시 후기의 기출 주제로 만든 비공개 문항을 써요${bank.syncedAt ? ` (${bank.syncedAt.slice(0, 10)} 갱신)` : ''}.`
    : bankNote

  if (stage === 'intro') return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사</h1>
    <p className="sp-lead">실제와 같은 Background Survey와 자가 평가로 시작해 15문항을 답합니다. 7번 뒤에 난이도를 다시 고르고, 끝나면 예상 등급과 근거, 보완할 점을 보여 줍니다.</p>
    <table className="sp-table sp-format"><tbody>
      <tr><th>공식 안내</th><td>12~15문항, 본 시험 40분, 오리엔테이션 포함 약 60분</td></tr>
      <tr><th>오리엔테이션</th><td>Background Survey, Self Assessment, 녹음 점검, 샘플 문항</td></tr>
      <tr><th>본 시험</th><td>1차 세션 약 7문항, 난이도 재조정, 2차 세션 약 5~8문항</td></tr>
      <tr><th>답변</th><td>질문은 두 번까지 듣고 문항별 답변 시간 제한이 없습니다</td></tr>
      <tr><th>평가</th><td>전체 답변을 종합해 AL, IH, IM3, IM2, IM1, IL, NH, NM, NL 중 하나로 판정합니다</td></tr>
    </tbody></table>
    <ul className="sp-notes">
      <li>문항 순서는 응시 후기에서 공통으로 말하는 자기소개, 콤보 세 세트, 롤플레이, 14번과 15번 순서를 따릅니다. 서베이 주제는 많아야 절반이고 돌발 주제가 섞인다는 후기에 맞춰 돌발 주제를 한 세트 이상 넣습니다.</li>
      <li>자가 평가 단계에 따라 문항 유형이 바뀌는 규칙은 공식 공개 자료가 없어 이 앱이 정한 연습용 규칙입니다.</li>
      <li>{source}</li>
      <li>녹음과 인식한 글은 이 탭 메모리에만 있고 서버로 보내지 않습니다.</li>
    </ul>
    <button type="button" className="sp-btn primary" onClick={() => setStage('survey')}>설문 시작</button>
  </div>

  if (stage === 'survey') {
    const gaps = surveyGaps(survey)
    return <div className="sp-view">
      <h1 className="sp-title">Background Survey</h1>
      <p className="sp-lead">실제 설문처럼 네 부분을 고릅니다. 사는 곳과 Part 4에서 고른 활동에서 서베이 문항이 나옵니다.</p>
      <h2 className="sp-part">Part 1 of 4</h2>
      <Choice c={JOB} value={survey.job} onPick={id => set({ job: id })} />
      <h2 className="sp-part">Part 2 of 4</h2>
      <Choice c={STUDENT} value={survey.student} onPick={id => set({ student: id, course: '' })} />
      {(survey.student === 'yes' || survey.student === 'no') && <Choice c={COURSE[survey.student]} value={survey.course} onPick={id => set({ course: id })} />}
      <h2 className="sp-part">Part 3 of 4</h2>
      <Choice c={RESIDENCE} value={survey.residence} onPick={id => set({ residence: id })} />
      <h2 className="sp-part">Part 4 of 4</h2>
      <p className="sp-note">아래 네 묶음에서 모두 {MIN_ACTIVITIES}개 이상 고릅니다.</p>
      {ACTIVITIES.map(g => <fieldset key={g.id} className="sp-choice sp-grid"><legend>{g.title} <span className="sp-muted">{g.min}개 이상, 고름 {activityCount(survey, g)}개</span></legend>
        {g.options.map(t => <label key={t.id}><input type="checkbox" checked={survey.activities.includes(t.id)} onChange={() => toggle(t.id)} />{t.name}</label>)}
      </fieldset>)}
      <ul className="sp-notes">
        <li>설문 항목과 최소 개수는 ACTFL이 공개하지 않아 2026년 응시 안내 글 두 곳과 2022년 응시 기록을 맞춰 본 것입니다. 안내 글마다 다른 항목은 모두 넣었습니다.</li>
        <li>직업과 학생 여부에 따른 추가 질문은 확인된 자료가 없어 넣지 않았습니다. 이 모의고사에서는 Part 1과 Part 2가 문항에 영향을 주지 않습니다.</li>
        <li>일 경험 없음을 골라도 산업이나 회사 관련 돌발 문항이 나왔다는 후기가 있습니다.</li>
      </ul>
      <div className="sp-actions">
        <span className="sp-muted">{gaps[0] ?? `선택 ${survey.activities.length}개`}</span>
        <button type="button" className="sp-btn" onClick={() => setStage('intro')}>이전</button>
        <button type="button" className="sp-btn primary" disabled={gaps.length > 0} onClick={() => setStage('self')}>다음</button>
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
    <p className="sp-lead">마이크를 확인합니다. 허용하지 않아도 진행할 수 있지만 예상 등급은 답변 시간만으로 대략 계산합니다.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={checkMic} disabled={busy}>{busy ? '확인 중' : '마이크 확인'}</button>
      <span className={mic ? '' : 'sp-muted'}>{mic === null ? '아직 확인하지 않았습니다' : mic ? '녹음할 수 있습니다' : '마이크를 쓸 수 없어 녹음 없이 진행합니다'}</span>
      <label className="sp-check"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={e => setVoice(e.target.checked)} />질문을 음성으로 듣기</label>
      <label className="sp-check"><input type="checkbox" checked={listen} disabled={!canTranscribe()} onChange={e => setListen(e.target.checked)} />답변을 글로 인식해 예상 등급 계산에 쓰기</label>
    </div>
    <ul className="sp-notes">
      <li>질문이 끝나면 녹음이 시작됩니다. 다 말했으면 Next를 누릅니다.</li>
      <li>질문은 두 번까지 들을 수 있습니다. 다시 듣기는 질문이 끝나고 5초 안에 Play를 눌러야 합니다. 다시 들으면 그 문항 녹음과 인식을 새로 시작합니다.</li>
      <li>{canTranscribe() ? '음성 인식은 브라우저 기능을 씁니다. Chrome과 Edge는 인식을 위해 소리를 브라우저 회사의 음성 서버로 보냅니다. 원하지 않으면 끄고 진행합니다.' : '이 브라우저는 음성 인식을 지원하지 않습니다. Chrome이나 Edge에서 열면 말한 내용까지 보고 예상 등급을 냅니다.'}</li>
      <li>화면에는 연습용으로 경과 시간을 보여 줍니다. 실제 본 시험 시간은 40분입니다.</li>
    </ul>
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => setStage('self')}>이전</button>
      <button type="button" className="sp-btn primary" onClick={() => void begin()} disabled={busy}>시작</button>
    </div>
  </div>

  if (stage === 'question' && item) {
    const canReplay = voice && !playing && plays < 2 && now < replayUntil
    return <div className="sp-view sp-exam-view">
      <div className="ex ex-opic">
        <div className="ex-head"><span className="ex-brand">OPIc</span>
          <ol className="ex-steps" aria-label={`Question ${item.no} of 15`}>{Array.from({ length: 15 }, (_, i) => i + 1).map(n => <li key={n} className={n === item.no ? 'now' : n < item.no ? 'done' : ''}>{n}</li>)}</ol>
          <span className={elapsed > LIMIT ? 'sp-rec' : ''}>{clock(elapsed)}</span></div>
        <div className="ex-main">
          <figure className="ex-avatar"><ExamAvatar talking={playing} /><figcaption>Interviewer</figcaption></figure>
          <div className="ex-panel">
            <div className="ex-play">
              <button type="button" aria-label="다시 듣기" disabled={!canReplay} onClick={() => void play(item.text)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg></button>
              <p><b>Play</b> {playing ? '질문을 듣는 중입니다' : canReplay ? `다시 듣기는 질문이 끝나고 5초 안에 한 번 쓸 수 있습니다 (${Math.ceil((replayUntil - now) / 1000)}초)` : plays >= 2 ? '질문을 두 번 들었습니다' : '다시 듣기 시간이 지났습니다'}</p>
            </div>
            <div className="ex-recline" aria-live="polite"><span className={'ex-dot' + (recording || (listen && !playing) ? ' on' : '')} />{playing ? '질문 재생 중' : recording ? '녹음 중' : listen ? '답변 인식 중' : mic ? '대기' : '녹음 없이 진행'}
              {listen && !playing && <span className="sp-muted">{words(live).length}단어</span>}</div>
            {showText ? <p className="sp-question" lang="en">{item.text}</p> : <p className="ex-blank">실제 시험처럼 질문은 소리로만 나옵니다. 글로 보기를 누르면 이 자리에 질문이 나옵니다.</p>}
            {listen && showLive && <p className="sp-transcript" lang="en">{live || '아직 인식한 말이 없습니다'}</p>}
            {elapsed > LIMIT && <p className="sp-note">실제 본 시험 시간 40분을 넘었습니다.</p>}
          </div>
        </div>
        <div className="ex-foot">
          <button type="button" className="sp-btn" disabled={!playing} onClick={() => stopSpeaking()}>정지</button>
          <button type="button" className="sp-btn" onClick={() => setShowText(v => !v)}>{showText ? '글 숨기기' : '글로 보기'}</button>
          {listen && <button type="button" className="sp-btn" onClick={() => setShowLive(v => !v)}>{showLive ? '인식 숨기기' : '인식 보기'}</button>}
          <button type="button" className="sp-btn" onClick={end}>종료</button>
          <button type="button" className="sp-btn primary ex-next" onClick={() => void next()}>Next</button>
        </div>
      </div>
    </div>
  }

  if (stage === 'adjust') return <div className="sp-view">
    <h1 className="sp-title">난이도 재조정</h1>
    <p className="sp-lead">1차 세션이 끝났습니다. 남은 문항의 난이도를 고릅니다. 처음 고른 단계는 {level}단계입니다.</p>
    <div className="sp-options">
      <button type="button" className="sp-btn" onClick={() => adjust('easier')}>쉬운 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('same')}>비슷한 질문</button>
      <button type="button" className="sp-btn" onClick={() => adjust('harder')}>어려운 질문</button>
    </div>
    <p className="sp-note">6단계에서 어려운 질문을 골라도 6단계로 진행합니다. 실제 시험은 고른 난이도에 따라 남은 문항 수가 달라질 수 있습니다.</p>
    <div className="sp-actions"><button type="button" className="sp-btn sp-end" onClick={end}>종료</button></div>
  </div>

  const reached = Math.min(items.length, Math.max(...Object.keys(answers).map(Number), ...Object.keys(clips).map(Number), 1))
  const shown = items.slice(0, reached)
  const result = estimate(shown.filter(q => answers[q.no]).map(q => answers[q.no]))
  const saveResult = () => {
    try {
      saveSpeakingResult({ test: 'opic', id: runId.current || 'opic-' + Date.now(), at: new Date().toISOString(), level, second: second || null, answered: reached,
        checks: AREAS.filter(a => checks[a.id]).map(a => a.id), ...(result ? { estimate: { low: result.low, high: result.high, method: result.method } } : {}) })
      setSaved('ok')
    } catch {
      setSaved('error')
    }
  }
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">OPIc 모의고사 돌아보기</h1>
    <p className="sp-lead">난이도 {level}단계{second ? `, 재조정 후 ${second}단계` : ''}. {bank.source === 'private' ? '기출 주제 문항' : '기본 연습 문항'}으로 {reached}문항까지 진행했습니다.</p>
    <section className="sp-summary sp-estimate">
      <h2>예상 등급</h2>
      {result ? <>
        <p><b className="sp-total">{result.low === result.high ? result.low : `${result.low} ~ ${result.high}`}</b> <span className="sp-muted">{result.method === 'transcript' ? '인식한 답변 기준' : '답변 시간 기준'}</span></p>
        <h3>근거</h3>
        <ul className="sp-notes">{result.basis.map(b => <li key={b.text}>{b.text} <span className="sp-src">{SOURCE_NAMES[b.source]}</span></li>)}</ul>
        <h3>보완할 점</h3>
        <ol className="sp-notes">{result.tips.map(t => <li key={t}>{t}</li>)}</ol>
        <p className="sp-note">ACTFL은 채점 방식을 공개하지 않습니다. 근거마다 ACTFL 등급 설명, 응시 후기, 이 앱이 정한 연습용 기준 중 어디서 왔는지 붙였습니다. 실제 등급과 다를 수 있고, 발음과 문법 정확도와 내용의 질은 계산하지 않으니 아래 녹음과 자가 점검으로 확인합니다.</p>
      </> : <p className="sp-muted">답한 문항이 없어 예상 등급을 낼 수 없습니다.</p>}
    </section>
    <ol className="sp-review">{shown.map(q => {
      const a = answers[q.no]
      const all = refsFor(bank, q.topicId)
      return <li key={q.no} className="sp-review-item">
        <header><b>Q{q.no}</b><span>{OPIC_TYPES[q.type].label}</span><span className="sp-muted">{q.topic}</span>
          {a && <span className="sp-muted">{a.seconds}초{a.text !== null ? `, ${words(a.text).length}단어, 약 ${sentences(a.text)}문장` : ''}</span>}</header>
        <p className="sp-question" lang="en">{q.text}</p>
        {a?.text && <p className="sp-transcript" lang="en">{a.text}</p>}
        {a && a.text === '' && <p className="sp-muted">인식한 말이 없습니다.</p>}
        <ClipPlayer src={clips[q.no]} />
        <p className="sp-tip">{OPIC_TYPES[q.type].tip}</p>
        {all.length > 0 && <details className="sp-sample"><summary>이 주제가 나온 응시 후기 {all.length}건</summary>
          <ul className="sp-notes">{all.slice(0, 3).map(r => <li key={r.text}>{r.text}</li>)}</ul></details>}
      </li>
    })}</ol>
    <section className="sp-summary">
      <h2>평가 영역 자가 점검</h2>
      <div className="sp-choice">{AREAS.map(a => <label key={a.id}><input type="checkbox" checked={!!checks[a.id]} onChange={() => { setChecks(c => ({ ...c, [a.id]: !c[a.id] })); setSaved('') }} /><b>{a.name}</b>{a.text}</label>)}</div>
      <div className="sp-actions sp-save">
        <button type="button" className="sp-btn" onClick={saveResult} disabled={saved === 'ok'}>{saved === 'ok' ? '저장함' : '결과 저장'}</button>
        <span className="sp-muted" aria-live="polite">{saved === 'ok' ? '말하기 첫 화면의 최근 기록에서 볼 수 있어요.' : saved === 'error' ? '브라우저 저장 공간에 저장하지 못했어요.' : '난이도, 답한 문항 수, 예상 등급, 점검한 영역을 이 브라우저에 남겨요.'}</span>
      </div>
      <h2>등급 설명</h2>
      <table className="sp-table"><tbody>{GRADES.map(([g, t]) => <tr key={g}><th>{g}</th><td>{t}</td></tr>)}</tbody></table>
    </section>
    <div className="sp-actions">
      <button type="button" className="sp-btn primary" onClick={() => { forget(); setLevel(0); setItems([]); setStage('intro') }}>다시 풀기</button>
      <button type="button" className="sp-btn" onClick={onExit}>목록</button>
    </div>
  </div>
}
