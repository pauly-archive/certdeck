// 말하기 연습 기록을 계정별 브라우저 저장 키(recordPrefix)에 읽고 씁니다.
// 말하기 결과처럼 이 브라우저에만 두고 동기화와 기록 파일에 넣지 않습니다.
import { recordPrefix } from '../lib/scope.ts'
import { logProblem } from '../lib/status.ts'
import { parseQuizStats } from './practice.ts'
import type { QuizStats } from './practice.ts'

export const QUIZ_NAME = 'speaking-type-quiz:v1'

function read(name: string): string | null {
  try { return localStorage.getItem(recordPrefix() + name) } catch { return null }
}

/** 저장에 실패하면 최근 문제에 남기고 false 를 돌려줍니다. */
function write(name: string, value: unknown, what: string): boolean {
  try {
    localStorage.setItem(recordPrefix() + name, JSON.stringify(value))
    return true
  } catch {
    logProblem('storage', what + '을 브라우저 저장 공간에 저장하지 못했습니다.')
    return false
  }
}

function remove(name: string) {
  try { localStorage.removeItem(recordPrefix() + name) } catch {}
}

export const readQuizStats = (): QuizStats => parseQuizStats(read(QUIZ_NAME))
export const saveQuizStats = (s: QuizStats) => write(QUIZ_NAME, s, '유형 맞히기 기록')
export const clearQuizStats = () => remove(QUIZ_NAME)
