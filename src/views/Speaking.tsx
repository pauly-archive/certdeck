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
  const grade = now ? `지금 기준 ${now}${r.estimate ? ` (저장 때 ${range(r.estimate)})` : ''}` : r.estimate ? `예상 ${range(r.estimate)}` : ''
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
  return <div className="sp-view">
    <h1 className="sp-title">말하기 모의고사</h1>
    <p className="sp-lead">실제 시험 순서와 시간에 맞춘 연습 문제입니다. 끝나면 예상 점수 범위와 근거, 보완할 점을 보여 줍니다.</p>
    <div className="sp-actions" style={{ marginBottom: 16 }}>
      <button type="button" className="sp-btn" onClick={() => start('mic')}>마이크 및 음성 인식 테스트</button>
      <span className="sp-muted">시험 설정: {captureSettings.mode === 'local' ? '녹음 + 기기 내 영어 인식' : captureSettings.mode === 'both' ? '녹음 + 브라우저 영어 인식' : captureSettings.mode === 'record' ? '녹음만' : '영어 인식만'}</span>
    </div>
    <div className="sp-cards">
      <section className="sp-card">
        <h2>TOEIC Speaking</h2>
        <p>11문항, 약 20분. 문항마다 준비 시간과 답변 시간이 정해져 있고 시간이 끝나면 다음 문항으로 넘어갑니다.</p>
        <p className="sp-muted">모의고사 {TOEIC_SETS.length}회분</p>
        <button type="button" className="sp-btn primary" onClick={() => start('toeic')}>시작</button>
      </section>
      <section className="sp-card">
        <h2>OPIc</h2>
        <p>설문과 자가 평가 뒤 15문항. 질문은 두 번까지 듣고 답변 시간 제한 없이 말합니다. 7번 뒤에 난이도를 다시 고릅니다.</p>
        <p className="sp-muted">실제 설문 4부분, 응시 후기 기반 문항은 주인 계정에서만</p>
        <button type="button" className="sp-btn primary" onClick={() => start('opic')}>시작</button>
      </section>
    </div>
    <h2 className="sp-part">연습</h2>
    <div className="sp-cards">
      <section className="sp-card">
        <h3>OPIc 유형별 말하기</h3>
        <p>서베이, 돌발, 롤플레이 중에서 주제와 유형을 골라 답변하고 녹음을 다시 듣습니다.</p>
        <button type="button" className="sp-btn primary" onClick={() => start('drill')}>시작</button>
      </section>
      <section className="sp-card">
        <h3>OPIc 롤플레이 연습</h3>
        <p>11번 질문하기, 12번 문제 해결, 13번 관련 경험만 실제 흐름으로 풀어요. 전체 등급 없이 롤플레이 근거와 보완할 점을 봐요.</p>
        <button type="button" className="sp-btn primary" onClick={() => start('roleplay')}>시작</button>
      </section>
      <section className="sp-card">
        <h3>유형 맞히기</h3>
        <p>OPIc 질문을 듣고 묘사, 습관, 과거 경험, 비교, 질문하기, 문제 해결, 이슈 중 유형을 골라요. 고르면 정답과 답변 구조 요령을 바로 봐요.</p>
        <button type="button" className="sp-btn primary" onClick={() => start('types')}>시작</button>
      </section>
      <section className="sp-card">
        <h3>주제별 메모</h3>
        <p>서베이 주제와 돌발 주제마다 답변 키워드를 적어요. 모의고사 도중에는 보이지 않고 돌아보기의 문항별 검토에서 보여요.</p>
        <button type="button" className="sp-btn primary" onClick={() => start('notes')}>열기</button>
      </section>
      <section className="sp-card">
        <h3>문장 읽기 연습</h3>
        <p>TOEIC 소리 내어 읽기 지문을 한 문장씩 읽고 음성 인식이 알아듣지 못한 단어를 확인해요. 시간 제한은 없어요.</p>
        <button type="button" className="sp-btn primary" onClick={() => start('read')}>시작</button>
      </section>
    </div>
    <SpeakingTrend results={results} />
    <section className="sp-history">
      <h2>최근 기록</h2>
      {scope && guestCount > 0 && <div className="sp-note">
        <p>이 기기에서 로그인 전에 저장한 말하기 결과 {guestCount}건이 있습니다. 복사하면 원래 기록과 현재 계정 기록을 모두 유지합니다. 이 기기에 직접 보관한 답변도 함께 복사합니다.</p>
        <button type="button" className="sp-btn" onClick={()=>{
          try { setResults(importGuestSpeakingResults(scope)); setCopyNote('비로그인 말하기 결과를 현재 계정에 복사했어요.') }
          catch (e) { setCopyNote(e instanceof Error ? e.message : '복사하지 못했어요. 기존 기록은 유지해요.') }
        }}>비로그인 말하기 결과 복사</button>
      </div>}
      {copyNote && <p role="status" className="sp-muted">{copyNote}</p>}
      {archiveText && <ReviewView text={archiveText} onClose={()=>setArchiveId(null)}/>}
      {results.length ? <>
        <table className="sp-table">
          <thead><tr><th>날짜</th><th>시험</th><th>결과</th><th>답변</th><th><span className="sp-hidden">삭제</span></th></tr></thead>
          <tbody>{results.slice(0, 10).map(r => <tr key={r.id}>
            <td>{when(r.at)}{r.id.startsWith('recovered-')?' (복구)':''}</td>
            <td>{testName(r)}</td>
            <td>{summary(r, scope)}</td>
            <td>{readReview(r.id,scope) ? <button type="button" className="sp-btn" onClick={()=>setArchiveId(r.id)}>답변 보기</button> : <span className="sp-muted">없음</span>}</td>
            <td className="sp-del">{confirmId===r.id
              ? <><button type="button" className="sp-btn danger" onClick={() => {if(archiveId===r.id)setArchiveId(null);setConfirmId(null);remove(r.id)}}>삭제 확인</button> <button type="button" className="sp-btn" onClick={()=>setConfirmId(null)}>취소</button></>
              : <button type="button" className="sp-btn" aria-label={when(r.at)+' '+testName(r)+' 기록 삭제'} onClick={()=>setConfirmId(r.id)}>삭제</button>}</td>
          </tr>)}</tbody>
        </table>
        {Object.keys(best).length > 0 && <p className="sp-note">TOEIC 회차별 최고 합계 (11문항을 모두 채점한 기록만): {TOEIC_SETS.filter(s => best[s.id] !== undefined).map(s => `${s.title.replace('모의고사 ', '')} ${best[s.id]}점`).join(', ')}</p>}
      </> : <p className="sp-muted">아직 저장한 결과가 없어요. OPIc 돌아보기에 들어가거나 결과를 저장하면 여기에 남아요.</p>}
    </section>
    <section className="sp-history" aria-labelledby="sp-manage">
      <h2 id="sp-manage">기록 관리</h2>
      <ListSync key={'sync:'+scope} onUpdate={setResults}/>
      <ReviewRecovery key={'recovery:'+scope} onDone={setResults}/>
    </section>
    <ul className="sp-notes">
      <li>마이크를 허용하면 답변을 녹음해 끝난 뒤 다시 들을 수 있습니다. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않으며 화면을 나가면 지워집니다.</li>
      <li>계정 동기화를 켜면 이 계정의 저장 결과와 삭제가 연결된 기기에 반영됩니다. 녹음과 인식문은 보내지 않습니다.</li>
      <li>시험 형식의 출처는 <a href="https://www.ets.org/toeic/test-takers/about/speaking-writing.html" target="_blank" rel="noreferrer">ETS TOEIC Speaking</a>과 <a href="https://www.opic.or.kr/" target="_blank" rel="noreferrer">OPIc 공식 사이트</a>입니다.</li>
    </ul>
  </div>
}
