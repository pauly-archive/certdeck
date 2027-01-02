import Guide from './Guide'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILTIN_BANK, seeded } from '../speaking/opic'
import type { OpicBank } from '../speaking/opic'
import { QUIZ_LABELS, QUIZ_TIPS, QUIZ_TYPES, QUIZ_WHERE, TIP_SOURCES, addQuizAnswer, drawQuiz, itIs, itWas, quizCues, quizPool, quizRate } from '../speaking/practice'
import type { QuizItem, QuizStats, QuizType } from '../speaking/practice'
import { clearQuizStats, readQuizStats, saveQuizStats } from '../speaking/practiceStore'
import { canSpeak, speak, stopSpeaking, unlockAudio } from '../speaking/media'
import { loadOpicBank } from '../speaking/bank'

/** OPIc 질문을 듣고 유형을 맞히는 연습. 고르면 바로 정답과 그 유형의 답변 구조 요령을 보여 줍니다. */
export default function OpicTypeQuiz({ onExit }: { onExit: () => void }) {
  const [bank, setBank] = useState<OpicBank>(BUILTIN_BANK)
  const [bankNote, setBankNote] = useState('문항을 불러오는 중이에요.')
  const pool = useMemo(() => quizPool(bank), [bank])
  const rand = useRef(seeded(Date.now()))
  const [item, setItem] = useState<QuizItem | null>(null)
  const [picked, setPicked] = useState<QuizType | null>(null)
  const [showText, setShowText] = useState(!canSpeak())
  const [playing, setPlaying] = useState(false)
  const [stats, setStats] = useState<QuizStats>(() => readQuizStats())
  const [session, setSession] = useState({ right: 0, total: 0 })
  const [saveError, setSaveError] = useState(false)
  const token = useRef(0)
  const resultRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let alive = true
    void loadOpicBank().then(r => { if (alive) { setBank(r.bank); setBankNote(r.note) } })
    return () => { alive = false; token.current++; stopSpeaking() }
  }, [])
  useEffect(() => { setItem(drawQuiz(pool, rand.current)) }, [pool])

  async function play(text: string) {
    unlockAudio()
    const mine = ++token.current
    setPlaying(true)
    await speak(text)
    if (token.current === mine) setPlaying(false)
  }
  function stop() {
    token.current++
    stopSpeaking()
    setPlaying(false)
  }
  function choose(t: QuizType) {
    if (!item || picked) return
    stop()
    const correct = t === item.answer
    setPicked(t)
    setSession(s => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }))
    const next = addQuizAnswer(readQuizStats(), item.answer, correct)
    setStats(next)
    setSaveError(!saveQuizStats(next))
    setTimeout(() => resultRef.current?.focus(), 0)
  }
  function next() {
    const n = drawQuiz(pool, rand.current, item?.text)
    setItem(n)
    setPicked(null)
    setShowText(!canSpeak())
    if (n && canSpeak()) void play(n.text)
  }
  function clear() {
    if (!window.confirm('유형별 정답 기록을 지울까요?')) return
    clearQuizStats()
    setStats({})
  }

  const source = bank.source === 'private' ? `기본 및 계정 전용 문항 ${pool.length}개에서 골라요.` : `${bankNote || '기본 연습 문항을 써요.'} 모두 ${pool.length}개예요.`
  const correct = item && picked === item.answer
  const cues = item ? quizCues(item.text, item.answer) : []
  return <div className="sp-view">
    <button type="button" className="sp-link" onClick={onExit}>말하기 모의고사 목록</button>
    <h1 className="sp-title">유형 맞히기 연습</h1>
    <p className="sp-lead">OPIc 질문을 듣고 어떤 유형인지 골라요. 고르면 바로 정답과 그 유형의 답변 구조 요령을 보여 줘요.</p>
    {!canSpeak() && <p className="sp-note">이 브라우저는 음성 합성을 지원하지 않아 질문 글을 바로 보여 줘요.</p>}
    {item ? <section className="sp-summary tq-card" aria-labelledby="tq-q">
      <h2 id="tq-q">질문</h2>
      <div className="sp-options">
        <button type="button" className="sp-btn" onClick={() => void play(item.text)} disabled={!canSpeak() || playing}>재생</button>
        <button type="button" className="sp-btn" onClick={stop} disabled={!playing}>정지</button>
        <button type="button" className="sp-btn" aria-expanded={showText} aria-controls="tq-text" onClick={() => setShowText(v => !v)}>{showText ? '질문 글 숨기기' : '질문 글 보기'}</button>
        <span className="sp-muted" aria-live="polite">{playing ? '질문을 읽는 중이에요' : ''}</span>
      </div>
      <div id="tq-text">{showText ? <p className="sp-question" lang="en">{item.text}</p> : <p className="ex-blank">질문 글은 숨겨 두었어요. 재생을 눌러 들어요.</p>}</div>
      <h3 id="tq-choose">어떤 유형일까요?</h3>
      <div className="tq-choices" role="group" aria-labelledby="tq-choose">
        {QUIZ_TYPES.map(t => <button key={t} type="button" className={'sp-btn' + (picked && t === item.answer ? ' tq-right' : picked === t ? ' tq-wrong' : '')}
          aria-pressed={picked === t} disabled={!!picked} onClick={() => choose(t)}>{QUIZ_LABELS[t]}</button>)}
      </div>
      <div aria-live="polite">{picked && <div className="tq-result">
        <h3 ref={resultRef} tabIndex={-1}>{correct ? `맞았어요. ${QUIZ_LABELS[item.answer]} 질문이에요.` : `정답은 ${itIs(QUIZ_LABELS[item.answer])}. 고른 답은 ${itWas(QUIZ_LABELS[picked])}.`}</h3>
        {(QUIZ_WHERE[item.type] || cues.length > 0) && <p className="sp-muted">{QUIZ_WHERE[item.type]}{cues.length > 0 && <>{QUIZ_WHERE[item.type] ? ' ' : ''}질문의 단서: <span lang="en">{cues.join(', ')}</span> <span className="sp-src">{TIP_SOURCES.practice}</span></>}</p>}
        <h4>{QUIZ_LABELS[item.answer]} 답변 구조 요령</h4>
        <ul className="sp-notes">{QUIZ_TIPS[item.answer].map(t => <li key={t.text}>{t.text} <span className="sp-src">{TIP_SOURCES[t.source]}</span></li>)}</ul>
        {!showText && <p className="sp-question" lang="en">{item.text}</p>}
        {saveError && <p className="sp-note">브라우저 저장 공간에 정답 기록을 저장하지 못했어요.</p>}
        <div className="sp-actions"><button type="button" className="sp-btn primary" onClick={next}>다음 문항</button></div>
      </div>}</div>
    </section> : <p className="sp-muted">문항이 없어요.</p>}
    <section className="sp-history" aria-labelledby="tq-stats">
      <h2 id="tq-stats">유형별 정답률</h2>
      {session.total > 0 && <p className="sp-muted">이번에 {session.total}문항 중 {session.right}개 맞혔어요.</p>}
      {Object.keys(stats).length ? <>
        <table className="sp-table">
          <caption className="visually-hidden">유형별로 푼 수와 맞힌 수와 정답률</caption>
          <thead><tr><th scope="col">유형</th><th scope="col">맞힌 수 / 푼 수</th><th scope="col">정답률</th></tr></thead>
          <tbody>{QUIZ_TYPES.map(t => {
            const s = stats[t]
            const rate = quizRate(s)
            return <tr key={t}><th scope="row">{QUIZ_LABELS[t]}</th><td>{s ? `${s.right} / ${s.total}` : '0 / 0'}</td><td>{rate === null ? '아직 없음' : rate + '%'}</td></tr>
          })}</tbody>
        </table>
        <div className="sp-actions"><button type="button" className="sp-btn" onClick={clear}>기록 지우기</button></div>
      </> : <p className="sp-muted">아직 고른 기록이 없어요. 문항을 풀면 유형별 정답률이 여기에 나와요.</p>}
      <p className="sp-muted">기록은 이 브라우저에만 남기고 동기화하지 않아요. 문항 글은 남기지 않아요.</p>
    </section>
    <Guide title="문항 출처">
      <p>{source} 유형이 고르게 나오도록 유형을 먼저 뽑고 그 안에서 문항을 뽑아요.</p>
    </Guide>
  </div>
}
