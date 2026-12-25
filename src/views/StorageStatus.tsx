import { useEffect, useState } from 'react'
import BackupFiles from '../components/BackupFiles'
import { CLOUD_LABEL } from '../components/Cloud'
import { STATUS_KIND_NAMES, formatBytes, minutesLeft } from '../lib/common'
import type { StatusEvent } from '../lib/common'
import { logProblem, statusLog, usageView } from '../lib/status'
import { syncNow, tokenExp, useCloud } from '../lib/sync'
import './status.css'

const when = (ms: number) => new Date(ms).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

/** 저장 상태: 브라우저 저장 공간, 동기화, 최근 문제, 기록 파일을 한곳에서 봅니다. */
export default function StorageStatus() {
  const cloud = useCloud()
  const [usage, setUsage] = useState(usageView)
  const [events, setEvents] = useState<StatusEvent[]>(statusLog.list)
  const [, tick] = useState(0)
  const [syncing, setSyncing] = useState(false)
  useEffect(() => statusLog.subscribe(() => setEvents(statusLog.list())), [])
  // 남은 로그인 시간과 사용량을 30초마다 다시 셉니다.
  useEffect(() => {
    const t = setInterval(() => { tick(n => n + 1); setUsage(usageView()) }, 30_000)
    return () => clearInterval(t)
  }, [])
  const exp = tokenExp()
  const left = minutesLeft(exp)
  const loggedIn = cloud.enabled && left !== null
  const loginText = !cloud.enabled ? '로그인하지 않았어요' : left !== null ? `약 ${left}분` : '로그인이 풀렸어요. 위 계정과 동기화 칸에서 다시 연결해 주세요.'
  async function syncNowClick() {
    setSyncing(true)
    try { await syncNow() } finally { setSyncing(false); setUsage(usageView()) }
  }
  const keys = usage ? usage.rows.reduce((n, r) => n + r.keys, 0) : 0
  return <div className="st-view">
    <h1 className="st-title">저장 상태</h1>
    <p className="st-lead">이 브라우저에 남은 기록과 동기화 상태와 최근 문제를 한곳에서 봐요.</p>

    <section className="st-card" aria-labelledby="st-storage">
      <h2 id="st-storage">브라우저 저장 공간</h2>
      <p>같은 주소의 앱들이 브라우저 저장 공간을 함께 써요. 보통 주소마다 약 5 MiB 예요.</p>
      {usage ? <div className="st-scroll"><table className="st-table">
        <caption className="visually-hidden">pauly-archive.github.io 앱별 브라우저 저장 공간 사용량</caption>
        <thead><tr><th scope="col">앱</th><th scope="col">항목</th><th scope="col">크기</th></tr></thead>
        <tbody>{usage.rows.map(r => {
          const mine = r === usage.mine
          return <tr key={r.app} className={mine ? 'st-mine' : undefined}>
            <th scope="row">{r.app}{mine && <span className="st-tag">이 앱</span>}</th><td>{r.keys}개</td><td>{formatBytes(r.bytes)}</td>
          </tr>
        })}</tbody>
        <tfoot><tr><th scope="row">합계</th><td>{keys}개</td><td>{formatBytes(usage.total)}, 약 5 MiB 의 {usage.percent}%</td></tr></tfoot>
      </table></div> : <p className="st-warn">브라우저 저장 공간을 읽지 못했어요. 저장소를 막아 둔 설정이면 기록이 남지 않아요.</p>}
      <p className="st-muted">크기는 글자 하나를 2바이트로 센 대략값이고 실제 한도는 브라우저마다 달라요. 다른 앱의 기록은 보여 주기만 하고 지우지 않아요.</p>
      <div className="st-actions"><button type="button" className="st-btn" onClick={() => setUsage(usageView())}>다시 계산</button></div>
    </section>

    <section className="st-card" aria-labelledby="st-sync">
      <h2 id="st-sync">동기화</h2>
      <dl className="st-list">
        <div><dt>상태</dt><dd>{cloud.enabled ? CLOUD_LABEL[cloud.status] : '연결 안 됨, 이 브라우저에만 저장해요'}</dd></div>
        <div><dt>연결된 계정</dt><dd>{cloud.enabled ? cloud.email || '이름을 알 수 없는 계정' : '없음'}</dd></div>
        <div><dt>마지막 동기화</dt><dd>{cloud.lastSyncedAt ? when(cloud.lastSyncedAt) : '아직 없음'}</dd></div>
        <div><dt>로그인 남은 시간</dt><dd>{loginText}</dd></div>
      </dl>
      {cloud.enabled && cloud.error && <p className="st-warn">{cloud.error}</p>}
      <p className="st-muted">로그인은 이 탭에서 토큰이 만료될 때(발급 뒤 1시간)까지만 유지되고 자동으로 다시 로그인하지 않아요.</p>
      {loggedIn && <div className="st-actions"><button type="button" className="st-btn" disabled={syncing || cloud.status === 'syncing'} onClick={() => void syncNowClick()}>{syncing ? '동기화 중' : '지금 동기화'}</button></div>}
    </section>

    <section className="st-card" aria-labelledby="st-problems">
      <h2 id="st-problems">최근 문제</h2>
      {events.length ? <ol className="st-events">{events.map(e => <li key={e.at + e.kind + e.message}>
        <span className="st-tag">{STATUS_KIND_NAMES[e.kind]}</span><time dateTime={new Date(e.at).toISOString()}>{when(e.at)}</time><span>{e.message}</span>
      </li>)}</ol> : <p className="st-muted">최근 문제가 없어요.</p>}
      <p className="st-muted">저장 공간 부족, 동기화 오류, 기록 충돌, 로그인 만료, 가져오기 실패를 이 기기에만 최근 20개까지 남겨요. 동기화하지 않아요.</p>
      <div className="st-actions"><button type="button" className="st-btn" disabled={!events.length} onClick={() => statusLog.clear()}>비우기</button></div>
    </section>

    <section className="st-card" aria-labelledby="st-files">
      <h2 id="st-files">기록 파일</h2>
      <p>지금 보고 있는 기록({cloud.enabled ? '로그인한 계정' : '로그인 전 브라우저'})의 학습 응답과 설정을 파일로 내보내거나 가져와요. 충돌 사본은 있을 때만 내려받을 수 있어요.</p>
      <BackupFiles onProblem={logProblem} />
    </section>
  </div>
}
