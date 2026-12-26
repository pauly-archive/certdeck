// 말하기 목록의 등급 추이 그래프에 넣을 점을 고릅니다. 기록은 이 브라우저에만 있고 서버로 보내지 않습니다.
import { GRADES, toeicRange } from './estimate.ts'
import type { Grade } from './estimate.ts'
import type { SpeakingResult } from './results.ts'

/** 한 그래프에 그리는 최근 기록 수. 좁은 화면에서도 점 사이가 24px 이상 되게 합니다 */
export const TREND_LIMIT = 12
/** 이보다 적으면 그래프 대신 안내만 보여 줍니다 */
export const TREND_MIN = 2

export interface TrendPoint {
  id: string
  at: string
  /** 세로축 값. OPIc 은 GRADES 의 순서(0 = NL), TOEIC 은 0 ~ 200 점 */
  low: number
  high: number
  /** 화면에 그대로 쓰는 범위 글. 예: IM2 ~ IM3, 120 ~ 130점 */
  label: string
  /** 보조 설명. OPIc 은 판단 방식, TOEIC 은 회차와 자가 채점 합계 */
  note: string
}

const byTime = (a: { at: string }, b: { at: string }) => Date.parse(a.at) - Date.parse(b.at)
const valid = (at: string) => Number.isFinite(Date.parse(at))
const grade = (g: string) => GRADES.indexOf(g as Grade)

/** 예상 등급이 있는 OPIc 모의고사 기록. 예전 기록과 롤플레이 기록은 등급이 없어 넣지 않습니다 */
export function opicTrend(list: SpeakingResult[], limit = TREND_LIMIT): TrendPoint[] {
  const out: TrendPoint[] = []
  for (const r of list) {
    if (r.test !== 'opic' || !r.estimate || !valid(r.at)) continue
    const a = grade(r.estimate.low), b = grade(r.estimate.high)
    if (a < 0 || b < 0) continue
    const low = Math.min(a, b), high = Math.max(a, b)
    out.push({ id: r.id, at: r.at, low, high,
      label: low === high ? GRADES[low] : `${GRADES[low]} ~ ${GRADES[high]}`,
      note: r.estimate.method === 'transcript' ? '인식한 글 기준' : '답변 시간 기준' })
  }
  return out.sort(byTime).slice(-limit)
}

/** 11문항을 모두 채점한 TOEIC 기록. 일부만 채점한 합계는 예상 점수를 낮게 보이게 해서 넣지 않습니다 */
export function toeicTrend(list: SpeakingResult[], limit = TREND_LIMIT): TrendPoint[] {
  const out: TrendPoint[] = []
  for (const r of list) {
    if (r.test !== 'toeic' || r.rated !== 11 || !(r.max > 0) || !valid(r.at)) continue
    const { low, high } = toeicRange(r.total, r.max)
    out.push({ id: r.id, at: r.at, low, high, label: `${low} ~ ${high}점`, note: `${r.title}, 자가 채점 ${r.total} / ${r.max}점` })
  }
  return out.sort(byTime).slice(-limit)
}

/** 화면 읽기 프로그램과 그래프 위 요약에 쓰는 한 문장 */
export function trendSummary(points: TrendPoint[]): string {
  if (points.length < TREND_MIN) return ''
  const first = points[0], last = points[points.length - 1]
  const mid = (p: TrendPoint) => p.low + p.high
  const way = mid(last) > mid(first) ? '처음보다 올랐어요' : mid(last) < mid(first) ? '처음보다 내려갔어요' : '처음과 같아요'
  // 등급 이름 뒤 조사가 읽는 방법에 따라 달라서 조사 없이 씁니다
  return `기록 ${points.length}개. 처음 ${first.label}, 최근 ${last.label}. ${way}.`
}

/** 가로축에 쓰는 짧은 날짜. 예: 12.26 */
export function shortDate(at: string): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}.${d.getDate()}`
}
