export type StudyKeyAction = 'flip' | 'unknown' | 'known'

export interface StudyKeyEvent {
  key: string
  repeat?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  target?: { tagName?: string; isContentEditable?: boolean } | null
}

const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const CONTROLS = new Set(['BUTTON', 'A', 'SUMMARY'])

/**
 * 학습 화면의 키보드 단축키.
 * 스페이스와 엔터는 카드를 뒤집고, 뒤집은 뒤에만 1과 왼쪽 화살표는 아직이에요, 2와 오른쪽 화살표는 외웠어요로 채점한다.
 * 글을 쓰는 칸이나 버튼과 링크에 초점이 있을 때와 브라우저 단축키 조합과 누르고 있는 반복 입력은 건드리지 않는다.
 */
export function studyKeyAction(e: StudyKeyEvent, flipped: boolean): StudyKeyAction | null {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null
  const tag = e.target?.tagName?.toUpperCase() ?? ''
  if (TYPING.has(tag) || e.target?.isContentEditable) return null
  if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') return CONTROLS.has(tag) ? null : 'flip'
  if (!flipped) return null
  if (e.key === '1' || e.key === 'ArrowLeft') return 'unknown'
  if (e.key === '2' || e.key === 'ArrowRight') return 'known'
  return null
}
