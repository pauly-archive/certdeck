/** 문항별 다시 풀기의 처음 답과 다시 푼 답을 나란히 보여 주는 표 */
export interface CompareRow { label: string; before: string; after: string }

export default function RetryCompare({ caption, rows }: { caption: string; rows: CompareRow[] }) {
  return <div className="sp-scroll"><table className="sp-table rt-table">
    <caption className="visually-hidden">{caption}</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">처음</th><th scope="col">다시</th></tr></thead>
    <tbody>{rows.map(r => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.before}</td><td>{r.after}</td></tr>)}</tbody>
  </table></div>
}
