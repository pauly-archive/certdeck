import { owner, recordPrefix } from '../lib/scope.ts'
import { GRADES, type Grade } from './estimate.ts'
import { type OpicResult, validResult } from './results.ts'

export const REVIEW_PREFIX = 'opic-review:v1:'
const MAX_REVIEW = 100_000

const archiveKey = (id:string, scope:string|null) => recordPrefix(scope) + REVIEW_PREFIX + encodeURIComponent(id)
export function readReview(id:string, scope = owner()): string | null {
  try { return localStorage.getItem(archiveKey(id,scope)) } catch { return null }
}
export function saveReview(id:string, text:string, scope = owner()) {
  if (scope !== owner()) throw new Error('계정이 변경되었습니다.')
  if (!text.trim() || text.length > MAX_REVIEW) throw new Error('보관할 답변 내용의 길이를 확인해 주세요.')
  localStorage.setItem(archiveKey(id,scope),text)
}
export function removeReview(id:string, scope = owner()) {
  if (scope !== owner()) throw new Error('계정이 변경되었습니다.')
  localStorage.removeItem(archiveKey(id,scope))
}
export function copyGuestReview(id:string, scope:string) {
  if (scope !== owner()) throw new Error('계정이 변경되었습니다.')
  const raw=readReview(id,null)
  if (raw && readReview(id,scope) === null) saveReview(id,raw,scope)
}

/** 사용자가 복사한 예전 돌아보기 문구에서 요약만 읽습니다. 원문은 별도의 기기 저장소에 둡니다. */
export function parseRecoveredReview(raw:string, id:string, at:string): OpicResult {
  if (!raw.trim() || raw.length > MAX_REVIEW) throw new Error('돌아보기 내용을 확인해 주세요.')
  const text=raw.replace('\\~','~').replace(/\*\*/g,'')
  if (!text.includes('OPIc 모의고사 돌아보기')) throw new Error('OPIc 돌아보기 제목부터 복사해 주세요.')
  const header=text.match(/난이도\s*([1-6])단계(?:,\s*재조정\s*후\s*([1-6])단계)?[\s\S]{0,120}?(\d{1,2})문항까지\s*진행했습니다/)
  if (!header) throw new Error('난이도와 진행 문항 수를 확인할 수 없어요.')
  const grade=text.match(/예상 등급\s*(?:\r?\n|#|\s)*(NL|NM|NH|IL|IM1|IM2|IM3|IH|AL)\s*(?:[~～∼]\s*(NL|NM|NH|IL|IM1|IM2|IM3|IH|AL))?\s*(인식한 답변 기준|답변 시간 기준)/)
  const low=grade?.[1] as Grade|undefined, high=(grade?.[2] ?? grade?.[1]) as Grade|undefined
  const estimate=low && high && GRADES.indexOf(low)<=GRADES.indexOf(high) ?
    {low,high,method:grade?.[3]==='인식한 답변 기준'?'transcript' as const:'time' as const} : undefined
  const result:OpicResult={test:'opic',id,at,level:Number(header[1]),second:header[2]?Number(header[2]):null,answered:Number(header[3]),checks:[],...(estimate?{estimate}:{})}
  if(!validResult(result))throw new Error('복구할 결과의 형식을 확인해 주세요.')
  return result
}

export function clearAccountReviews(scope:string) {
  if (!scope || owner() !== scope) throw new Error('계정이 변경되었습니다.')
  const prefix=recordPrefix(scope)+REVIEW_PREFIX
  for(const key of Object.keys(localStorage)) if(key.startsWith(prefix))localStorage.removeItem(key)
}
