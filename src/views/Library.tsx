import { useState, useMemo } from 'react'
import type { Card, Answer } from '../model'
import './views.css'
interface LibraryProps {
  cards: Card[]
  answers: Answer[]
  initialCategory: string
}
const CATEGORIES = ['전체', '라이브러리 기초', '데이터 전처리', '데이터 시각화', '머신러닝']
function catClass(cat: string): string {
  if (cat === '라이브러리 기초') return 'cat-lib'
  if (cat === '데이터 전처리') return 'cat-prep'
  if (cat === '데이터 시각화') return 'cat-viz'
  if (cat === '머신러닝') return 'cat-ml'
  return 'cat-lib'
}
function getStatus(cardId: number, answers: Answer[]): 'known' | 'missed' | 'unseen' {
  const relevant = answers.filter(a => a.cardId === cardId)
  if (relevant.length === 0) return 'unseen'
  const latest = relevant.reduce((a, b) => (a.at > b.at ? a : b))
  return latest.known ? 'known' : 'missed'
}
function statusLabel(s: 'known' | 'missed' | 'unseen'): string {
  if (s === 'known') return '외웠어요'
  if (s === 'missed') return '아직이에요'
  return '미학습'
}
export default function Library({ cards, answers, initialCategory }: LibraryProps) {
  const [category, setCategory] = useState(initialCategory || '전체')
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
      <header className="intro"><p className="kicker"><i/> CARD LIBRARY</p><h1>카드 목록</h1><p className="intro-desc">문제와 코드를 함께 보는 빠른 복습 노트</p></header>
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
                <pre className="library-code">{card.back}</pre>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
