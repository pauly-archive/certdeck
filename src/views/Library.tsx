import { useState, useMemo } from 'react'
import type { Card, Answer } from '../model'
import { categoryClass as catClass, type DeckInfo } from '../decks'
import { Clue, Explanation, Timeline } from './HistoryTerms'
import { HistoryLinks } from './HistoryQuiz'
import { roundCount } from '../history'
import './views.css'
interface LibraryProps {
  deck: DeckInfo
  cards: Card[]
  answers: Answer[]
  initialCategory: string
  onStudy: (cards: Card[], ordered?: boolean) => void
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
  return ''
}
export default function Library({ deck, cards, answers, initialCategory, onStudy }: LibraryProps) {
  const CATEGORIES = ['전체', ...deck.categories.map(c => c.name)]
  const [category, setCategory] = useState(CATEGORIES.includes(initialCategory) ? initialCategory : '전체')
  const [onlyMissed, setOnlyMissed] = useState(false)
  const history = deck.id === 'history'
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [frequent, setFrequent] = useState(false)
  const [openAll, setOpenAll] = useState(false)
  const topics = [...new Set(cards.filter(c => category === '전체' || c.category === category).map(c => c.topic))]
  const keyword = query.replace(/\s/g, '')
  const filtered = useMemo(() => {
    return cards.filter(c => {
      if (category !== '전체' && c.category !== category) return false
      if (topic && c.topic !== topic) return false
      if (frequent && roundCount(c) < 3) return false
      if (keyword && ![c.front, c.back].some(text => text.replace(/\s/g, '').includes(keyword))) return false
      if (onlyMissed) {
        const s = getStatus(c.id, answers)
        if (s !== 'missed') return false
      }
      return true
    })
  }, [cards, answers, category, onlyMissed, keyword, topic, frequent])
  return (
    <div className="library-view">
      <header className="intro"><h1>카드 목록</h1><p className="intro-desc">{deck.libraryDesc}</p></header>
      <div className={history ? "library-filters history-filters" : "library-filters"}>
        {/* 카테고리 탭 */}
        <div className="cat-tabs" role="group" aria-label="카테고리 필터">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              aria-pressed={category === cat}
              className={`cat-tab${category === cat ? ' active' : ''}`}
              onClick={() => { setCategory(cat); setTopic('') }}
            >
              {cat}
            </button>
          ))}
        </div>
        {history && <div className="history-search">
          <input type="search" aria-label="한국사 검색" placeholder="인물, 사건, 연도 검색" value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="학습 유형" value={topic} onChange={e => setTopic(e.target.value)}>
            <option value="">모든 유형</option>
            {topics.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <label className="toggle-label"><input type="checkbox" checked={frequent} onChange={e => setFrequent(e.target.checked)} />반복 주제만</label>
          <button className="cat-tab" onClick={() => { setCategory('전체'); setQuery(''); setOnlyMissed(false); setTopic(''); setFrequent(false) }}>조건 지우기</button>
        </div>}
        {!history && <input className="library-search" type="search" aria-label="카드 검색" placeholder="문제나 코드로 찾기" value={query} onChange={e => setQuery(e.target.value)} />}
        <div className="library-tools">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={onlyMissed}
              onChange={e => setOnlyMissed(e.target.checked)}
            />
            못 외운 카드만 보기
          </label>
          {!history && <>
            <span className="library-count" aria-live="polite">{filtered.length}장</span>
            <button type="button" className="cat-tab" aria-pressed={openAll} onClick={() => setOpenAll(v => !v)}>{openAll ? '답 모두 접기' : '답 모두 펼치기'}</button>
          </>}
        </div>
        {history && <button className="cat-tab active" disabled={!filtered.length} onClick={() => onStudy(filtered)}>
          선택한 {filtered.length}문항 풀기
        </button>}
      </div>
      {history && <Timeline cards={filtered} start={onStudy}/>}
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
                    {card.category}{history && " / " + card.topic}
                  </span>
                  {status !== 'unseen' && <span className={`status-badge status-${status}`}>
                    {statusLabel(status)}
                  </span>}
                </div>
                <p className="library-front">{history ? <Clue card={card}/> : card.front}</p>
                {deck.code
                  ? <details className="library-answer-detail" open={openAll} key={String(openAll)}>
                      <summary>답 코드 보기</summary>
                      <pre className="library-code">{card.back}</pre>
                    </details>
                  : <details className="history-detail">
                      <summary>답과 출처 보기</summary>
                      <p className="library-answer"><Explanation card={card}/></p>
                      <HistoryLinks card={card}/>
                    </details>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
