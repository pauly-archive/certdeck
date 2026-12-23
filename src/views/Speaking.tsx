import { useState } from 'react'
import ToeicMock from './ToeicMock'
import OpicMock from './OpicMock'
import './speaking.css'

export type SpeakingTest = 'toeic' | 'opic'

export default function Speaking({ initial }: { initial?: SpeakingTest | null }) {
  const [test, setTest] = useState<SpeakingTest | null>(initial ?? null)
  if (test === 'toeic') return <ToeicMock onExit={() => setTest(null)} />
  if (test === 'opic') return <OpicMock onExit={() => setTest(null)} />
  return <div className="sp-view">
    <h1 className="sp-title">말하기 모의고사</h1>
    <p className="sp-lead">실제 시험 순서와 시간에 맞춘 연습 문제입니다. 문항은 모두 이 앱에서 새로 만든 연습용입니다.</p>
    <div className="sp-cards">
      <section className="sp-card">
        <h2>TOEIC Speaking</h2>
        <p>11문항, 약 20분. 문항마다 준비 시간과 답변 시간이 정해져 있고 시간이 끝나면 다음 문항으로 넘어갑니다.</p>
        <p className="sp-muted">모의고사 2회분</p>
        <button type="button" className="sp-btn primary" onClick={() => setTest('toeic')}>시작</button>
      </section>
      <section className="sp-card">
        <h2>OPIc</h2>
        <p>설문과 자가 평가 뒤 15문항. 질문은 두 번까지 듣고 답변 시간 제한 없이 말합니다. 7번 뒤에 난이도를 다시 고릅니다.</p>
        <p className="sp-muted">설문 주제 12개, 돌발 주제 5개, 롤플레이 6개</p>
        <button type="button" className="sp-btn primary" onClick={() => setTest('opic')}>시작</button>
      </section>
    </div>
    <ul className="sp-notes">
      <li>마이크를 허용하면 답변을 녹음해 끝난 뒤 다시 들을 수 있습니다. 녹음은 이 탭 메모리에만 있고 서버로 보내지 않으며 화면을 나가면 지워집니다.</li>
      <li>모의고사 결과와 녹음은 학습 기록이나 계정 동기화에 저장하지 않습니다.</li>
      <li>시험 형식의 출처는 <a href="https://www.ets.org/toeic/test-takers/about/speaking-writing.html" target="_blank" rel="noreferrer">ETS TOEIC Speaking</a>과 <a href="https://www.opic.or.kr/" target="_blank" rel="noreferrer">OPIc 공식 사이트</a>입니다.</li>
    </ul>
  </div>
}
