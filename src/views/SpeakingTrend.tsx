import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { GRADES } from '../speaking/estimate'
import type { SpeakingResult } from '../speaking/results'
import { TREND_LIMIT, TREND_MIN, opicTrend, shortDate, toeicTrend, trendSummary } from '../speaking/trend'
import type { TrendPoint } from '../speaking/trend'

const when = (at: string) => new Date(at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

interface Axis {
  min: number
  max: number
  ticks: { value: number; text: string }[]
}

const OPIC_AXIS: Axis = { min: 0, max: GRADES.length - 1, ticks: GRADES.map((g, i) => ({ value: i, text: g })) }
const TOEIC_AXIS: Axis = { min: 0, max: 200, ticks: [0, 50, 100, 150, 200].map(v => ({ value: v, text: String(v) })) }

/** 컨테이너 너비를 따라가 글자 크기를 그대로 두고 그래프만 넓히고 줄입니다 */
function useWidth(ready: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setWidth(Math.max(240, Math.round(el.clientWidth)))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ready])
  return { ref, width }
}

function Chart({ title, unit, points, axis, empty }: { title: string; unit: string; points: TrendPoint[]; axis: Axis; empty: string }) {
  const { ref, width } = useWidth(points.length >= TREND_MIN)
  const [active, setActive] = useState<number | null>(null)
  const summary = trendSummary(points)
  if (points.length < TREND_MIN) return <figure className="tg">
    <figcaption><h3>{title}</h3></figcaption>
    <p className="sp-muted">{empty}</p>
  </figure>

  const left = 44, right = 16, top = 12, bottom = 26
  const plotH = axis === OPIC_AXIS ? 168 : 144
  const height = top + plotH + bottom
  const plotW = Math.max(120, width - left - right)
  const step = points.length > 1 ? plotW / (points.length - 1) : 0
  const x = (i: number) => left + i * step
  const y = (v: number) => top + plotH - ((v - axis.min) / (axis.max - axis.min)) * plotH
  const mid = (p: TrendPoint) => (y(p.low) + y(p.high)) / 2
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${mid(p).toFixed(1)}`).join(' ')
  const last = points.length - 1
  // 날짜 칸이 좁으면 처음, 가운데, 마지막만 적습니다
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 44))))
  const shown = points.map((_, i) => i).filter(i => i === 0 || i === last || (i % every === 0 && last - i >= every))
  const nearest = (clientX: number, box: DOMRect) => Math.min(last, Math.max(0, Math.round((clientX - box.left - left) / (step || 1))))
  const move = (e: PointerEvent<SVGSVGElement>) => setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = e.key === 'ArrowRight' ? (active ?? -1) + 1 : e.key === 'ArrowLeft' ? (active ?? points.length) - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next === null) { if (e.key === 'Escape') setActive(null); return }
    e.preventDefault()
    setActive(Math.min(last, Math.max(0, next)))
  }
  const a = active === null ? null : points[active]
  const tipLeft = active === null ? 0 : Math.min(Math.max(x(active), 80), width - 80)

  return <figure className="tg">
    <figcaption><h3>{title}</h3><p className="tg-sum">{summary}</p></figcaption>
    <div ref={ref} className="tg-plot" tabIndex={0} role="group"
      aria-label={`${title} 그래프. 화살표 키로 기록을 하나씩 볼 수 있어요`} onKeyDown={key} onBlur={() => setActive(null)}>
      <svg width={width} height={height} aria-hidden="true" onPointerMove={move} onPointerLeave={() => setActive(null)}>
        {axis.ticks.map(t => <g key={t.value}>
          <line className={t.value === axis.min ? 'tg-base' : 'tg-grid'} x1={left} x2={left + plotW} y1={y(t.value)} y2={y(t.value)} />
          <text className="tg-tick" x={left - 8} y={y(t.value)} dy="0.32em" textAnchor="end">{t.text}</text>
        </g>)}
        {shown.map(i => <text key={i} className="tg-tick" x={x(i)} y={top + plotH + 18} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>{shortDate(points[i].at)}</text>)}
        {active !== null && <line className="tg-cross" x1={x(active)} x2={x(active)} y1={top} y2={top + plotH} />}
        <path className="tg-line" d={line} />
        {points.map((p, i) => {
          const y1 = y(p.high), y2 = y(p.low)
          const h = Math.max(8, y2 - y1)
          return <rect key={p.id} className={'tg-mark' + (i === active ? ' on' : '')} x={x(i) - 4} y={(y1 + y2) / 2 - h / 2} width={8} height={h} rx={4} />
        })}
        <text className="tg-end" x={x(last) - 8} y={Math.max(top + 10, y(points[last].high) - 10)} textAnchor="end">{points[last].label}</text>
      </svg>
      {a && <div className="tg-tip" style={{ left: tipLeft }}><b>{a.label}</b><span>{when(a.at)}</span><span>{a.note}</span></div>}
    </div>
    <p className="visually-hidden" aria-live="polite">{a ? `${when(a.at)}, ${a.label}, ${a.note}` : ''}</p>
    <details className="sp-sample tg-table">
      <summary>표로 보기</summary>
      <div className="sp-scroll"><table className="sp-table">
        <caption className="visually-hidden">{title} 기록</caption>
        <thead><tr><th scope="col">날짜</th><th scope="col">{unit}</th><th scope="col">기준</th></tr></thead>
        <tbody>{points.map(p => <tr key={p.id}><td>{when(p.at)}</td><td>{p.label}</td><td>{p.note}</td></tr>)}</tbody>
      </table></div>
    </details>
  </figure>
}

/** 말하기 목록의 최근 기록 위에 두는 OPIc 예상 등급, TOEIC 예상 점수 추이 */
export default function SpeakingTrend({ results }: { results: SpeakingResult[] }) {
  const opic = opicTrend(results)
  const toeic = toeicTrend(results)
  return <section className="sp-history sp-trend" aria-labelledby="sp-trend-title">
    <h2 id="sp-trend-title">등급 추이</h2>
    {opic.length < TREND_MIN && toeic.length < TREND_MIN
      ? <p className="sp-muted">같은 시험의 기록이 2개 이상 쌓이면 날짜별 예상 등급과 예상 점수를 그래프로 보여 줘요.</p>
      : <div className="tg-grid-2">
        <Chart title="OPIc 예상 등급" unit="예상 등급" points={opic} axis={OPIC_AXIS} empty="예상 등급이 있는 OPIc 모의고사 기록이 2개 이상 쌓이면 보여 줘요." />
        <Chart title="TOEIC 예상 점수" unit="예상 점수" points={toeic} axis={TOEIC_AXIS} empty="11문항을 모두 채점한 TOEIC 기록이 2개 이상 쌓이면 보여 줘요." />
      </div>}
    <p className="sp-note">최근 {TREND_LIMIT}개까지 그려요. 예상 등급과 예상 점수는 연습용 추정이고 실제 시험 결과가 아니에요. 롤플레이 연습과 예상 등급이 없는 예전 OPIc 기록은 넣지 않아요.</p>
  </section>
}
