import { useEffect, useRef, useState } from 'react'
import { conflictBackup, connect, disconnect, importGuest, renderGoogleButton, resolveConflict, syncNow, useCloud, withdraw } from '../lib/sync'
const label = {off:'연결 안 됨',reconnect:'다시 연결 필요',syncing:'동기화 중',synced:'동기화됨',error:'동기화 오류',conflict:'기록 충돌',pending:'저장 대기'}
export default function Cloud() {
 const cloud = useCloud(), button = useRef<HTMLDivElement>(null)
 const [open,setOpen] = useState(false)
 const [error,setError] = useState(''), [busy,setBusy] = useState(false)
 const login = !cloud.enabled || cloud.status === 'reconnect'
 useEffect(() => {if (open && login && button.current) void renderGoogleButton(button.current,t=>void connect(t)).catch(e=>setError(e.message))}, [login,open])
 const run = async (fn:()=>Promise<unknown>) => {if(busy)return;setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'처리하지 못했습니다.')}finally{setBusy(false)}}
 function backup(){const raw=conflictBackup();if(!raw){setError('백업 기록이 없습니다.');return}const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='certdeck-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <details className="account-panel" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>계정과 동기화 <span>{cloud.enabled?label[cloud.status]:'브라우저 저장'}</span></summary>
 <p>구글 계정으로 로그인하면 학습 응답과 설정을 계정별로 저장합니다. 기존 브라우저 기록은 복사를 선택할 때만 가져옵니다.</p>
 {cloud.enabled&&<p>{cloud.email}{cloud.lastSyncedAt?' / '+new Date(cloud.lastSyncedAt).toLocaleString('ko-KR'):''}</p>}
 {login&&<div ref={button}/>}
 {(cloud.error||error)&&<p role="status">{error||cloud.error}</p>}
 {cloud.enabled&&<div className="account-actions">
 <button disabled={busy||login||cloud.status==='syncing'} onClick={()=>void run(()=>syncNow())}>지금 동기화</button>
 <button disabled={busy} onClick={disconnect}>로그아웃</button>
 {cloud.status==='conflict'&&<><button disabled={busy} onClick={()=>void run(()=>resolveConflict('local'))}>이 기기 기록 사용</button><button disabled={busy} onClick={()=>void run(()=>resolveConflict('server'))}>서버 기록 사용</button></>}
 <button disabled={busy||cloud.status!=='synced'} onClick={()=>{if(window.confirm('기존 브라우저의 학습 기록을 현재 계정에 복사할까요?'))void run(importGuest)}}>기존 기록 복사</button>
 <button onClick={backup}>충돌 백업</button>
 <button disabled={busy||login} onClick={()=>{if(window.confirm('CertDeck 서버 기록과 현재 계정의 브라우저 기록을 지울까요? 다른 앱 기록은 유지합니다.'))void run(()=>withdraw({clearLocal:true}))}}>서버 기록 삭제</button>
 </div>}
 </details>
}
