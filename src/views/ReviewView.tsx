import { answerFeedback, estimate, SOURCE_NAMES, type Verdict } from '../speaking/estimate'
import { parseReviewText } from '../speaking/reviewParse'

const VERDICT: Record<Verdict, string> = { good: '잘함', fair: '보완', weak: '부족', none: '미응답' }

/** 보관한 OPIc 돌아보기를 문항 카드로 보여 주고 지금 기준으로 다시 채점합니다. */
export default function ReviewView({ text, onClose }: { text: string; onClose: () => void }) {
  const parsed = parseReviewText(text)
  if (!parsed) return <section aria-label="보관한 OPIc 돌아보기" className="rv">
    <div className="rv-head"><h3>보관한 OPIc 돌아보기</h3><button type="button" className="sp-btn" onClick={onClose}>닫기</button></div>
    <p className="sp-muted">문항 형식을 읽지 못해 원문을 그대로 보여 줍니다.</p>
    <p className="rv-raw">{text}</p>
  </section>
  const { items } = parsed
  const now = estimate(items)
  const feedback = new Map(items.map(a => [a.no, answerFeedback(a)]))
  const answered = items.filter(a => a.answered)
  const missed = items.filter(a => !a.answered && a.no >= 2)
  const counts = { good: 0, fair: 0, weak: 0, none: 0 }
  for (const a of items) if (a.no >= 2) counts[feedback.get(a.no)!.verdict]++
  return <section aria-label="보관한 OPIc 돌아보기" className="rv">
    <div className="rv-head"><h3>OPIc 모의고사 돌아보기</h3><button type="button" className="sp-btn" onClick={onClose}>닫기</button></div>
    {parsed.level && <p className="sp-muted">{parsed.level}</p>}

    <div className="rv-summary">
      <div className="rv-grade">
        <span className="rv-k">지금 기준 예상 등급</span>
        <b>{now ? (now.low === now.high ? now.low : now.low + ' ~ ' + now.high) : '판단 보류'}</b>
        {parsed.saved && <span className="rv-k">저장할 때 {parsed.saved}</span>}
      </div>
      <dl className="rv-stats">
        <div><dt>응답</dt><dd>{answered.length}문항</dd></div>
        <div><dt>미응답</dt><dd>{missed.length}문항</dd></div>
        <div><dt>잘함</dt><dd>{counts.good}</dd></div>
        <div><dt>보완</dt><dd>{counts.fair}</dd></div>
        <div><dt>부족</dt><dd>{counts.weak}</dd></div>
      </dl>
    </div>
    {!now && <p className="rv-note">인식한 답변이 4문항보다 적거나 인식 글이 거의 없어 등급을 추정하지 않습니다.</p>}

    {now && <div className="rv-why">
      <h4>이 등급이 나온 이유</h4>
      <ul>{now.basis.map((b, i) => <li key={i}>{b.text} <span className="rv-src">{SOURCE_NAMES[b.source]}</span></li>)}</ul>
      <h4>등급을 올리려면</h4>
      <ol>{now.tips.map((t, i) => <li key={i}>{t}</li>)}</ol>
      <p className="rv-note">예상 등급은 인식한 글을 규칙으로 센 연습용 추정입니다. 실제 시험 결과와 다를 수 있고, 인식이 틀린 단어도 그대로 셉니다.</p>
    </div>}

    <h4 className="rv-part">문항별 검토</h4>
    <ol className="rv-list">{items.map(a => {
      const f = feedback.get(a.no)!
      return <li key={a.no} className={'rv-item v-' + (a.no === 1 ? 'intro' : f.verdict)}>
        <div className="rv-item-head">
          <span className="rv-no">Q{a.no}</span>
          <span className="rv-tags">{[a.section, a.label, a.topic].filter(Boolean).join(', ')}</span>
          <span className="rv-verdict">{a.no === 1 ? '채점 제외' : VERDICT[f.verdict]}</span>
        </div>
        <p className="rv-q">{a.prompt}</p>
        {a.answered
          ? <blockquote className="rv-a">{a.text}</blockquote>
          : <p className="rv-a empty">미응답 ({a.seconds}초)</p>}
        {a.answered && <p className="rv-meta">{a.seconds}초, {f.stats.words}단어, 완성된 문장 {f.stats.clauses}개, 끊긴 문장 {f.stats.broken}개, 망설임 말 {f.stats.fillers}번</p>}
        {(f.good.length > 0 || f.fix.length > 0) && <div className={'rv-fb' + (f.good.length && f.fix.length ? ' two' : '')}>
          {f.good.length > 0 && <div><span className="rv-k">잘한 점</span><ul>{f.good.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          {f.fix.length > 0 && <div><span className="rv-k">고칠 점</span><ul>{f.fix.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        </div>}
      </li>
    })}</ol>
  </section>
}
