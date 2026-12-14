import type { Answer } from '../model'

export default function WeekChart({ answers }: { answers: Answer[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date()
    day.setDate(day.getDate() + i - 6)
    const count = answers.filter(a => new Date(a.at).toDateString() === day.toDateString()).length
    return { label: `${day.getMonth() + 1}/${day.getDate()}`, count }
  })
  const peak = Math.max(1, ...days.map(d => d.count))
  return <section className="stats-section" aria-label="최근 7일 학습 및 복습 빈도">
    <h2 className="stats-heading">최근 7일 학습 빈도</h2>
    <div className="week-chart">{days.map(day => <div className="week-col" key={day.label}>
      <b>{day.count}회</b><div><i style={{ height: `${day.count / peak * 100}%` }}/></div>
      <span>{day.label}</span>
    </div>)}</div>
  </section>
}
