// 말하기 연습 기록을 계정별 브라우저 저장 키(recordPrefix)에 읽고 씁니다.
// 말하기 결과처럼 이 브라우저에만 두고 동기화와 기록 파일에 넣지 않습니다.
import { recordPrefix } from '../lib/scope.ts'
import { logProblem } from '../lib/status.ts'
import { parseNotes, parseQuizStats, parseSurveyPicks, setNote } from './practice.ts'
import type { Notes, QuizStats } from './practice.ts'

export const QUIZ_NAME = 'speaking-type-quiz:v1'
export const NOTES_NAME = 'speaking-notes:v1'
export const SURVEY_NAME = 'speaking-survey:v1'

function read(name: string): string | null {
  try { return localStorage.getItem(recordPrefix() + name) } catch { return null }
}

/** 저장에 실패하면 최근 문제에 남기고 false 를 돌려줍니다. what 은 '무엇을' 처럼 조사까지 받습니다. */
function write(name: string, value: unknown, what: string): boolean {
  try {
    localStorage.setItem(recordPrefix() + name, JSON.stringify(value))
    return true
  } catch {
    logProblem('storage', what + ' 브라우저 저장 공간에 저장하지 못했습니다.')
    return false
  }
}

function remove(name: string) {
  try { localStorage.removeItem(recordPrefix() + name) } catch {}
}

export const readQuizStats = (): QuizStats => parseQuizStats(read(QUIZ_NAME))
export const saveQuizStats = (s: QuizStats) => write(QUIZ_NAME, s, '유형 맞히기 기록을')
export const clearQuizStats = () => remove(QUIZ_NAME)

export const readNotes = (): Notes => parseNotes(read(NOTES_NAME))
/** 메모 하나를 저장합니다. 다른 탭에서 바꾼 메모를 덮지 않도록 저장하기 바로 전에 다시 읽습니다. */
export function saveNote(id: string, text: string): Notes | null {
  const next = setNote(readNotes(), id, text)
  return write(NOTES_NAME, next, '주제별 메모를') ? next : null
}

export const readSurveyPicks = (): string[] => parseSurveyPicks(read(SURVEY_NAME))
export const saveSurveyPicks = (picks: string[]) => write(SURVEY_NAME, parseSurveyPicks(JSON.stringify(picks)), '최근 서베이 선택을')
