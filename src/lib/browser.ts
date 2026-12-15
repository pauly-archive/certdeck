import deck from '../../cards.json'
import type { State } from '../model'
import { progressStorageKey as key } from '../model'

const cards = (Array.isArray(deck) ? deck : (deck as { cards: State['cards'] }).cards)
  .slice().sort((a, b) => a.id - b.id)

function handle(path: string, init: RequestInit) {
  const saved = localStorage.getItem(key)
  const progress: Omit<State, 'cards'> = saved
    ? JSON.parse(saved)
    : { answers: [], settings: { dark: false, shuffle: true } }

  switch ((init.method ?? 'GET') + ' ' + path) {
    case 'GET state':
      return Response.json({ cards, ...progress })
    case 'POST answers': {
      const { cardId, known } = JSON.parse(String(init.body))
      if (!cards.some(card => card.id === cardId) || typeof known !== 'boolean')
        return new Response(null, { status: 400 })
      const answer = { cardId, known, at: new Date().toISOString() }
      progress.answers.push(answer)
      localStorage.setItem(key, JSON.stringify(progress))
      return Response.json(answer, { status: 201 })
    }
    case 'PUT settings':
      progress.settings = JSON.parse(String(init.body))
      localStorage.setItem(key, JSON.stringify(progress))
      return Response.json(progress.settings)
    case 'DELETE answers':
      progress.answers = []
      localStorage.setItem(key, JSON.stringify(progress))
      return new Response(null, { status: 204 })
    default:
      return new Response(null, { status: 404 })
  }
}

export function browserRequest(path: string, init: RequestInit) {
  if (navigator.locks) return navigator.locks.request(key, () => handle(path, init))
  return handle(path, init)
}
