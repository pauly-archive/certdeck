import { checkReading } from '../speaking/readCheck'

export const READ_LIMIT = '음성 인식이 못 알아들은 단어라서 발음이 틀렸다는 뜻은 아니에요. 인식 엔진, 마이크, 주변 소음, 말하는 속도에 따라 달라져요. 녹음을 들으며 그 단어를 다시 읽어 봐요.'

/** 지문과 음성 인식 결과를 맞춘 발음 확인. 인식되지 않은 단어는 밑줄과 숨김 글로 표시합니다. */
export default function ReadCheck({ passage, heard, title = '발음 확인' }: { passage: string; heard: string; title?: string }) {
  if (!heard.trim()) return <p className="sp-muted">인식한 말이 없어 발음 확인을 할 수 없어요.</p>
  const c = checkReading(passage, heard)
  return <div className="rc">
    <h4>{title}</h4>
    <p>지문 {c.total}단어 중 {c.hits}단어를 음성 인식이 알아들었어요. <b>인식 비율 {c.ratio}%</b></p>
    <p className="rc-passage" lang="en">{c.tokens.map((t, i) => t.hit ? <span key={i}>{t.text} </span>
      : <span key={i}><span className="rc-miss">{t.text}</span><span className="visually-hidden" lang="ko">(인식 안 됨)</span> </span>)}</p>
    <p>인식되지 않은 단어: {c.missed.length ? <span lang="en">{c.missed.join(', ')}</span> : '없어요'}</p>
    <p>덧붙은 단어: {c.extra.length ? <span lang="en">{c.extra.join(', ')}</span> : '없어요'}</p>
    <p className="sp-note">{READ_LIMIT}</p>
  </div>
}
