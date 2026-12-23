import type { DeckId } from '../model'
import type { DeckInfo } from '../decks'

interface Props { decks: DeckInfo[]; current: DeckId; onChange: (id: DeckId) => void }

/** 홈, 카드 목록, 통계 위에서 공부할 카드 묶음을 고른다 */
export default function DeckSwitch({ decks, current, onChange }: Props) {
  return <div className="deck-switch" role="group" aria-label="카드 묶음 고르기">
    <span className="deck-switch-label">카드 묶음</span>
    {decks.map(d => <button key={d.id} type="button" className={`cat-tab${d.id === current ? ' active' : ''}`}
      aria-pressed={d.id === current} onClick={() => onChange(d.id)}>{d.title}</button>)}
  </div>
}
