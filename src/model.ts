export const progressStorageKey = 'certdeck:aice:v1'

/** 카드 묶음. 서버 버전 카드에는 없고, 없으면 AICE 카드로 본다 */
export type DeckId = 'aice' | 'history'
export interface Card { id: number; category: string; front: string; back: string; topic?: string; clue?: string; others?: string[]; answer?: string; refs?: string[]; term?: string; note?: string; sources?: Record<string, string>; deck?: DeckId }
export interface Answer { cardId: number; known: boolean; at: string }
export interface Settings { dark: boolean; shuffle: boolean }
export interface State { cards: Card[]; answers: Answer[]; settings: Settings }
