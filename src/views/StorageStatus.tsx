import { useEffect, useState } from 'react'
import BackupFiles from '../components/BackupFiles'
import AccountSection from '../components/Cloud'
import { STATUS_KIND_NAMES, formatChars, minutesLeft } from '../lib/common'
import type { StatusEvent } from '../lib/common'
import { logProblem, statusLog, usageView } from '../lib/status'
import { tokenExp, useCloud } from '../lib/sync'
import { leftText, percentText } from '../lib/accountText'
import './status.css'

const when = (ms: number) => new Date(ms).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

/** 계정과 저장 상태: 로그인과 동기화, 브라우저 저장 공간, 최근 문제, 기록 파일을 한곳에서 봅니다. */
export default function StorageStatus() {
  const cloud = useCloud()
  const [usage, setUsage] = useState(usageView)
  const [events, setEvents] = useState<StatusEvent[]>(statusLog.list)
  const [, tick] = useState(0)
  useEffect(() => statusLog.subscribe(() => setEvents(statusLog.list())), [])
  // 남은 로그인 시간과 사용량을 30초마다 다시 셉니다.
  useEffect(() => {
    const t = setInterval(() => { tick(n => n + 1); setUsage(usageView()) }, 30_000)
    return () => clearInterval(t)
  }, [])
  const left = leftText(minutesLeft(tokenExp()), cloud.status === 'reconnect')
  const keys = usage ? usage.rows.reduce((n, r) => n + r.keys, 0) : 0
  return <div className="st-view">
    <h1 className="st-title">계정과 저장 상태</h1>
    <p className="st-lead">로그인과 동기화, 이 브라우저에 남은 기록을 여기서 관리해요.</p>

    <AccountSection left={left} />

    <section className="st-card" aria-labelledby="st-storage">
      <h2 id="st-storage">브라우저 저장 공간</h2>
      {usage ? <>
        <div className="st-meter" aria-hidden="true"><i style={{ width: Math.min(100, usage.percent) + '%' }} /></div>
        <p>저장 공간의 약 {percentText(usage.total, usage.percent)}를 쓰고 있어요. CertDeck 기록은 {usage.mine?.keys ?? 0}개예요.</p>
        <details className="st-more">
          <summary>앱별 사용량 보기</summary>
          <div className="st-scroll"><table className="st-table">
            <caption className="visually-hidden">pauly-archive.github.io 앱별 브라우저 저장 공간 사용량</caption>
            <thead><tr><th scope="col">앱</th><th scope="col">항목</th><th scope="col">글자 수</th></tr></thead>
            <tbody>{usage.rows.map(r => {
              const mine = r === usage.mine
              return <tr key={r.app} className={mine ? 'st-mine' : undefined}>
                <th scope="row">{r.app}{mine && <span className="st-tag">이 앱</span>}</th><td>{r.keys}개</td><td>{formatChars(r.chars)}</td>
              </tr>
            })}</tbody>
            <tfoot><tr><th scope="row">합계</th><td>{keys}개</td><td>{formatChars(usage.total)}</td></tr></tfoot>
          </table></div>
          <p className="st-muted">같은 주소의 앱들이 저장 공간을 함께 써요. 비율은 약 524만 자를 한도로 잡은 어림값이고 실제 한도는 브라우저마다 달라요. 다른 앱 기록은 보여 주기만 하고 지우지 않아요.</p>
        </details>
      </> : <p className="st-warn">브라우저 저장 공간을 읽지 못했어요. 저장소를 막아 둔 설정이면 기록이 남지 않아요.</p>}
      <div className="st-actions"><button type="button" className="st-btn" onClick={() => setUsage(usageView())}>다시 계산</button></div>
    </section>

    <section className="st-card" aria-labelledby="st-problems">
      <h2 id="st-problems">최근 문제</h2>
      {events.length ? <>
        <ol className="st-events">{events.map(e => <li key={e.at + e.kind + e.message}>
          <span className="st-tag">{STATUS_KIND_NAMES[e.kind]}</span><time dateTime={new Date(e.at).toISOString()}>{when(e.at)}</time><span>{e.message}</span>
        </li>)}</ol>
        <div className="st-actions"><button type="button" className="st-btn" onClick={() => statusLog.clear()}>비우기</button></div>
      </> : <p>최근 문제가 없어요.</p>}
      <p className="st-muted">저장 공간 부족, 동기화 오류, 기록 충돌, 로그인 만료, 가져오기 실패를 이 기기에만 최근 20개까지 남겨요.</p>
    </section>

    <section className="st-card" aria-labelledby="st-files">
      <h2 id="st-files">기록 파일</h2>
      <p>지금 보고 있는 기록({cloud.enabled ? '로그인한 계정' : '로그인 전 브라우저'})의 학습 응답과 설정을 파일로 내보내거나 가져와요. 말하기 결과는 넣지 않아요.</p>
      <BackupFiles onProblem={logProblem} />
    </section>
  </div>
}
