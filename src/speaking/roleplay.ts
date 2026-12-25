// OPIc 롤플레이(11 ~ 13번)만 따로 연습한 결과. 전체 등급은 내지 않고 estimate.ts 의
// 롤플레이 근거(11번 질문 수, 12번 대안 수, 13번 과거 시제)만 같은 기준과 같은 출처로 보여 줍니다.
// 화면 문구는 새 화면이라 해요체입니다.

import { ASK_GOOD, ASK_MIN, SOLVE_GOOD, alternativeCount, questionCount, saidEnough, staysPast, words } from './estimate.ts'
import type { Answer, Basis } from './estimate.ts'

export interface RoleplayCheck {
  method: 'transcript' | 'time'
  basis: Basis[]
  tips: string[]
  /** 11번 질문 표현 수. 인식한 글이 없거나 답이 없으면 null */
  asks: number | null
  /** 12번 대안 표현 수 */
  options: number | null
  /** 13번 과거 시제 유지 */
  past: boolean | null
  /** 답한 문항 수(0 ~ 3) */
  answered: number
}

export function roleplayCheck(answers: Answer[]): RoleplayCheck {
  const transcript = answers.some(a => a.text !== null && words(a.text).length > 0)
  const said = (a: Answer | undefined) => !!a && saidEnough(a, transcript)
  const ask = answers.find(a => a.type === 'ask')
  const solve = answers.find(a => a.type === 'solve')
  const exp = answers.find(a => a.type === 'experience')
  const basis: Basis[] = []
  const tips: string[] = []
  let asks: number | null = null
  let options: number | null = null
  let past: boolean | null = null
  const answered = [ask, solve, exp].filter(said).length

  if (!transcript) {
    basis.push({ text: answers.some(a => a.text !== null) ? '음성 인식이 말을 하나도 받지 못해 질문 수, 대안 수, 시제를 셀 수 없어요. 마이크 권한과 입력 장치를 확인해 주세요.' : '음성 인식 없이 풀어서 질문 수, 대안 수, 시제를 셀 수 없어요. 답변 시간만 보여 줘요.', source: 'practice' })
    tips.push('음성 인식을 켜고 다시 풀면 11번 질문 수와 12번 대안 수와 13번 시제까지 봐요.')
  }

  if (!said(ask) || !said(solve)) {
    basis.push({ text: `${[!said(ask) ? '11번' : '', !said(solve) ? '12번' : ''].filter(Boolean).join('과 ')}은 답이 거의 없었어요. 롤플레이 11번이나 12번을 놓치고 IM2가 나왔다는 후기가 있어요.`, source: 'review' })
    tips.push('11번과 12번은 대체할 문항이 없어 건너뛰면 등급이 깎인다는 후기가 많아요. 짧게라도 답해요.')
  }
  if (transcript && said(ask)) {
    asks = questionCount(ask.text ?? '')
    if (asks < ASK_MIN) basis.push({ text: `11번에서 질문 표현이 ${asks}번 들렸어요. ACTFL IM은 필요한 정보를 얻으려고 여러 질문을 할 수 있는 단계예요. 모의고사에서는 이 조건에 걸리면 IM2 위로 올리지 않아요.`, source: 'actfl' })
    else basis.push({ text: `11번에서 질문 표현이 ${asks}번 들렸어요. 후기는 질문 서너 개를 권해요.`, source: 'review' })
    if (asks < ASK_GOOD) tips.push('11번은 인사와 상황 설명 뒤에 질문 서너 개를 서로 다른 의문문으로 하고 감사 인사로 끝내요.')
  }
  if (transcript && said(solve)) {
    options = alternativeCount(solve.text ?? '')
    if (options === 0) basis.push({ text: '12번에서 대안 표현이 들리지 않았어요. IH는 예상하지 못한 복잡한 상황에서도 문제를 해결하는 단계예요(OPIc 등급 설명). 모의고사에서는 이 조건에 걸리면 IM3 위로 올리지 않아요.', source: 'actfl' })
    else if (options === 1) basis.push({ text: '12번에서 대안 표현이 한 번 들렸어요. ACTFL AL은 뜻밖의 상황을 적절히 처리하는 단계이고 후기는 대안 두세 개를 권해요. 모의고사에서는 이 조건에 걸리면 IH 위로 올리지 않아요.', source: 'review' })
    else basis.push({ text: `12번에서 대안 표현이 ${options}번 들렸어요.`, source: 'review' })
    if (options < SOLVE_GOOD) tips.push('12번은 문제를 먼저 설명하고 대안을 두세 개 제시해요. How about, Or I could, Would it be possible 같은 표현을 써요.')
  }
  if (!said(exp)) {
    basis.push({ text: '13번은 답이 거의 없었어요. 13번 ~ 15번은 넘겨도 등급이 내려가지 않았다는 후기가 많아 모의고사에서는 0문장으로 세지 않아요.', source: 'review' })
  } else if (transcript) {
    past = staysPast(exp.text ?? '')
    if (past) basis.push({ text: '13번에서 과거 시제를 유지했어요. ACTFL IH는 과거와 현재 같은 주요 시제로 서술하고 묘사할 수 있는 단계예요.', source: 'actfl' })
    else {
      basis.push({ text: '13번에서 과거 시제로 이어 말하지 않았어요. ACTFL IH는 주요 시제로 서술하고 묘사할 수 있는 단계이고, OPIc 등급 설명에서 AL은 시제를 일관되게 관리하는 단계예요.', source: 'actfl' })
      tips.push('13번은 앞의 상황과 비슷했던 실제 경험을 끝까지 과거 시제로 말해요. went, was, -ed 끝소리를 또렷하게 발음하고, 시제를 틀리면 고쳐 말하는 편이 낫다는 후기가 있어요.')
    }
  }
  if (!tips.length) tips.push('세 문항 모두 이 앱의 롤플레이 기준을 넘었어요. 다른 롤플레이 세트로 이어서 연습해요.')
  return { method: transcript ? 'transcript' : 'time', basis, tips, asks, options, past, answered }
}
