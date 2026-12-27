// OPIc Background Survey. ACTFL does not publish the survey, so the parts,
// options and minimum counts below follow test taker guides checked on
// 2026-12-25: opic.po24lio.com (2026-09), prep.ringleplus.com and a 2022
// write-up by nasir17git. Option names are the Korean screen wording those
// guides report. Where the guides disagree, the union is kept and noted.

export interface SurveyOption { id: string; name: string }
export interface SurveyChoice { id: string; title: string; options: SurveyOption[] }
export interface ActivityGroup { id: 'leisure' | 'hobby' | 'sport' | 'vacation'; title: string; min: number; options: SurveyOption[] }

const o = (id: string, name: string): SurveyOption => ({ id, name })

export const JOB: SurveyChoice = {
  id: 'job', title: '현재 귀하는 어느 분야에 종사하고 계십니까?',
  options: [o('owner', '사업자'), o('employee', '직장인'), o('teacher', '교사나 교육자'), o('military', '군 복무'), o('none', '일 경험 없음')],
}

export const STUDENT: SurveyChoice = {
  id: 'student', title: '현재 당신은 학생입니까?',
  options: [o('yes', '예'), o('no', '아니요')],
}

export const COURSE: Record<'yes' | 'no', SurveyChoice> = {
  yes: { id: 'course', title: '현재 어떤 강의를 듣고 있습니까?',
    options: [o('degree', '학위 과정 수업'), o('lifelong', '전문 기술 향상을 위한 평생 학습'), o('language', '어학 수업')] },
  no: { id: 'course', title: '최근 어떤 강의를 수강했습니까?',
    options: [o('degree', '학위 과정 수업'), o('lifelong', '전문 기술 향상을 위한 평생 학습'), o('language', '어학 수업'), o('none5', '수강 후 5년 이상 지남')] },
}

export const RESIDENCE: SurveyChoice = {
  id: 'residence', title: '현재 귀하는 어디에 살고 계십니까?',
  options: [
    o('alone', '개인 주택이나 아파트에 홀로 거주'), o('friends', '친구나 룸메이트와 함께 주택이나 아파트에 거주'),
    o('family', '가족과 함께 주택이나 아파트에 거주'), o('dorm', '학교 기숙사'), o('barracks', '군대 막사'),
  ],
}

export const ACTIVITIES: ActivityGroup[] = [
  { id: 'leisure', title: '여가 활동', min: 2, options: [
    o('movies', '영화 보기'), o('performance', '공연 보기'), o('concert', '콘서트 보기'), o('museum', '박물관 가기'),
    o('park', '공원 가기'), o('beach', '해변 가기'), o('camping', '캠핑하기'), o('sports-watch', '스포츠 경기 관람'),
    o('shopping', '쇼핑하기'), o('tv', 'TV 보기'), o('reality', '리얼리티쇼 시청하기'), o('cooking-show', '요리 관련 프로그램 시청하기'),
    o('news', '뉴스를 보거나 듣기'), o('games', '게임하기'), o('sns', 'SNS에 글 올리기'), o('texting', '친구들과 문자 대화하기'),
    o('bar', '술집이나 바에 가기'), o('cafe', '카페나 커피 전문점 가기'), o('billiards', '당구 치기'), o('club', '클럽 가기'),
    o('volunteer', '자원봉사하기'), o('drive', '차로 드라이브하기'), o('home-improve', '주거 개선'), o('job-search', '구직 활동하기'),
    o('test-prep', '시험 대비 과정 수강하기'),
  ] },
  { id: 'hobby', title: '취미나 관심사', min: 1, options: [
    o('music', '음악 감상하기'), o('instrument', '악기 연주하기'), o('singing', '혼자 노래 부르거나 합창하기'), o('dance', '춤추기'),
    o('writing', '글쓰기'), o('drawing', '그림 그리기'), o('photo', '사진 촬영하기'), o('cooking', '요리하기'),
    o('reading', '독서'), o('newspaper', '신문 읽기'), o('travel-blogs', '여행 관련 잡지나 블로그 읽기'),
    o('reading-kids', '아이에게 책 읽어주기'), o('pets', '애완동물 기르기'), o('stocks', '주식 투자하기'),
  ] },
  { id: 'sport', title: '운동', min: 1, options: [
    o('walking', '걷기'), o('jogging', '조깅'), o('hiking', '하이킹이나 트레킹'), o('gym', '헬스'), o('yoga', '요가'),
    o('swimming', '수영'), o('cycling', '자전거'), o('soccer', '축구'), o('basketball', '농구'), o('baseball', '야구나 소프트볼'),
    o('volleyball', '배구'), o('badminton', '배드민턴'), o('table-tennis', '탁구'), o('tennis', '테니스'), o('golf', '골프'),
    o('hockey', '하키'), o('football', '미식축구'), o('cricket', '크리켓'), o('ski', '스키나 스노보드'), o('skating', '아이스 스케이트'),
    o('fishing', '낚시'), o('taekwondo', '태권도'), o('class', '운동 수업 수강하기'), o('no-sport', '운동을 전혀 하지 않음'),
  ] },
  { id: 'vacation', title: '휴가나 출장', min: 1, options: [
    o('biz-domestic', '국내 출장'), o('biz-overseas', '해외 출장'), o('staycation', '집에서 보내는 휴가'),
    o('domestic', '국내 여행'), o('overseas', '해외 여행'),
  ] },
]

/** Part 4 needs at least this many picks across the four groups. */
export const MIN_ACTIVITIES = 12

export interface SurveyAnswers {
  job: string
  student: string
  course: string
  residence: string
  activities: string[]
}

export const EMPTY_SURVEY: SurveyAnswers = { job: '', student: '', course: '', residence: '', activities: [] }

export function activityCount(a: SurveyAnswers, group: ActivityGroup): number {
  return group.options.filter(x => a.activities.includes(x.id)).length
}

/** Korean reasons the survey cannot move on yet. Empty means complete. */
export function surveyGaps(a: SurveyAnswers): string[] {
  const gaps: string[] = []
  if (!a.job) gaps.push('직업을 골라 주세요')
  if (!a.student) gaps.push('학생 여부를 골라 주세요')
  else if (!a.course) gaps.push('강의 수강 문항을 골라 주세요')
  if (!a.residence) gaps.push('사는 곳을 골라 주세요')
  for (const g of ACTIVITIES) {
    const n = activityCount(a, g)
    if (n < g.min) gaps.push(`${g.title}을 ${g.min}개 이상 골라 주세요`)
  }
  if (a.activities.length < MIN_ACTIVITIES) gaps.push(`Part 4는 모두 ${MIN_ACTIVITIES}개 이상 골라야 해요. 지금 ${a.activities.length}개예요`)
  return gaps
}

/** Survey ids that question topics can be linked to: background, residence and activities. */
export function surveyIds(): string[] {
  return [...JOB.options.map(x => x.id), 'yes', ...COURSE.no.options.map(x => x.id), ...RESIDENCE.options.map(x => x.id), ...ACTIVITIES.flatMap(g => g.options.map(x => x.id))]
}

export function optionName(id: string): string {
  for (const c of [JOB, STUDENT, RESIDENCE, COURSE.no, COURSE.yes]) {
    const hit = c.options.find(x => x.id === id)
    if (hit) return hit.name
  }
  return ACTIVITIES.flatMap(g => g.options).find(x => x.id === id)?.name ?? id
}
