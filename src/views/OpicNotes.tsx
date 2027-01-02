import Guide from './Guide'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILTIN_BANK } from '../speaking/opic'
import type { BankTopic, OpicBank } from '../speaking/opic'
import { NOTE_MAX, noteTopics } from '../speaking/practice'
import type { Notes } from '../speaking/practice'
import { readNotes, readSurveyPicks, saveNote } from '../speaking/practiceStore'
import { loadOpicBank } from '../speaking/bank'

/** 서베이 주제와 돌발 주제마다 답변 키워드를 적는 화면. 모의고사 도중에는 보여 주지 않습니다. */
export default function OpicNotes({ onExit }: { onExit: () => void }) {
  const [bank, setBank] = useState<OpicBank>(BUILTIN_BANK)
  const [bankNote, setBankNote] = useState('문항을 불러오는 중이에요.')
  const [notes, setNotes] = useState<Notes>(() => readNotes())
  const [drafts, setDrafts] = useState<Notes>({})
  const [status, setStatus] = useState('')
  const picks = useMemo(() => readSurveyPicks(), [])
  const groups = useMemo(() => noteTopics(bank, picks), [bank, picks])
  const pending = useRef<Notes>({})

  useEffect(() => {
    let alive = true
    void loadOpicBank().then(r => { if (alive) { setBank(r.bank); setBankNote(r.note) } })
    return () => {
      alive = false
      for (const [id, text] of Object.entries(pending.current)) saveNote(id, text)
    }
  }, [])

  function edit(id: string, text: string) {
    const t = text.slice(0, NOTE_MAX)
    pending.current = { ...pending.current, [id]: t }
    setDrafts(d => ({ ...d, [id]: t }))
  }
  function save(t: BankTopic) {
    if (!(t.id in pending.current)) return
    const text = pending.current[t.id]
    const next = saveNote(t.id, text)
    const { [t.id]: _, ...rest } = pending.current
    pending.current = rest
    if (!next) { setStatus(`${t.name} 메모를 브라우저 저장 공간에 저장하지 못했어요.`); return }
    setNotes(next)
    setDrafts(d => { const { [t.id]: _, ...r } = d; return r })
    setStatus(text.trim() ? `${t.name} 메모를 저장했어요.` : `${t.name} 메모를 지웠어요.`)
  }

  const row = (t: BankTopic) => {
    const value = drafts[t.id] ?? notes[t.id] ?? ''
    return <li key={t.id} className="nt-row">
      <label htmlFor={'nt-' + t.id}>{t.name}</label>
      <textarea id={'nt-' + t.id} rows={2} maxLength={NOTE_MAX} value={value} aria-describedby={'nt-c-' + t.id}
        onChange={e => edit(t.id, e.target.value)} onBlur={() => save(t)} />
      <span id={'nt-c-' + t.id} className="sp-muted nt-count">{value.length} / {NOTE_MAX}자</span>
    </li>
  }
  const filled = (list: BankTopic[]) => list.filter(t => notes[t.id]).length
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">주제별 메모</h1>
    <p className="sp-lead">서베이 주제와 돌발 주제마다 답변에 쓸 키워드를 {NOTE_MAX}자까지 적어요. 입력 칸을 벗어나면 저장해요.</p>
    <p className="sp-muted" role="status" aria-live="polite">{status}</p>
    <section className="sp-summary" aria-labelledby="nt-recent">
      <h2 id="nt-recent">최근 서베이에서 고른 주제</h2>
      {groups.recent.length ? <ul className="nt-list">{groups.recent.map(row)}</ul>
        : <p className="sp-muted">아직 고른 서베이가 없어요. OPIc 모의고사에서 서베이를 고르면 그 주제가 여기에 먼저 나와요.</p>}
    </section>
    <section className="sp-summary" aria-labelledby="nt-survey">
      <h2 id="nt-survey">다른 서베이 주제</h2>
      <details className="nt-group"><summary>{groups.survey.length}개 주제 보기 <span className="sp-muted">{filled(groups.survey)}개 적음</span></summary>
        <ul className="nt-list">{groups.survey.map(row)}</ul></details>
    </section>
    <section className="sp-summary" aria-labelledby="nt-unexpected">
      <h2 id="nt-unexpected">돌발 주제</h2>
      <details className="nt-group"><summary>{groups.unexpected.length}개 주제 보기 <span className="sp-muted">{filled(groups.unexpected)}개 적음</span></summary>
        <ul className="nt-list">{groups.unexpected.map(row)}</ul></details>
    </section>
    <Guide title="메모 안내">
      <ul className="sp-notes">
        <li>메모는 모의고사 도중에는 보여 주지 않아요. 실제 시험처럼 기억에 기대어 말하고, 끝난 뒤 돌아보기의 문항별 검토에서 그 주제의 메모와 비교해요.</li>
        <li>{bank.source === 'private' ? '기본 주제와 계정 전용 주제를 함께 보여 줘요.' : bankNote || '기본 연습 문항의 주제를 보여 줘요.'} 메모는 이 브라우저에만 남기고 동기화하지 않아요.</li>
      </ul>
    </Guide>
  </div>
}
