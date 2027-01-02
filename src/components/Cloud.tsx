import { useEffect, useRef, useState } from 'react'
import { connect, disconnect, importGuest, renderGoogleButton, resolveConflict, syncNow, useCloud, withdraw } from '../lib/sync'
import { ATTENTION, CLOUD_LABEL } from '../lib/accountText'
export { CLOUD_LABEL, accountLabel } from '../lib/accountText'

/** 모든 화면 위에는 다시 연결, 기록 충돌, 동기화 오류처럼 손볼 일이 있을 때만 한 줄로 알립니다. */
export function AccountNotice({ onOpen }: { onOpen: () => void }) {
 const cloud = useCloud()
 if (!cloud.enabled || !ATTENTION.has(cloud.status)) return null
 const text = cloud.status === 'reconnect' ? '로그인이 풀려서 계정에 저장하지 못하고 있어요.'
  : cloud.status === 'conflict' ? '이 기기와 서버의 기록이 달라요. 어느 쪽을 쓸지 골라 주세요.'
  : '계정에 동기화하지 못했어요.'
 return <div className="account-notice" role="status"><span>{text}</span><button type="button" onClick={onOpen}>계정 화면 열기</button></div>
}

/** 계정과 동기화: 저장 상태 화면 안에서 로그인, 동기화, 충돌 해결, 기록 복사와 서버 기록 삭제를 합니다. */
export default function AccountSection({ left }: { left: string }) {
 const cloud = useCloud(), button = useRef<HTMLDivElement>(null)
 const [error,setError] = useState(''), [busy,setBusy] = useState(false)
 const login = !cloud.enabled || cloud.status === 'reconnect'
 useEffect(() => {if (login && button.current) void renderGoogleButton(button.current,t=>void connect(t)).catch(e=>setError(e instanceof Error?e.message:'로그인 버튼을 불러오지 못했어요.'))}, [login])
 const run = async (fn:()=>Promise<unknown>) => {if(busy)return;setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'처리하지 못했어요.')}finally{setBusy(false)}}
 return <section className="st-card" aria-labelledby="st-account">
  <h2 id="st-account">계정과 동기화</h2>
  {!cloud.enabled && <p>구글 계정으로 로그인하면 학습 기록과 설정을 계정에 저장해서 다른 기기에서도 이어서 볼 수 있어요.</p>}
  {cloud.enabled && <dl className="st-list">
   <div><dt>상태</dt><dd>{CLOUD_LABEL[cloud.status]}</dd></div>
   <div><dt>계정</dt><dd>{cloud.email || '이름을 알 수 없는 계정'}</dd></div>
   <div><dt>마지막 동기화</dt><dd>{cloud.lastSyncedAt ? new Date(cloud.lastSyncedAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '아직 없음'}</dd></div>
   <div><dt>로그인 유지</dt><dd>{left}</dd></div>
  </dl>}
  {login && <div className="st-login" ref={button}/>}
  {(cloud.error||error) && <p className="st-warn" role="status">{error||cloud.error}</p>}
  {cloud.enabled && cloud.status==='conflict' && <>
   <p>이 기기와 서버의 기록이 서로 달라요. 어느 쪽 기록을 쓸지 골라 주세요.</p>
   <div className="st-actions"><button type="button" className="st-btn primary" disabled={busy} onClick={()=>void run(()=>resolveConflict('local'))}>이 기기 기록 사용</button><button type="button" className="st-btn" disabled={busy} onClick={()=>void run(()=>resolveConflict('server'))}>서버 기록 사용</button></div>
  </>}
  {cloud.enabled && <div className="st-actions">
   {!login && <button type="button" className="st-btn primary" disabled={busy||cloud.status==='syncing'} onClick={()=>void run(()=>syncNow())}>{cloud.status==='syncing'?'동기화 중':'지금 동기화'}</button>}
   <button type="button" className="st-btn" disabled={busy} onClick={disconnect}>로그아웃</button>
  </div>}
  <p className="st-muted">같은 브라우저에서 로그인은 최대 30일간 이어져요. 로그아웃하면 연결된 앱에서 함께 로그아웃해요.</p>
  {cloud.enabled && <details className="st-more">
   <summary>기록 옮기기와 서버 기록 삭제</summary>
   <p>로그인 전 이 브라우저에 쌓인 기록은 복사를 누를 때만 계정으로 옮겨요.</p>
   <div className="st-actions">
    <button type="button" className="st-btn" disabled={busy||cloud.status!=='synced'} onClick={()=>{if(window.confirm('로그인 전 브라우저의 학습 기록을 지금 계정에 복사할까요?'))void run(importGuest)}}>로그인 전 기록 복사</button>
    <button type="button" className="st-btn danger" disabled={busy||login} onClick={()=>{if(window.confirm('CertDeck 서버 기록과 이 계정의 브라우저 기록을 지울까요? 다른 앱 기록은 남겨요.'))void run(()=>withdraw({clearLocal:true}))}}>서버 기록 삭제</button>
   </div>
  </details>}
 </section>
}
