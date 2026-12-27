import { useState } from 'react'
import type { Card } from '../model'
import timeline from '../decks/timeline.json'
import { orderedCards } from '../history'

type EventRow = typeof timeline[number]['events'][number]

export function Clue({card}: {card: Card}) {
  const { front, clue } = card
  if (!clue || !front.includes(clue)) return <>{front}</>
  const i = front.indexOf(clue)
  return <>{front.slice(0,i)}<strong className="history-term">{clue}</strong>{front.slice(i+clue.length)}</>
}

export function Explanation({card}: {card: Card}) {
  const { back, answer } = card
  if (!answer) return <>{back}</>
  const tail = back.slice('정답은 '.length + answer.length)
  const terms = [...new Set([card.clue, card.term, ...Object.values(card.sources ?? {})])]
    .filter((term): term is string => !!term && term !== answer && tail.includes(term))
    .sort((a,b) => b.length-a.length)
  const pattern = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const parts = tail.split(new RegExp('([0-9]{3,4}년(?: [0-9]{1,2}월)?' + (pattern ? '|' + pattern : '') + ')','g'))
  return <>정답은 <strong className="history-term">{answer}</strong>{parts.map((part,i) =>
    i%2 ? <strong key={i}>{part}</strong> : part)}</>
}

function Steps({events, id}: {events: EventRow[]; id?: number}) {
  return <ol className="history-steps">
    {events.map(({date, label, ids}) => {
      const current = id !== undefined && ids.includes(id)
      return <li key={date+label}>
        <strong className="history-term">{date.includes('.') ? date : date+'년'}</strong>
        <span>{current ? <strong>이 문제 / {label}</strong> : label}</span>
      </li>
    })}
  </ol>
}

export function Context({id}: {id:number}) {
  const group = timeline.find(g => g.events.some(e => e.ids.includes(id)))
  if (!group) return null
  const i = group.events.findIndex(e => e.ids.includes(id))
  const last = group.events.reduce((n,e,j) => e.ids.includes(id) ? j : n,i)
  return <details className="history-detail">
    <summary>앞뒤 사건 보기</summary>
    <p>{group.title}</p>
    <Steps events={group.events.slice(Math.max(0,i-1),last+2)} id={id}/>
  </details>
}

export function Timeline({cards, start}: {cards:Card[]; start:(cards:Card[], ordered:boolean)=>void}) {
  const [title,setTitle] = useState('')
  const ids = new Set(cards.map(c => c.id))
  const groups = timeline.map(g => ({
    title:g.title, events:g.events.filter(e => e.ids.some(id => ids.has(id)))
  })).filter(g => g.events.length)
  const group = groups.find(g=>g.title===title) ?? groups[0]
  if (!group) return null
  const list = orderedCards(cards,group.events)
  return <details className="history-detail history-timeline">
    <summary>주제별 연표 보기</summary>
    <label>연표 주제
      <select value={group.title} onChange={e=>setTitle(e.target.value)}>
        {groups.map(g=><option key={g.title}>{g.title}</option>)}
      </select>
    </label>
    <p>연표에 연결된 문제만 시간순으로 풀어요. 같은 해에 월일이 없으면 사건 사이의 순서는 구분하지 않아요.</p>
    <Steps events={group.events}/>
    <button className="cat-tab active" onClick={()=>start(list,true)}>시대순으로 {list.length}문항 풀기</button>
  </details>
}
