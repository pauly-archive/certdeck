import { TOEIC_PARTS } from '../speaking/toeic'
import type { ToeicPart } from '../speaking/toeic'

const range = (p: ToeicPart) => (p.first === p.last ? `${p.first}번` : `${p.first} ~ ${p.last}번`)

/** 한 유형의 점수별 설명. ETS 응시자 안내서의 채점 안내를 짧게 바꿔 쓴 것입니다. */
export function PartRubric({ part }: { part: ToeicPart }) {
  return <div className="sp-scroll">
    <table className="sp-table tr-table">
      <caption className="visually-hidden">{part.label} 점수별 설명</caption>
      <thead><tr><th scope="col">점수</th><th scope="col">설명</th></tr></thead>
      <tbody>{part.rubric.map((r, i) => <tr key={i}><th scope="row">{i}점</th><td>{r}</td></tr>).reverse()}</tbody>
    </table>
    <p className="sp-muted">평가 항목: {part.criteria}. 0 ~ {part.scale}점.{part.kind === 'read' ? ' 실제 시험은 발음과 억양 및 강세를 따로 0 ~ 3점으로 매겨요. 둘을 합치는 방법은 공개되지 않아 이 앱은 두 기준을 함께 보고 한 점수를 골라요.' : ''}</p>
  </div>
}

/** 다섯 유형의 평가 항목과 점수 범위 한눈에 보기 */
export default function ToeicRubric() {
  return <div className="sp-scroll">
    <table className="sp-table tr-table">
      <caption className="visually-hidden">TOEIC Speaking 유형별 평가 항목과 점수 범위</caption>
      <thead><tr><th scope="col">문항</th><th scope="col">유형</th><th scope="col">평가 항목</th><th scope="col">점수</th></tr></thead>
      <tbody>{TOEIC_PARTS.map(p => <tr key={p.kind}><td>{range(p)}</td><td>{p.label}</td><td>{p.criteria}</td><td>0 ~ {p.scale}점</td></tr>)}</tbody>
    </table>
    <p className="sp-muted">ETS 응시자 안내서 기준이에요. 모든 문항 점수의 합을 0 ~ 200점, 10점 단위로 바꿔요. 바꾸는 표는 공개되지 않았어요.</p>
  </div>
}
