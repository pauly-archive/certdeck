import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { applyImport, conflictFile, exportFile, readImport } from '../lib/backup'
import type { BackupText } from '../lib/backup'

/** 이 크기보다 큰 파일은 읽지 않습니다. 브라우저 저장 공간이 보통 5 MiB 라 그보다 큰 기록은 넣을 수 없습니다. */
const MAX_FILE = 5 * 1024 * 1024

export function download(file: BackupText) {
  const url = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const day = (at: string | null) => (at && Number.isFinite(Date.parse(at)) ? new Date(at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '')

/** 내보내기, 가져오기, 충돌 사본 내려받기. 지금 보고 있는 저장 공간만 다룹니다. */
export default function BackupFiles({ onProblem }: { onProblem?: (kind: 'import' | 'storage', message: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const conflict = conflictFile()
  function fail(kind: 'import' | 'storage', text: string) {
    setMessage(text)
    onProblem?.(kind, text)
  }
  function exportNow() {
    try {
      download(exportFile())
      setMessage('기록 파일을 내려받았어요.')
    } catch (e) {
      fail('storage', e instanceof Error ? e.message : '기록을 읽지 못해 내보내지 못했어요.')
    }
  }
  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_FILE) { fail('import', '파일이 너무 커요. 5 MB 보다 작은 기록 파일만 가져올 수 있어요.'); return }
    let text = ''
    try { text = await file.text() } catch { fail('import', '파일을 읽지 못했어요.'); return }
    const read = readImport(text)
    if (read.ok === false) { fail('import', read.error); return }
    const notes = [
      read.legacy ? '예전 충돌 백업 파일이에요.' : '',
      read.exportedAt ? `파일을 만든 때: ${day(read.exportedAt)}` : '',
      read.dropped ? `모양이 맞지 않거나 이 앱에 없는 항목 ${read.dropped}개는 버려요.` : '',
    ].filter(Boolean)
    const ok = window.confirm(['파일의 기록을 가져올까요?', '같은 항목(학습 응답과 설정)은 파일 내용으로 바뀌고, 지금 기록은 충돌 사본으로 남겨요.', ...notes].join('\n'))
    if (!ok) { setMessage('가져오기를 취소했어요.'); return }
    try {
      applyImport(read.data)
      setMessage(`기록을 가져왔어요.${read.dropped ? ` 버린 항목 ${read.dropped}개.` : ''} 지금 기록은 충돌 사본으로 남겼어요.`)
    } catch (err) {
      fail('import', err instanceof Error ? err.message : '기록을 가져오지 못했어요.')
    }
  }
  return <div className="backup-files">
    <div className="account-actions">
      <button type="button" onClick={exportNow}>내보내기</button>
      <button type="button" onClick={() => input.current?.click()}>가져오기</button>
      {conflict && <button type="button" onClick={() => { download(conflict); setMessage('충돌 사본을 내려받았어요.') }}>충돌 사본 내려받기</button>}
    </div>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => void pick(e)} />
    <p className="backup-message" role="status" aria-live="polite">{message}</p>
  </div>
}
