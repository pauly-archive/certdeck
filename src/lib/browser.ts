import deck from '../../cards.json'
import type { State } from '../model'
import { owner, progressKey, readProgress, saveProgress } from './scope'

const cards = (Array.isArray(deck) ? deck : (deck as { cards: State['cards'] }).cards)
  .slice().sort((a, b) => a.id - b.id)

function handle(path: string, init: RequestInit, id: string | null) {
  if (owner() !== id) return new Response(null, { status: 409 })
  const progress: Omit<State, 'cards'> = readProgress(id) ?? { answers: [], settings: { dark: false, shuffle: true } }

  switch ((init.method ?? 'GET') + ' ' + path) {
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
    case 'DELETE answers':
      progress.answers = []
      saveProgress(progress, id)
      return new Response(null, { status: 204 })
    default:
      return new Response(null, { status: 404 })
  }
}

export function browserRequest(path: string, init: RequestInit) {
  const id = owner()
  if (navigator.locks) return navigator.locks.request(progressKey(id), () => handle(path, init, id))
  return handle(path, init, id)
}
