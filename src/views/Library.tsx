import { useState, useMemo } from 'react'
import type { Card, Answer } from '../model'
import { categoryClass as catClass, type DeckInfo } from '../decks'
import './views.css'
interface LibraryProps {
  deck: DeckInfo
  cards: Card[]
  answers: Answer[]
  initialCategory: string
  onStudy: (cards: Card[]) => void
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
export default function Library({ deck, cards, answers, initialCategory, onStudy }: LibraryProps) {
  const CATEGORIES = ['전체', ...deck.categories.map(c => c.name)]
  const [category, setCategory] = useState(CATEGORIES.includes(initialCategory) ? initialCategory : '전체')
  const [onlyMissed, setOnlyMissed] = useState(false)
  const history = deck.id === 'history'
  const [query, setQuery] = useState('')
  const keyword = query.replace(/\s/g, '')
  const filtered = useMemo(() => {
    return cards.filter(c => {
      if (category !== '전체' && c.category !== category) return false
      if (keyword && ![c.front, c.back].some(text => text.replace(/\s/g, '').includes(keyword))) return false
      if (onlyMissed) {
        const s = getStatus(c.id, answers)
        if (s !== 'missed') return false
      }
      return true
    })
  }, [cards, answers, category, onlyMissed, keyword])
  return (
    <div className="library-view">
      <header className="intro"><p className="kicker"><i/> CARD LIBRARY</p><h1>카드 목록</h1><p className="intro-desc">{deck.libraryDesc}</p></header>
      <div className={history ? "library-filters history-filters" : "library-filters"}>
        {/* 카테고리 탭 */}
        <div className="cat-tabs" role="group" aria-label="카테고리 필터">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              aria-pressed={category === cat}
              className={`cat-tab${category === cat ? ' active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        {history && <div className="history-search">
          <input type="search" aria-label="한국사 검색" placeholder="인물, 사건, 연도 검색" value={query} onChange={e => setQuery(e.target.value)} />
          <button className="cat-tab" onClick={() => { setCategory('전체'); setQuery('승려') }}>승려 모아 보기</button>
          <button className="cat-tab" onClick={() => { setCategory('전체'); setQuery(''); setOnlyMissed(false) }}>조건 지우기</button>
        </div>}
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={onlyMissed}
            onChange={e => setOnlyMissed(e.target.checked)}
          />
          못 외운 카드만 보기
        </label>
        {history && <button className="cat-tab active" disabled={!filtered.length} onClick={() => onStudy(filtered)}>
          선택한 {filtered.length}장 학습
        </button>}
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
                  : <details className="history-detail">
                      <summary>답과 출처 보기</summary>
                      <p className="library-answer">{card.back}</p>
                      <div className="history-links">
                        {Object.entries(card.sources ?? {}).map(([code, title]) =>
                          <a key={code} href={'https://encykorea.aks.ac.kr/Article/' + code} target="_blank" rel="noreferrer">{title}</a>)}
                      </div>
                    </details>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
