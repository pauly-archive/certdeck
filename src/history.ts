import type { Card } from './model'

export function historyOptions(card: Card, random = Math.random) {
  if (!card?.answer || card.others?.length !== 4) throw new Error('보기가 부족해요.')
  const choices = [card.answer, ...card.others]
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i+1))
    const temp = choices[i]
    choices[i] = choices[j]
    choices[j] = temp
  }
  return choices
}

export function roundCount(card: Card) {
  return new Set(card.refs?.map(ref => ref.split('-')[0])).size
}
