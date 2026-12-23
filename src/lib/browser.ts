import deck from '../../cards.json'
import history from '../decks/history.json'
import type { State } from '../model'
import { isDeckId, tagDeck, withoutDeck } from '../decks'
import { owner, progressKey, readProgress, saveProgress } from './scope'

// AICE 카드와 한국사 카드를 함께 내려준다. 화면이 고른 묶음의 카드만 골라 쓴다.
const aice = Array.isArray(deck) ? deck : (deck as { cards: State['cards'] }).cards
const cards = [...tagDeck(aice, 'aice'), ...tagDeck(history, 'history')].sort((a, b) => a.id - b.id)

function handle(path: string, init: RequestInit, id: string | null) {
  if (owner() !== id) return new Response(null, { status: 409 })
  const progress: Omit<State, 'cards'> = readProgress(id) ?? { answers: [], settings: { dark: false, shuffle: true } }

  const [route, query = ''] = path.split('?')
  switch ((init.method ?? 'GET') + ' ' + route) {
    case 'GET state':
      return Response.json({ cards, ...progress })
    case 'POST answers': {
      const { cardId, known } = JSON.parse(String(init.body))
      if (!cards.some(card => card.id === cardId) || typeof known !== 'boolean')
        return new Response(null, { status: 400 })
      const answer = { cardId, known, at: new Date().toISOString() }
      progress.answers.push(answer)
      saveProgress(progress, id)
      return Response.json(answer, { status: 201 })
    }
    case 'PUT settings':
      progress.settings = JSON.parse(String(init.body))
      saveProgress(progress, id)
      return Response.json(progress.settings)
    case 'DELETE answers': {
      // deck 을 주면 그 묶음의 응답만 지우고, 없으면 예전처럼 전부 지운다
      const only = new URLSearchParams(query).get('deck')
      if (only === null) progress.answers = []
      else if (isDeckId(only)) progress.answers = withoutDeck(progress.answers, cards, only)
      else return new Response(null, { status: 400 })
      saveProgress(progress, id)
      return new Response(null, { status: 204 })
    }
    default:
      return new Response(null, { status: 404 })
  }
}

export function browserRequest(path: string, init: RequestInit) {
  const id = owner()
  if (navigator.locks) return navigator.locks.request(progressKey(id), () => handle(path, init, id))
  return handle(path, init, id)
}
