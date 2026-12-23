import { useState, useMemo } from 'react'
import type { Card, Answer } from '../model'
import { categoryClass as catClass, type DeckInfo } from '../decks'
import './views.css'
interface LibraryProps {
  deck: DeckInfo
  cards: Card[]
  answers: Answer[]
  initialCategory: string
}
function getStatus(cardId: number, answers: Answer[]): 'known' | 'missed' | 'unseen' {
  for (let index = answers.length - 1; index >= 0; index--) {
    if (answers[index].cardId === cardId) return answers[index].known ? 'known' : 'missed'
  }
  return 'unseen'
}
function statusLabel(s: 'known' | 'missed' | 'unseen'): string {
  if (s === 'known') return '외웠어요'
  if (s === 'missed') return '아직이에요'
  return '미학습'
}
export default function Library({ deck, cards, answers, initialCategory }: LibraryProps) {
  const CATEGORIES = ['전체', ...deck.categories.map(c => c.name)]
  const [category, setCategory] = useState(CATEGORIES.includes(initialCategory) ? initialCategory : '전체')
  const [onlyMissed, setOnlyMissed] = useState(false)
  const filtered = useMemo(() => {
    return cards.filter(c => {
      if (category !== '전체' && c.category !== category) return false
      if (onlyMissed) {
        const s = getStatus(c.id, answers)
        if (s !== 'missed') return false
      }
      return true
    })
  }, [cards, answers, category, onlyMissed])
  return (
    <div className="library-view">
      <header className="intro"><p className="kicker"><i/> CARD LIBRARY</p><h1>카드 목록</h1><p className="intro-desc">{deck.libraryDesc}</p></header>
      <div className="library-filters">
        {/* 카테고리 탭 */}
        <div className="cat-tabs" role="tablist" aria-label="카테고리 필터">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              role="tab"
              aria-selected={category === cat}
              className={`cat-tab${category === cat ? ' active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        {/* 못 외운 것만 토글 */}
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={onlyMissed}
            onChange={e => setOnlyMissed(e.target.checked)}
          />
          못 외운 카드만 보기
        </label>
      </div>
      {filtered.length === 0 ? (
        <div className="library-empty">
          <p>조건에 맞는 카드가 없어요</p>
        </div>
      ) : (
        <ul className="library-list" aria-label="카드 목록">
          {filtered.map(card => {
            const status = getStatus(card.id, answers)
            return (
              <li
                key={card.id}
                className={`library-item status-${status}`}
              >
                <div className="library-item-header">
                  <span className={`cat-tag ${catClass(card.category)}`}>
                    {card.category}
                  </span>
                  <span className={`status-badge status-${status}`}>
                    {statusLabel(status)}
                  </span>
                </div>
                <p className="library-front">{card.front}</p>
                {deck.code
                  ? <pre className="library-code">{card.back}</pre>
                  : <p className="library-answer">{card.back}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
