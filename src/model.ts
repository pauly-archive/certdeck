export const progressStorageKey = 'certdeck:aice:v1'

export interface Card { id: number; category: string; front: string; back: string }
export interface Answer { cardId: number; known: boolean; at: string }
export interface Settings { dark: boolean; shuffle: boolean }
export interface State { cards: Card[]; answers: Answer[]; settings: Settings }
