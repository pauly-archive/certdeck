import { useEffect, useRef, useState } from 'react'
import type { Card } from '../model'
import { Clue, Explanation, Context } from './HistoryTerms'
import { historyOptions } from '../history'
import exams from '../decks/exams.json'

export function HistoryLinks({card}: {card: Card}) {
  const links: Record<string, string> = exams
  const refs = card.refs ?? (card.note ? [card.note] : [])
  return <>
    {refs.length > 0 && <div className="history-links">
      <span>{card.note ? '관련 해설' : '주제나 보기에 나온 말'} {card.term}</span>
      {refs.map(ref => {
        const [round, no] = ref.split('-')
        return <a key={ref} href={links[round]} target="_blank" rel="noreferrer">{round}회 {Number(no)}번</a>
      })}
    </div>}
    {card.sources && <div className="history-links">
      {Object.entries(card.sources).map(([code, title]) =>
        <a key={code} href={'https://encykorea.aks.ac.kr/Article/' + code} target="_blank" rel="noreferrer">한국민족문화대백과사전 {title}</a>)}
    </div>}
  </>
}

interface Props {
  deck: Card[]
  onAnswer: (id: number, known: boolean) => Promise<void>
  onRetry: (cards: Card[]) => void
  onHome: () => void
}

export default function HistoryQuiz({deck, onAnswer, onRetry, onHome}: Props) {
  const [index, setIndex] = useState(0)
  const [choices, setChoices] = useState(() => historyOptions(deck[0]))
  const [selected, setSelected] = useState<string>()
  const [missed, setMissed] = useState<Card[]>([])
  const [save, setSave] = useState<'idle' | 'saving' | 'failed'>('idle')
  const busy = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const card = deck[index]
  useEffect(() => {
    heading.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  }, [index])
  if (!card) return <section className="history-quiz">
    <h1 ref={heading} tabIndex={-1}>한국사 학습 결과</h1>
    <p>{deck.length}문항 중 {deck.length - missed.length}문항을 맞혔어요.</p>
    {missed.length > 0 && <button className="cat-tab active" onClick={() => onRetry(missed)}>오답 {missed.length}개 다시 풀기</button>}
    <button className="cat-tab" onClick={() => onRetry(deck)}>다시 풀기</button>
    <button className="cat-tab" onClick={onHome}>홈으로</button>
    {missed.map(c => <p key={c.id}><Clue card={c}/> → <Explanation card={c}/></p>)}
  </section>

  async function choose(option: string) {
    if (busy.current || (selected && save !== 'failed')) return
    busy.current = true
    setSelected(option)
    setSave('saving')
    try {
      const correct = option === card.answer
      await onAnswer(card.id, correct)
      if (!correct) setMissed(list => [...list, card])
      setSave('idle')
    } catch {
      setSave('failed')
    } finally {
      busy.current = false
    }
  }
  function next() {
    if (deck[index+1]) setChoices(historyOptions(deck[index+1]))
    setSelected(undefined)
    setIndex(index+1)
  }
  const right = selected === card.answer
  return <section className="history-quiz">
    <p>{card.category} / {card.topic} / {index + 1}문항째, 전체 {deck.length}문항</p>
    <h1 tabIndex={-1} ref={heading}><Clue card={card}/></h1>
    <div className="quiz-options" role="group" aria-label="보기">
      {choices.map((c,i) => <button key={c} disabled={!!selected} onClick={() => choose(c)}
        className={selected && c === card.answer ? 'correct' : ''}>
        {i+1}. {c}
        {selected && (c === card.answer ? ' (정답)' : c === selected ? ' (내 선택)' : '')}
      </button>)}
    </div>
    <div role="status">
      {selected && <>
        <p><strong>{right ? '맞혔어요.' : '틀렸어요.'}</strong> <Explanation card={card}/></p>
        {!right && <p>내 선택 {selected}</p>}
      </>}
    </div>
    {selected && (save === 'failed'
      ? <p role="alert">저장하지 못했어요. <button className="cat-tab" onClick={() => choose(selected)}>다시 저장</button></p>
      : <button className="cat-tab active" disabled={save === 'saving'} onClick={next}>
          {index+1 === deck.length ? '결과 보기' : '다음 문제'}
        </button>)}
    {selected && <Context key={index} id={card.id}/>}
    {selected && <details key={card.id} className="history-detail">
      <summary>문제 출처 확인</summary>
      <HistoryLinks card={card}/>
    </details>}
  </section>
}
