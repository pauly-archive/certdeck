// 계정과 저장 상태 화면, 머리글 버튼에 쓰는 짧은 글. 화면 파일(TSX)과 테스트가 함께 씁니다.
export const CLOUD_LABEL = { off: '연결 안 됨', reconnect: '다시 연결 필요', syncing: '동기화 중', synced: '동기화됨', error: '동기화 오류', conflict: '기록 충돌', pending: '저장 대기' } as const
export type CloudStatus = keyof typeof CLOUD_LABEL
/** 다른 화면 위에 한 줄로 알릴 상태 */
export const ATTENTION: ReadonlySet<string> = new Set(['reconnect', 'conflict', 'error'])

/** 머리글 버튼 이름: 로그인 전에는 로그인, 손볼 일이 있으면 그 상태, 나머지는 계정 */
export function accountLabel(enabled: boolean, status: CloudStatus): string {
  return !enabled ? '로그인' : ATTENTION.has(status) ? CLOUD_LABEL[status] : '계정'
}

/** 로그인이 얼마나 남았는지 분, 시간, 일 가운데 읽기 쉬운 단위로 적습니다. */
export function leftText(min: number | null, needsLogin: boolean): string {
  if (needsLogin) return '다시 연결해야 해요'
  if (min === null) return '남은 시간을 알 수 없어요'
  if (min >= 1440) return `약 ${Math.floor(min / 1440)}일 남음`
  if (min >= 60) return `약 ${Math.floor(min / 60)}시간 남음`
  return `약 ${min}분 남음`
}

/** 비율이 아주 작아도 0% 로 보이지 않게 적습니다. */
export function percentText(total: number, percent: number): string {
  if (total === 0) return '0%'
  return percent < 0.1 ? '0.1% 미만' : `${percent}%`
}
