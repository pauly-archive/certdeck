import type { Answer, Card, DeckId } from './model.ts'

/**
 * 카드 묶음(자격증) 정의
 * 서버 버전은 AICE 카드만 내려주고 묶음 표시가 없으므로, 표시가 없는 카드는 AICE 로 본다.
 * 한국사 카드는 GitHub Pages 버전에서만 쓴다. 기존 1001~1161은 보존하고 새 번호는 1162부터 써서 AICE 카드 번호와 겹치지 않게 한다.
 */
export interface CategoryInfo {
  name: string
  label: string
  icon: string
  desc: string
  color: string
  chip: string
  /** views.css 의 카테고리 색 클래스 */
  cls: string
}

export interface DeckInfo {
  id: DeckId
  /** 카드 묶음 고르기 버튼에 쓰는 짧은 이름 */
  title: string
  /** 홈 화면 소개 문구 */
  intro: string
  /** 카드 목록 화면 소개 문구 */
  libraryDesc: string
  /** 답이 코드이면 고정폭 글꼴로 보여 준다 */
  code: boolean
  categories: CategoryInfo[]
}

const PALETTE = [
  { color: '#587fb5', chip: '#eaf1fb', cls: 'cat-lib' },
  { color: '#559a7b', chip: '#e6f3eb', cls: 'cat-prep' },
  { color: '#b18b49', chip: '#faf1d9', cls: 'cat-viz' },
  { color: '#9476b4', chip: '#f0eaf8', cls: 'cat-ml' },
]

export const DECKS: DeckInfo[] = [
  {
    id: 'aice',
    title: 'AICE 파이썬',
    intro: 'AICE 파이썬 예제 카드를 외우고 TOEIC Speaking과 OPIc 말하기 모의고사를 연습합니다.',
    libraryDesc: '문제와 코드를 함께 보는 빠른 복습 노트',
    code: true,
    categories: [
      { name: '라이브러리 기초', label: 'LIBRARY', icon: 'code', desc: '라이브러리 import와 기본 문법', ...PALETTE[0] },
      { name: '데이터 전처리', label: 'PREPROCESSING', icon: 'sliders', desc: '결측치 처리부터 데이터 변환까지', ...PALETTE[1] },
      { name: '데이터 시각화', label: 'VISUALIZATION', icon: 'chart', desc: '그래프로 이해하는 데이터', ...PALETTE[2] },
      { name: '머신러닝', label: 'MACHINE LEARNING', icon: 'brain', desc: '모델 학습과 성능 평가', ...PALETTE[3] },
    ],
  },
  {
    id: 'history',
    title: '한국사',
    intro: '한국사능력검정시험 심화에서 헷갈리는 인물과 제도를 비교해요. 보기 다섯 개에서 답을 고르고 틀린 문제만 다시 풀어 봐요.',
    libraryDesc: '시대와 유형을 고르거나 연도로 검색해요. 반복 주제는 심화 70회부터 79회까지 세 회차 이상 주제나 보기에 나온 말이에요.',
    code: false,
    categories: [
      ['고조선과 여러 나라', 'stack', '지배자와 제사장, 제천 행사와 읍락의 경계를 비교해요.'],
      ['삼국부터 후삼국', 'book', '왕의 업적과 비문, 발해와 후삼국의 인물을 대조해요.'],
      ['고려', 'grid', '수행론과 결사, 토지 제도와 권력 기구를 구분해요.'],
      ['조선', 'book', '왕별 정책, 예송의 쟁점과 법전의 변화를 짚어요.'],
      ['개항기와 일제강점기', 'bolt', '조약의 조항과 독립운동 단체의 활동을 연도로 구별해요.'],
      ['현대', 'stack', '개헌과 민주화, 남북 합의의 시점과 내용을 비교해요.'],
    ].map(([name, icon, desc], i) => ({
      name, icon, desc, label: '심화 ' + (i + 1),
      color: 'var(--color-accent)', chip: 'var(--color-surface-2)', cls: 'cat-history-' + (i + 1),
    })),
  },
]

export const isDeckId = (value: unknown): value is DeckId => DECKS.some(d => d.id === value)

/** 묶음 표시가 없는 카드(서버 버전과 예전 기록)는 AICE 카드로 본다 */
export const deckOf = (card: Pick<Card, 'deck'>): DeckId => card.deck ?? 'aice'

export const deckInfo = (id: DeckId): DeckInfo => DECKS.find(d => d.id === id) ?? DECKS[0]

/** 카드가 한 장 이상 있는 묶음만 정해 둔 순서대로 돌려준다 */
export const decksIn = (cards: Card[]): DeckInfo[] => DECKS.filter(d => cards.some(c => deckOf(c) === d.id))

export const cardsOf = (cards: Card[], id: DeckId): Card[] => cards.filter(c => deckOf(c) === id)

export const tagDeck = (cards: Omit<Card, 'deck'>[], id: DeckId): Card[] => cards.map(c => ({ ...c, deck: id }))

/** 주어진 카드에 대한 응답만 저장 순서대로 남긴다 */
export function answersOf(answers: Answer[], cards: Card[]): Answer[] {
  const ids = new Set(cards.map(c => c.id))
  return answers.filter(a => ids.has(a.cardId))
}

/** 고른 묶음의 응답만 지운다. 다른 묶음과 어느 카드에도 속하지 않는 응답은 그대로 둔다 */
export function withoutDeck(answers: Answer[], cards: Card[], id: DeckId): Answer[] {
  const ids = new Set(cardsOf(cards, id).map(c => c.id))
  return answers.filter(a => !ids.has(a.cardId))
}

const CATEGORY_CLASS = new Map(DECKS.flatMap(d => d.categories.map(c => [c.name, c.cls] as const)))
export const categoryClass = (name: string): string => CATEGORY_CLASS.get(name) ?? 'cat-lib'

/** 마지막으로 고른 묶음은 이 기기에만 기억한다. 서버로 보내는 학습 기록에는 넣지 않는다 */
export const DECK_KEY = 'certdeck:deck'

export function savedDeck(): DeckId {
  try {
    const value = typeof localStorage === 'undefined' ? null : localStorage.getItem(DECK_KEY)
    return isDeckId(value) ? value : 'aice'
  } catch {
    return 'aice'
  }
}

export function saveDeck(id: DeckId) {
  try {
    localStorage.setItem(DECK_KEY, id)
  } catch {
    // 저장하지 못해도 지금 화면에서는 고른 묶음을 그대로 쓴다
  }
}
