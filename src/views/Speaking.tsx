import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { isUnlocked, unlock } from '../speaking/lock'
import { captureSettings } from '../speaking/media'
import MicTest from './MicTest'
import ToeicMock from './ToeicMock'
import OpicMock from './OpicMock'
import OpicDrill from './OpicDrill'
import OpicRoleplay from './OpicRoleplay'
import OpicTypeQuiz from './OpicTypeQuiz'
import OpicNotes from './OpicNotes'
import ReadAloud from './ReadAloud'
import SpeakingTrend from './SpeakingTrend'
import Guide from './Guide'
import { TOEIC_SETS } from '../speaking/toeic'
import { bestToeic } from '../speaking/results'
import type { RoleplayResult, SpeakingResult } from '../speaking/results'
import ListSync from '../lib/ListSync'
import ReviewRecovery from './ReviewRecovery'
import ReviewView from './ReviewView'
import { parseReviewText } from '../speaking/reviewParse'
import { estimate } from '../speaking/estimate'
import { readReview } from '../speaking/reviewArchive'
import { owner } from '../lib/scope'
import { deleteSpeakingResult, guestResultCount, importGuestSpeakingResults, readSpeakingResults } from '../speaking/resultStore'
import './speaking.css'

export type SpeakingTest = 'toeic' | 'opic' | 'drill' | 'roleplay' | 'types' | 'mic' | 'notes' | 'read'

const readSafe = (): SpeakingResult[] => {
  try { return readSpeakingResults() } catch { return [] }
}
const when = (at: string) => new Date(at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })
const roleplaySummary = (r: RoleplayResult) => [`${r.topic ?? '기출 롤플레이'}, ${r.answered}/3문항`,
  r.asks !== null ? `11번 질문 ${r.asks}개` : '', r.options !== null ? `12번 대안 ${r.options}개` : '',
  r.past !== null ? `13번 ${r.past ? '과거 시제 유지' : '시제 섞임'}` : '', r.method === 'time' ? '음성 인식 없음' : ''].filter(Boolean).join(', ')
const testName = (r: SpeakingResult) => r.test === 'toeic' ? `TOEIC ${r.title}` : r.test === 'opic' ? 'OPIc' : 'OPIc 롤플레이'
const range = (e: { low: string; high: string }) => e.low === e.high ? e.low : e.low + ' ~ ' + e.high
/** 보관한 돌아보기가 있으면 지금 채점 기준으로 다시 낸 등급을 먼저 보여 줍니다. */
function nowGrade(id: string, scope: string | null) {
  const text = readReview(id, scope)
  const parsed = text ? parseReviewText(text) : null
  const e = parsed ? estimate(parsed.items) : null
  return parsed ? (e ? range(e) : '판단 보류') : null
}
const summary = (r: SpeakingResult, scope: string | null) => {
  if (r.test === 'toeic') return `${r.total} / ${r.max}점, 채점 ${r.rated}/11문항`
  if (r.test === 'opic-roleplay') return roleplaySummary(r)
  const now = nowGrade(r.id, scope)
  const grade = now ? `예상 ${now}` : r.estimate ? `예상 ${range(r.estimate)}` : ''
  return [grade, `${r.level}단계${r.second ? `, 재조정 뒤 ${r.second}단계` : ''}`, `${r.answered}문항`,
    r.checks.length ? `자가 점검 ${r.checks.length}/4` : ''].filter(Boolean).join(', ')
}

function Lock({ onOpen }: { onOpen: () => void }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState<'' | 'busy' | 'wrong' | 'error'>('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code.trim() || state === 'busy') return
    setState('busy')
    const r = await unlock(code)
    if (r === 'ok') onOpen()
    else { setState(r); setCode('') }
  }
  return <div className="sp-view">
    <h1 className="sp-title">말하기 모의고사</h1>
    <form className="sp-lock" onSubmit={e => void submit(e)}>
      <p>아직 개발자 모드에서만 작동합니다.</p>
      <label>코드<input type="password" inputMode="numeric" autoComplete="off" value={code} onChange={e => { setCode(e.target.value); if (state !== 'busy') setState('') }} /></label>
      <p className="sp-muted">힌트: 만든 사람 생일</p>
      <p className="sp-muted">열면 이 탭에서 1시간 동안 쓸 수 있어요. 시간이 지나거나 탭을 닫으면 다시 잠겨요.</p>
      <div className="sp-actions">
        <button type="submit" className="sp-btn primary" disabled={!code.trim() || state === 'busy'}>{state === 'busy' ? '확인 중' : '열기'}</button>
        <span className="sp-muted" aria-live="polite">{state === 'wrong' ? '코드가 맞지 않아요.' : state === 'error' ? '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' : ''}</span>
      </div>
    </form>
  </div>
}

export default function Speaking({ initial }: { initial?: SpeakingTest | null }) {
  const [open, setOpen] = useState(isUnlocked)
  const [test, setTest] = useState<SpeakingTest | null>(initial ?? null)
  const [results, setResults] = useState<SpeakingResult[]>(readSafe)
  const [confirmId, setConfirmId] = useState<string|null>(null)
  const [copyNote, setCopyNote] = useState('')
  const [archiveId, setArchiveId] = useState<string|null>(null)
  const scope = owner()
  const guestCount = guestResultCount()
  const archiveText = archiveId ? readReview(archiveId,scope) : null
  const exit = () => { setTest(null); setResults(readSafe()); if (!isUnlocked()) setOpen(false) }
  const start = (t: SpeakingTest) => { if (isUnlocked()) setTest(t); else setOpen(false) }
  // Locks again after an hour, but never in the middle of a test.
  useEffect(() => {
    if (!open || test) return
    const check = () => { if (!isUnlocked()) setOpen(false) }
    check()
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [open, test])
  if (!open) return <Lock onOpen={() => setOpen(true)} />
  if (test === 'mic') return <MicTest onExit={exit} />
  if (test === 'toeic') return <ToeicMock onExit={exit} />
  if (test === 'opic') return <OpicMock onExit={exit} />
  if (test === 'drill') return <OpicDrill onExit={exit} />
  if (test === 'roleplay') return <OpicRoleplay onExit={exit} />
  if (test === 'types') return <OpicTypeQuiz onExit={exit} />
  if (test === 'notes') return <OpicNotes onExit={exit} />
  if (test === 'read') return <ReadAloud onExit={exit} />
  const best = bestToeic(results)
  const remove = (id: string) => {
    try { setResults(deleteSpeakingResult(id)) } catch { setResults(readSafe()) }
  }
  const mode = captureSettings.mode === 'local' ? '녹음 + 기기 내 영어 인식' : captureSettings.mode === 'both' ? '녹음 + 브라우저 영어 인식' : captureSettings.mode === 'record' ? '녹음만' : '영어 인식만'
  const practice: [SpeakingTest, string, string, string][] = [
    ['drill', 'OPIc 유형별 말하기', '주제와 질문 유형을 골라 답하고 녹음을 다시 들어요.', '시작'],
    ['roleplay', 'OPIc 롤플레이 연습', '11번부터 13번까지 롤플레이 세 문항만 풀어요.', '시작'],
    ['types', '유형 맞히기', '질문을 듣고 묘사, 습관, 비교 같은 유형을 골라요.', '시작'],
    ['notes', '주제별 메모', '주제마다 답변 키워드를 적어 둬요.', '열기'],
    ['read', '문장 읽기 연습', 'TOEIC 읽기 지문을 한 문장씩 읽고 인식 결과와 맞춰 봐요.', '시작'],
  ]
  return <div className="sp-view">
    <h1 className="sp-title">말하기 모의고사</h1>
    <p className="sp-lead">실제 시험 순서와 시간에 맞춘 연습 문제예요. 끝나면 예상 점수 범위와 근거, 보완할 점을 보여 줘요.</p>
    <div className="sp-mic">
      <button type="button" className="sp-btn" onClick={() => start('mic')}>마이크 및 음성 인식 테스트</button>
      <span className="sp-muted">지금 설정: {mode}</span>
    </div>
    <h2 className="sp-part">모의고사</h2>
    <div className="sp-exams">
      <section className="sp-exam">
        <h3>TOEIC Speaking</h3>
        <dl className="sp-facts">
          <div><dt>문항</dt><dd>11문항</dd></div>
          <div><dt>시간</dt><dd>약 20분</dd></div>
          <div><dt>회차</dt><dd>{TOEIC_SETS.length}회분</dd></div>
        </dl>
        <p>문항마다 준비 시간과 답변 시간이 정해져 있고 시간이 끝나면 다음 문항으로 넘어가요.</p>
        <button type="button" className="sp-btn primary sp-wide" onClick={() => start('toeic')}>시작</button>
      </section>
      <section className="sp-exam">
        <h3>OPIc</h3>
        <dl className="sp-facts">
          <div><dt>문항</dt><dd>15문항</dd></div>
          <div><dt>시간</dt><dd>본 시험 40분</dd></div>
          <div><dt>난이도</dt><dd>7번 뒤 다시 고름</dd></div>
        </dl>
        <p>설문과 자가 평가 뒤 시작해요. 질문은 두 번까지 듣고 답변 시간 제한은 없어요.</p>
        <button type="button" className="sp-btn primary sp-wide" onClick={() => start('opic')}>시작</button>
      </section>
    </div>
    <h2 className="sp-part">연습</h2>
    <div className="sp-practice">
      {practice.map(([id, title, desc, label]) => <section key={id} className="sp-row">
        <div><h3>{title}</h3><p>{desc}</p></div>
        <button type="button" className="sp-btn" onClick={() => start(id)}>{label}</button>
      </section>)}
    </div>
    <SpeakingTrend results={results} />
    <section className="sp-history">
      <h2>최근 기록</h2>
      {scope && guestCount > 0 && <div className="sp-note">
        <p>이 기기에서 로그인 전에 저장한 말하기 결과가 {guestCount}건 있어요. 복사해도 원래 기록과 지금 계정 기록은 모두 남고, 이 기기에 보관한 답변도 함께 복사해요.</p>
        <button type="button" className="sp-btn" onClick={()=>{
          try { setResults(importGuestSpeakingResults(scope)); setCopyNote('로그인 전 말하기 결과를 지금 계정에 복사했어요.') }
          catch (e) { setCopyNote(e instanceof Error ? e.message : '복사하지 못했어요. 기존 기록은 유지해요.') }
        }}>로그인 전 결과 복사</button>
      </div>}
      {copyNote && <p role="status" className="sp-muted">{copyNote}</p>}
      {archiveText && <ReviewView text={archiveText} onClose={()=>setArchiveId(null)}/>}
      {results.length ? <>
        <ul className="sp-records">{results.slice(0, 10).map(r => <li key={r.id} className="sp-record">
          <div className="sp-record-head"><b>{testName(r)}</b><span className="sp-muted">{when(r.at)}{r.id.startsWith('recovered-')?' (복구)':''}</span></div>
          <p>{summary(r, scope)}</p>
          <div className="sp-record-actions">
            {readReview(r.id,scope) && <button type="button" className="sp-btn" onClick={()=>setArchiveId(r.id)}>답변 보기</button>}
            <span className="sp-del">{confirmId===r.id
              ? <><button type="button" className="sp-btn danger" onClick={() => {if(archiveId===r.id)setArchiveId(null);setConfirmId(null);remove(r.id)}}>삭제 확인</button> <button type="button" className="sp-btn" onClick={()=>setConfirmId(null)}>취소</button></>
              : <button type="button" className="sp-btn" aria-label={when(r.at)+' '+testName(r)+' 기록 삭제'} onClick={()=>setConfirmId(r.id)}>삭제</button>}</span>
          </div>
        </li>)}</ul>
        {Object.keys(best).length > 0 && <p className="sp-note">TOEIC 회차별 최고 합계 (11문항을 모두 채점한 기록만): {TOEIC_SETS.filter(s => best[s.id] !== undefined).map(s => `${s.title.replace('모의고사 ', '')} ${best[s.id]}점`).join(', ')}</p>}
      </> : <p className="sp-muted">아직 저장한 결과가 없어요. OPIc 돌아보기에 들어가거나 결과를 저장하면 여기에 남아요.</p>}
    </section>
    <section className="sp-history" aria-labelledby="sp-manage">
      <h2 id="sp-manage">기록 관리</h2>
      <ListSync key={'sync:'+scope} onUpdate={setResults}/>
      <ReviewRecovery key={'recovery:'+scope} onDone={setResults}/>
    </section>
    <Guide title="녹음과 동기화 안내, 출처">
      <ul className="sp-notes">
        <li>마이크를 허용하면 답변을 녹음해 끝난 뒤 다시 들을 수 있어요. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않으며 화면을 나가면 지워져요.</li>
        <li>계정 동기화를 켜면 이 계정의 저장 결과와 삭제가 연결된 기기에 반영돼요. 녹음과 인식문은 보내지 않아요.</li>
        <li>시험 형식의 출처는 <a href="https://www.ets.org/toeic/test-takers/about/speaking-writing.html" target="_blank" rel="noreferrer">ETS TOEIC Speaking</a>과 <a href="https://www.opic.or.kr/" target="_blank" rel="noreferrer">OPIc 공식 사이트</a>예요.</li>
      </ul>
    </Guide>
  </div>
}
