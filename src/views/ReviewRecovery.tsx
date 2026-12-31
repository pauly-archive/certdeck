import { useState } from 'react'
import { owner } from '../lib/scope'
import { readSpeakingResults, saveSpeakingResult } from '../speaking/resultStore'
import { RESULT_LIMIT, type SpeakingResult } from '../speaking/results'
import { parseRecoveredReview, removeReview, saveReview } from '../speaking/reviewArchive'

export default function ReviewRecovery({onDone}:{onDone:(rows:SpeakingResult[])=>void}) {
  const [text,setText]=useState('')
  const [note,setNote]=useState('')
  const scope=owner()
  function recover(){
    try {
      if(owner()!==scope)throw new Error('계정이 변경되었습니다.')
      if(readSpeakingResults().length>=RESULT_LIMIT)throw new Error('저장 한도에 도달했어요. 기존 기록은 유지해요.')
      const id='recovered-'+crypto.randomUUID()
      const at=new Date().toISOString()
      const result=parseRecoveredReview(text,id,at)
      saveReview(id,text,scope)
      try { saveSpeakingResult(result,scope) }
      catch(e){ removeReview(id,scope); throw e }
      setText('')
      onDone(readSpeakingResults())
      setNote('결과를 복구했어요. 복구 시각으로 기록하며 인식 내용은 이 기기에만 보관해요.')
    }catch(e){setNote(e instanceof Error?e.message:'복구하지 못했어요. 붙여 넣은 내용은 유지해요.')}
  }
  return <details className="sp-note">
    <summary>복사해 둔 OPIc 돌아보기 복구</summary>
    <p>예상 등급과 난이도, 문항이 들어 있는 화면 내용을 붙여 넣어요. 녹음 파일은 복구할 수 없고, 답변 원문은 이 기기에만 남겨요.</p>
    <label htmlFor="opic-recovery-text">돌아보기 내용</label>
    <textarea id="opic-recovery-text" rows={5} maxLength={100000} value={text} onChange={e=>setText(e.target.value)} style={{width:'100%',boxSizing:'border-box'}}/>
    <button type="button" className="sp-btn" disabled={!text.trim()} onClick={recover}>결과 복구</button>
    {note && <p role="status">{note}</p>}
  </details>
}
