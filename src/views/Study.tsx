import { useState, useCallback, useEffect, useRef } from 'react'
import type { Card } from '../model'
import { studyKeyAction } from '../lib/keys'
import { categoryClass as catClass, deckInfo, deckOf } from '../decks'
import './views.css'
interface StudyProps {
  deck: Card[]
  onAnswer: (id: number, known: boolean) => Promise<void>
  onRetry: (cards: Card[]) => void
  onHome: () => void
  /** 학습 탭이 보일 때만 키보드 단축키를 받는다 */
  active?: boolean
}
type SessionAnswer = { card: Card; known: boolean }
export default function Study({ deck, onAnswer, onRetry, onHome, active = true }: StudyProps) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [session, setSession] = useState<SessionAnswer[]>([])
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const card = deck[index]
  const total = deck.length
  const progress = total > 0 ? ((index) / total) * 100 : 0
  const handleFlip = useCallback(() => {
    if (!done) setFlipped(f => !f)
  }, [done])
  const handleAnswer = useCallback(async (known: boolean) => {
    if (!flipped || saving) return
    setError(null)
    setSaving(true)
    try {
      await onAnswer(card.id, known)
    } catch {
      setError('저장에 실패했어요. 다시 시도해 주세요.')
      setSaving(false)
      return
    }
    setSaving(false)
    const next = [...session, { card, known }]
    setSession(next)
    if (index + 1 >= total) {
      setDone(true)
    } else {
      setIndex(i => i + 1)
      setFlipped(false)
    }
  }, [card, flipped, saving, session, index, total, onAnswer])
  useEffect(() => {
    if (!active || done || total === 0) return
    const onKey = (e: KeyboardEvent) => {
      const action = studyKeyAction({ ...e, key: e.key, target: e.target as HTMLElement | null }, flipped)
      if (!action) return
      e.preventDefault()
      if (action === 'flip') handleFlip()
      else void handleAnswer(action === 'known')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, done, total, flipped, handleFlip, handleAnswer])
  // 탭을 열거나 다음 카드로 넘어가면 카드에 초점을 둬서 메뉴 버튼에 남은 초점이 스페이스를 가로채지 않게 한다
  useEffect(() => {
    if (active && !done) sceneRef.current?.focus({ preventScroll: true })
  }, [active, done, index])
  if (total === 0) {
    return (
      <div className="study-view">
        <div className="study-empty">
          <span style={{ fontSize: 48 }}>📭</span>
          <p style={{ margin: 0, fontSize: 'var(--text-base)', color: 'var(--color-muted)' }}>
            학습할 카드가 없어요
          </p>
          <button className="btn-ghost" onClick={onHome} style={{ marginTop: 8 }}>
            홈으로
          </button>
        </div>
      </div>
    )
  }
  if (done) {
    const knownCount = session.filter(s => s.known).length
    const missedCards = session.filter(s => !s.known).map(s => s.card)
    const pct = Math.round((knownCount / total) * 100)
    return (
      <div className="study-results">
        <div className="results-header">
          <h2>학습 완료! 🎉</h2>
          <div className="results-score">
            <span className="score-num">{pct}%</span>
            <span className="score-sub">{knownCount} / {total}개 외웠어요</span>
          </div>
        </div>
        {missedCards.length > 0 && (
          <div className="results-missed">
            <h3>못 외운 카드 ({missedCards.length}개)</h3>
            <ul className="missed-list">
              {missedCards.map(c => (
                <li key={c.id} className="missed-item">
                  <span className={`cat-tag ${catClass(c.category)}`}>{c.category}</span>
                  <span className="missed-front">{c.front}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="results-actions">
          {missedCards.length > 0 && (
            <button
              className="btn-danger"
              onClick={() => onRetry(missedCards)}
            >
              못 외운 것만 다시 ({missedCards.length}개)
            </button>
          )}
          <button className="btn-primary" onClick={onRetry.bind(null, deck)}>
            전체 다시 학습
          </button>
          <button className="btn-ghost" onClick={onHome}>
            홈으로
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="study-view">
      {/* 헤더 */}
      <header className="intro"><p className="kicker"><i/> STUDY SESSION</p><h1>카드 학습</h1><p className="intro-desc">답을 떠올린 뒤 카드를 뒤집어 확인하세요.</p></header>
      <div className="study-header">
        <span className="study-progress-text">{index + 1} / {total}</span>
        <span className={`cat-tag ${catClass(card.category)}`}>{card.category}</span>
        <span className="study-progress-text">
          {session.length > 0
            ? `${Math.round(session.filter(s => s.known).length / session.length * 100)}% 정답`
            : '—'}
        </span>
      </div>
      {/* 진행 바 */}
      <div className="study-progress-bar">
        <div className="study-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      {/* 카드 */}
      <div
        ref={sceneRef}
        className={card.deck === 'history' ? 'card-scene history-scene' : 'card-scene'}
        onClick={handleFlip}
        tabIndex={0}
        role="button"
        aria-description={flipped ? '카드 앞면 보기' : '카드 뒷면 보기 (클릭)'}
      >
        <div className={`card-inner${flipped ? ' flipped' : ''}`}>
          {/* 앞면 */}
          <div className="card-face card-front" aria-hidden={flipped}>
            <p className="card-text">{card.front}</p>
            <span className="card-hint">탭하면 답 보기 ▼</span>
          </div>
          {/* 뒷면 */}
          <div className="card-face card-back" aria-hidden={!flipped}>
            <p className="card-text" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)', marginBottom: 4 }}>
              {card.front}
            </p>
            {deckInfo(deckOf(card)).code
              ? <pre className="card-code">{card.back}</pre>
              : <p className="card-answer">{card.back}</p>}
          </div>
        </div>
      </div>
      {/* 에러 */}
      {error && <p className="study-error">{error}</p>}
      {/* 액션 버튼 */}
      <div className="study-actions">
        <button
          className="btn-danger"
          disabled={!flipped || saving}
          onClick={() => handleAnswer(false)}
          aria-label="아직이에요"
        >
          {saving ? '저장 중…' : '아직이에요 😓'}
        </button>
        <button
          className="btn-success"
          disabled={!flipped || saving}
          onClick={() => handleAnswer(true)}
          aria-label="외웠어요"
        >
          {saving ? '저장 중…' : '외웠어요 ✓'}
        </button>
      </div>
      <p className="study-keys">키보드로도 할 수 있어요. 스페이스나 엔터로 카드를 뒤집고, 뒤집은 뒤에는 1이나 왼쪽 화살표로 아직이에요를, 2나 오른쪽 화살표로 외웠어요를 고를 수 있어요.</p>
    </div>
  )
}
