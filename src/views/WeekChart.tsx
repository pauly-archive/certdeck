import type { Answer } from '../model'

export default function WeekChart({ answers }: { answers: Answer[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date()
    day.setDate(day.getDate() + i - 6)
    const count = answers.filter(a => new Date(a.at).toDateString() === day.toDateString()).length
    return { label: `${day.getMonth() + 1}/${day.getDate()}`, count }
  })
  const peak = Math.max(1, ...days.map(d => d.count))
  const sum = days.reduce((n, d) => n + d.count, 0)
  return <section className="stats-section" aria-labelledby="heading-week">
    <h2 className="stats-heading" id="heading-week">최근 7일 학습 빈도</h2>
    {sum === 0 ? <p className="stats-empty">최근 7일 동안 푼 카드가 없어요.</p> : <div className="week-chart">{days.map(day => <div className="week-col" key={day.label}>
      <b>{day.count}회</b><div><i style={{ height: `${day.count / peak * 100}%` }}/></div>
      <span>{day.label}</span>
    </div>)}</div>}
  </section>
}
