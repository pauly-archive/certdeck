// OPIc mock test data. The session structure follows opic.or.kr. The question
// order inside a session is the pattern test takers report. The questions in
// this file are original practice material. A signed-in owner can load a
// supplementary private bank from pauly-api, written from test taker reports; it
// has the same shape as BUILTIN_BANK and is never stored in this repository.

import { ACTIVITIES } from './survey.ts'
import type { SurveyAnswers } from './survey.ts'
import { alternatives, backgrounds, extraRoles, situations, surprises } from './opicDetails.ts'

export type OpicType = 'intro' | 'describe' | 'habit' | 'past' | 'compare' | 'issue' | 'ask' | 'solve' | 'experience'
export type Adjust = 'easier' | 'same' | 'harder'

export interface OpicTopic {
  id: string
  name: string
  group: string
  describe: string
  habit: string
  past: string
  compare: string
  issue?: string
}

export interface OpicRoleplay { id: string; name: string; ask: string; solve: string; experience: string }

export interface OpicItem { no: number; type: OpicType; topic: string; topicId: string; text: string }

export const OPIC_TYPES: Record<OpicType, { label: string; tip: string }> = {
  intro: { label: '자기소개', tip: '이름, 하는 일, 관심사를 서너 문장으로 짧게 말하고 다음 문항에 힘을 아낍니다.' },
  describe: { label: '묘사', tip: '메인 포인트 한 문장, 보충 예시 두 가지, 메인 포인트 다시 말하기, 마무리 순서로 말합니다.' },
  habit: { label: '습관', tip: '현재 시제로 언제, 누구와, 무엇을 하는지 순서대로 말합니다. usually, often 같은 빈도 표현을 넣습니다.' },
  past: { label: '과거 경험', tip: '과거 시제를 끝까지 유지합니다. 언제, 어디서, 무슨 일이 있었고 어떻게 끝났는지와 느낀 점을 말합니다.' },
  compare: { label: '비교', tip: '과거와 현재를 나눠 말하고 시제를 섞지 않습니다. 차이 두세 가지를 말하고 내 생각으로 마무리합니다.' },
  issue: { label: '사회 이슈', tip: '이슈를 한 문장으로 정리하고 원인, 영향, 내 의견 순서로 말합니다. 잘 모르는 이슈는 아는 사례로 좁혀 말합니다.' },
  ask: { label: '롤플레이 질문하기', tip: '상황에 맞는 인사로 시작해 질문 서너 개를 하고 감사 인사로 끝냅니다. 의문문 형태를 다양하게 씁니다.' },
  solve: { label: '롤플레이 문제 해결', tip: '문제를 먼저 설명하고 대안 두세 가지를 제시합니다. 실제 통화하듯 자연스럽게 말합니다.' },
  experience: { label: '롤플레이 관련 경험', tip: '앞의 상황과 비슷했던 실제 경험을 과거 시제로 말합니다. 문제, 해결, 느낀 점 순서입니다.' },
}

export const INTRO = "Let's start the interview now. Tell me a little bit about yourself."

export const HOME: OpicTopic = {
  id: 'home', name: '사는 곳', group: '거주',
  describe: 'Describe the place where you live. What does it look like, how many rooms does it have, and which room do you like the most?',
  habit: 'Tell me what you usually do at home on weekdays and on weekends. What housework do you do, and who helps you?',
  past: 'Tell me about a change you made to your home, such as moving furniture or redecorating a room. What did you change, and why?',
  compare: 'Compare the home you live in now with the home you lived in as a child. What are the biggest differences?',
}

export const SURVEY: OpicTopic[] = [
  { id: 'movies', name: '영화 보기', group: '여가 활동',
    describe: 'You indicated in the survey that you enjoy watching movies. What kinds of movies do you like, and why? Tell me about one of your favorite actors or directors.',
    habit: 'Describe what you usually do when you go to the movies. Where do you go, who do you go with, and what do you do before and after the movie?',
    past: 'Tell me about a movie that left a strong impression on you. When did you see it, what was it about, and why do you still remember it?',
    compare: 'How have movies or movie theaters changed since you were younger? What are the biggest differences, and which do you prefer?' },
  { id: 'concerts', name: '공연 보기', group: '여가 활동',
    describe: 'You mentioned that you go to concerts or performances. What kinds of shows do you enjoy? Describe a place where you like to see them.',
    habit: 'What do you usually do when you go to a concert? How do you get tickets, who do you go with, and what do you do after the show?',
    past: 'Tell me about the most memorable performance you have ever seen. Who performed, where was it, and what made it so special?',
    compare: 'Compare going to a live performance with watching one online. What are the good and bad points of each, and which do you prefer?' },
  { id: 'park', name: '공원 가기', group: '여가 활동',
    describe: 'You indicated that you like going to parks. Describe a park you often visit. Where is it, what does it look like, and what can people do there?',
    habit: 'What do you usually do when you go to the park? When do you go, who do you go with, and how long do you usually stay?',
    past: 'Tell me about a memorable day you spent at a park. What happened, who were you with, and why was it memorable?',
    compare: 'How are parks today different from the parks you went to as a child? What has changed, and how do you feel about those changes?' },
  { id: 'cafe', name: '카페 가기', group: '여가 활동',
    describe: 'You said that you go to cafes. Describe your favorite cafe. Where is it, what does it look like inside, and why do you like it?',
    habit: 'What do you usually do at a cafe? What do you order, who do you go with, and how often do you go?',
    past: 'Tell me about a memorable experience you had at a cafe. When was it, what happened, and how did you feel?',
    compare: 'How have cafes in your country changed over the past few years? Compare cafes now with the ones you remember from the past.' },
  { id: 'shopping', name: '쇼핑하기', group: '여가 활동',
    describe: 'You indicated that you enjoy shopping. Describe a store or shopping area you like to visit. What does it look like, and what do they sell there?',
    habit: 'Tell me about your shopping habits. When do you usually go shopping, who do you go with, and what do you usually buy?',
    past: 'Tell me about a memorable shopping experience. Maybe you found a great deal or had a problem with something you bought. What happened?',
    compare: 'Compare shopping in stores with shopping online. How has the way you shop changed over the years?' },
  { id: 'music', name: '음악 감상', group: '취미',
    describe: 'You mentioned that you like listening to music. What kinds of music do you enjoy, and who are your favorite singers or musicians? Why do you like them?',
    habit: 'When and where do you usually listen to music? What devices do you use, and how does music fit into your daily routine?',
    past: 'Tell me how you first became interested in music. When was it, what kind of music was it, and how has your taste changed since then?',
    compare: 'How has the way people listen to music changed compared to the past? Talk about the devices and services people used then and now.' },
  { id: 'cooking', name: '요리하기', group: '취미',
    describe: 'You indicated that you enjoy cooking. What kinds of dishes do you like to make? Describe your kitchen and the tools you use most.',
    habit: 'Tell me about the steps you usually take when you cook a meal. How do you choose a recipe, where do you buy ingredients, and who do you cook for?',
    past: 'Tell me about a time when something went wrong while you were cooking. What happened, and how did you deal with it?',
    compare: 'Compare the food you cook now with the food you ate at home when you were a child. How have your cooking habits changed?' },
  { id: 'walking', name: '걷기', group: '운동',
    describe: 'You said that you enjoy walking. Describe a place where you like to walk. What does it look like, and what do you see along the way?',
    habit: 'Tell me about your walking routine. When do you usually walk, how long do you walk, and who do you walk with?',
    past: 'Tell me about a memorable walk you took. Where were you, what happened, and why do you remember it?',
    compare: 'Compare walking with another kind of exercise you know well. What are the strengths of each, and why do you prefer walking?' },
  { id: 'jogging', name: '조깅', group: '운동',
    describe: 'You indicated that you go jogging. Where do you usually jog? Describe the place and explain why you like jogging there.',
    habit: 'What do you do before, during, and after you jog? Tell me about your routine in as much detail as possible.',
    past: 'Tell me about a time when something unexpected happened while you were jogging. What happened, and how did you handle it?',
    compare: 'How has your jogging changed since you first started? Compare how you jogged then with how you jog now.' },
  { id: 'cycling', name: '자전거 타기', group: '운동',
    describe: 'You mentioned that you ride a bike. Describe your bike and a place where you like to ride it.',
    habit: 'Tell me about a typical bike ride. When do you go, where do you ride, and what do you take with you?',
    past: 'Tell me about the first time you learned how to ride a bike. Who taught you, what happened, and how did you feel?',
    compare: 'Compare the bike you rode as a child with the bike you ride now. What are the differences?' },
  { id: 'domestic', name: '국내 여행', group: '휴가와 여행',
    describe: 'You indicated that you like to travel within your country. Describe a place in your country that you enjoy visiting. What is it like, and what can people do there?',
    habit: 'What do you usually do to get ready for a trip? Tell me how you plan, pack, and travel.',
    past: 'Tell me about a domestic trip you remember well. Where did you go, who did you go with, and what happened?',
    compare: 'How has traveling within your country changed over the years? Talk about transportation, places to stay, or popular destinations.' },
  { id: 'overseas', name: '해외 여행', group: '휴가와 여행',
    describe: 'You said that you have traveled abroad. Describe a country or city you have visited. What were the people, the food, and the scenery like?',
    habit: 'What do you usually do when you travel overseas? How do you plan your schedule, and what kinds of places do you like to visit?',
    past: 'Tell me about an unexpected problem you had while traveling abroad. What happened, and how did you solve it?',
    compare: 'Compare your first trip abroad with a more recent one. How were your plans and experiences different?' },
]

export const UNEXPECTED: OpicTopic[] = [
  { id: 'weather', name: '날씨', group: '돌발',
    describe: 'Tell me about the weather in your country. What are the seasons like, and which season do you like the most?',
    habit: 'What do you usually do when the weather is bad, such as on a rainy or very hot day? How does the weather affect your plans?',
    past: 'Tell me about a time when the weather caused a problem for you. What happened, and how did you deal with it?',
    compare: 'How has the weather in your country changed compared to when you were young? What differences have you noticed?',
    issue: 'Many people are worried about extreme weather these days. What problems does it cause, and what do you think people should do about it?' },
  { id: 'technology', name: '기술', group: '돌발',
    describe: 'Tell me about a piece of technology you use every day. What is it, and how does it help you?',
    habit: 'How do you usually use the internet or your smartphone during the day? Tell me about your routine.',
    past: 'Tell me about a time when you had trouble with a device or a piece of technology. What happened, and how did you solve the problem?',
    compare: 'How has technology changed the way people work or study compared to ten years ago? Give some specific examples.',
    issue: 'Some people worry about the problems that new technology can cause. What concerns do people in your country have about technology, and what is your opinion?' },
  { id: 'recycling', name: '재활용', group: '돌발',
    describe: 'Tell me about how people recycle in your country. What kinds of items do they recycle, and how do they separate them?',
    habit: 'What do you usually do to recycle at home? Describe the steps you follow.',
    past: 'Tell me about a time when you learned something new about recycling or noticed a recycling problem. What happened?',
    compare: 'How has recycling in your country changed over the years? Compare the way people recycled in the past with the way they recycle now.',
    issue: 'Tell me about an environmental issue related to waste or recycling that people talk about in the news. Why is it important, and what should be done?' },
  { id: 'bank', name: '은행', group: '돌발',
    describe: 'Describe a bank in your area. What does it look like, and what services does it offer?',
    habit: 'What do you usually do when you go to a bank or use online banking? Explain the steps you take.',
    past: 'Tell me about a time when you had a problem at a bank or with a bank account. What happened, and how was it resolved?',
    compare: 'How have banking services changed compared to the past? Talk about the differences between visiting a bank then and banking now.',
    issue: 'What concerns do people have about banking or money these days, such as security or fees? Explain why people are worried.' },
  { id: 'geography', name: '지형', group: '돌발',
    describe: 'Tell me about the geography of your country. Are there many mountains, rivers, or beaches? Describe what the land looks like.',
    habit: 'What do people in your country usually do to enjoy nature, such as hiking in the mountains or going to the beach?',
    past: 'Tell me about a natural place you visited when you were young that you still remember. What did it look like, and what did you do there?',
    compare: 'How has the landscape around your city changed over the years? Talk about new buildings, roads, or parks.',
    issue: 'Some people are concerned about how new development affects nature. What issues have you heard about, and what is your opinion?' },
]

export const ROLEPLAYS: OpicRoleplay[] = [
  ...extraRoles.map(([id, name, ask, solve, experience]) => ({ id, name, ask, solve, experience })),
  { id: 'tickets', name: '공연 티켓',
    ask: "I'd like to give you a situation and ask you to act it out. You want to buy tickets for a concert. Call the ticket office and ask three or four questions to get the information you need.",
    solve: "I'm sorry, but there is a problem I need you to resolve. On the day of the concert, you realize that the tickets you bought are for the wrong date. Call the ticket office, explain the situation, and offer two or three alternatives to solve the problem.",
    experience: "That's the end of the situation. Have you ever had a problem with a reservation or a ticket? Tell me what happened and how you handled it." },
  { id: 'rental', name: '렌터카',
    ask: 'I would like you to act out a situation. You are planning to rent a car for a trip. Call the rental company and ask three or four questions about the car you want to rent.',
    solve: 'There is a problem. When you go to pick up the car, you find that it is damaged and does not work properly. Explain the problem to the staff and suggest two or three ways to solve it.',
    experience: "That's the end of the situation. Tell me about a time when you had trouble with a car or another kind of transportation. What happened, and how did you deal with it?" },
  { id: 'hotel', name: '호텔 예약',
    ask: 'Please act out this situation. You want to book a hotel room for a vacation. Call the hotel and ask three or four questions about the room and its services.',
    solve: 'Unfortunately, there is a problem. When you arrive at the hotel, the staff tells you that your reservation is not in the system. Explain the situation and suggest two or three alternatives.',
    experience: "That's the end of the situation. Tell me about a time when something went wrong while you were staying somewhere on a trip. What happened, and how did it end?" },
  { id: 'salon', name: '미용실',
    ask: 'I would like you to act out a situation. You want to get a haircut at a new hair salon. Call the salon and ask three or four questions to make an appointment.',
    solve: 'There is a problem. After your haircut, you find that the stylist cut your hair much shorter than you asked. Explain the problem to the manager and suggest two or three ways to fix it.',
    experience: "That's the end of the situation. Have you ever been unhappy with a service you received? Tell me what happened and what you did about it." },
  { id: 'party', name: '송별 파티',
    ask: 'Please act out this situation. Your team is planning a farewell party for a coworker who is leaving the company. Ask a colleague three or four questions about the party plans.',
    solve: 'There is a problem. On the day of the party, the restaurant you reserved calls to say that it has to close because of a power outage. Call your colleague, explain the situation, and suggest two or three alternatives.',
    experience: "That's the end of the situation. Tell me about a party or an event that you helped to organize. Did anything go wrong? Explain what happened." },
  { id: 'phone', name: '새 휴대폰',
    ask: 'I would like you to act out a situation. You want to buy a new smartphone. Go to an electronics store and ask the clerk three or four questions about the phone you are interested in.',
    solve: 'There is a problem. A few days after you buy the phone, the screen stops working. Call the store, explain the problem, and suggest two or three ways to solve it.',
    experience: "That's the end of the situation. Tell me about a time when something you bought did not work properly. What happened, and how did you resolve it?" },
]

export const LEVELS: { level: number; text: string }[] = [
  { level: 1, text: '아는 단어 몇 개로 겨우 말합니다' },
  { level: 2, text: '익숙한 주제를 짧은 문장으로 말합니다' },
  { level: 3, text: '일상 주제를 문장 몇 개로 이어 말합니다' },
  { level: 4, text: '익숙한 주제를 길게 이어 말하고 질문도 할 수 있습니다' },
  { level: 5, text: '경험과 의견을 자신 있게 설명합니다' },
  { level: 6, text: '낯선 주제와 문제 상황도 막힘없이 설명합니다' },
]

export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(list: T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length) % list.length]
}

export function clampLevel(level: number): number {
  return Math.min(6, Math.max(1, Math.round(level)))
}

export function adjustLevel(level: number, choice: Adjust): number {
  return clampLevel(level + (choice === 'easier' ? -1 : choice === 'harder' ? 1 : 0))
}

export function comboTypes(level: number): OpicType[] {
  return clampLevel(level) >= 5 ? ['describe', 'past', 'compare'] : ['describe', 'habit', 'past']
}

export function finalTypes(level: number): OpicType[] {
  return clampLevel(level) <= 2 ? ['describe', 'habit'] : ['compare', 'issue']
}

export type BankType = 'describe' | 'habit' | 'past' | 'compare' | 'issue'

export interface BankTopic {
  id: string
  name: string
  kind: 'survey' | 'unexpected'
  /** Survey option ids (survey.ts) that make this topic a survey topic */
  survey: string[]
  keywords?: string[]
  questions: Partial<Record<BankType, string[]>>
}

export interface BankRoleplay { id: string; name: string; keywords?: string[]; ask: string; solve: string; experience: string }

export interface OpicRef { section: string; text: string; topics: string[]; firstSeen: string }

export interface OpicBank {
  source: 'builtin' | 'private'
  topics: BankTopic[]
  roleplays: BankRoleplay[]
  refs: OpicRef[]
  syncedAt: string | null
}

const SURVEY_LINKS: Record<string, string[]> = {
  home: ['alone', 'friends', 'family', 'dorm', 'barracks'], movies: ['movies'], concerts: ['concert'], park: ['park'],
  cafe: ['cafe'], shopping: ['shopping'], music: ['music'], cooking: ['cooking'], walking: ['walking'],
  jogging: ['jogging'], cycling: ['cycling'], domestic: ['domestic'], overseas: ['overseas'],
}

function toBank(t: OpicTopic, kind: BankTopic['kind']): BankTopic {
  const questions: BankTopic['questions'] = { describe: [t.describe], habit: [t.habit], past: [t.past], compare: [t.compare] }
  if (t.issue) questions.issue = [t.issue]
  return { id: t.id, name: t.name, kind, survey: kind === 'survey' ? SURVEY_LINKS[t.id] ?? [] : [], questions }
}

export function validBank(x: unknown): x is Omit<OpicBank, 'source'> {
  if (!x || typeof x !== 'object') return false
  const b = x as Record<string, unknown>
  const str = (v: unknown) => typeof v === 'string' && v.length > 0
  const list = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(str)
  if (!Array.isArray(b.topics) || !Array.isArray(b.roleplays) || !Array.isArray(b.refs)) return false
  const topicsOk = b.topics.every(t => t && str(t.id) && str(t.name) && (t.kind === 'survey' || t.kind === 'unexpected') && Array.isArray(t.survey) &&
    t.questions && ['describe', 'habit', 'past', 'compare'].every(k => list(t.questions[k])) && (t.questions.issue === undefined || list(t.questions.issue)))
  const rolesOk = b.roleplays.every(r => r && str(r.id) && str(r.name) && str(r.ask) && str(r.solve) && str(r.experience))
  const refsOk = b.refs.every(r => r && typeof r.text === 'string' && Array.isArray(r.topics))
  return topicsOk && rolesOk && refsOk && b.topics.some(t => t.kind === 'unexpected') && b.roleplays.length > 0
}

/** Survey topics that match the survey answers: background, residence and activities. */
export function surveyTopics(bank: OpicBank, picks: string[]): BankTopic[] {
  const written = bank.topics.filter(t => t.kind === 'survey' && t.survey.some(id => picks.includes(id)))
  const covered = new Set(bank.topics.filter(t => t.kind === 'survey').flatMap(t => t.survey))
  const general = picks.filter(id => !covered.has(id)).map(pickTopic).filter((x): x is BankTopic => x !== null)
  return [...written, ...general]
}

/** English phrases for survey activities, used for general questions when no written topic covers a pick. */
const ACTIVITY_EN: Record<string, string> = {
  movies: 'watching movies', performance: 'going to see plays and performances', concert: 'going to concerts', museum: 'visiting museums',
  park: 'going to parks', beach: 'going to the beach', camping: 'going camping', 'sports-watch': 'watching sports games',
  shopping: 'going shopping', tv: 'watching TV', reality: 'watching reality shows', 'cooking-show': 'watching cooking shows',
  news: 'keeping up with the news', games: 'playing games', sns: 'posting on social media', texting: 'texting with your friends',
  bar: 'going to bars', cafe: 'going to cafes', billiards: 'playing pool', club: 'going to clubs', volunteer: 'doing volunteer work',
  drive: 'going for drives', 'home-improve': 'fixing up and decorating your home', 'job-search': 'looking for a job',
  'test-prep': 'taking test prep classes', music: 'listening to music', instrument: 'playing a musical instrument',
  singing: 'singing', dance: 'dancing', writing: 'writing', drawing: 'drawing', photo: 'taking photos', cooking: 'cooking',
  reading: 'reading', newspaper: 'reading the newspaper', 'travel-blogs': 'reading travel magazines and blogs',
  'reading-kids': 'reading books to children', pets: 'taking care of your pet', stocks: 'investing in stocks', walking: 'walking',
  jogging: 'jogging', hiking: 'hiking', gym: 'working out at the gym', yoga: 'doing yoga', swimming: 'swimming', cycling: 'riding a bike',
  soccer: 'playing soccer', basketball: 'playing basketball', baseball: 'playing baseball', volleyball: 'playing volleyball',
  badminton: 'playing badminton', 'table-tennis': 'playing table tennis', tennis: 'playing tennis', golf: 'playing golf',
  hockey: 'playing hockey', football: 'playing American football', cricket: 'playing cricket', ski: 'skiing or snowboarding',
  skating: 'ice skating', fishing: 'going fishing', taekwondo: 'doing taekwondo', class: 'taking exercise classes',
  'biz-domestic': 'taking business trips in your country', 'biz-overseas': 'taking business trips abroad',
  staycation: 'spending your vacation at home', domestic: 'traveling in your country', overseas: 'traveling abroad',
}

/** General questions for a survey pick that no written topic covers. */
export function pickTopic(id: string): BankTopic | null {
  const en = ACTIVITY_EN[id]
  const option = ACTIVITIES.flatMap(g => g.options).find(o => o.id === id)
  if (!en || !option) return null
  return { id: 'pick:' + id, name: option.name, kind: 'survey', survey: [id], questions: {
    describe: [`You indicated in the survey that you spend time ${en}. What do you like about it? Describe the place where you usually do it in as much detail as you can.`],
    habit: [`Tell me about your usual routine when it comes to ${en}. When do you do it, who do you do it with, and what do you do from start to finish?`],
    past: [`When did you first start ${en}? Tell me how you got into it and how you felt at the beginning.`,
      `Tell me about a memorable experience you had while ${en}. What happened, who were you with, and why do you still remember it?`],
    compare: [`How has ${en} changed for you over the years? Compare what it was like when you started with what it is like now.`],
  } }
}

function scenarios(routine: string, incident: string, contrast: string): BankTopic['questions'] {
  return {
    describe: [`Picture the setting where you would ${routine}. What would someone notice there? Describe the scene in detail.`],
    habit: [`How do you usually ${routine}? Walk me through the steps and explain what you pay attention to.`],
    past: [`Tell me about a time when ${incident}. If this has never happened to you, describe a similar experience. What happened next?`],
    compare: [`Compare ${contrast}. What is the biggest difference for you? Give an example.`],
  }
}

function combine(a: BankTopic, b: BankTopic): BankTopic {
  const questions = { ...a.questions }
  for (const k of Object.keys(b.questions) as BankType[]) {
    questions[k] = [...new Set([...(questions[k] ?? []), ...b.questions[k]])]
  }
  return { ...a, questions }
}

function activityTopics(): BankTopic[] {
  const written = SURVEY.map(t => toBank(t, 'survey'))
  return ACTIVITIES.flatMap(g => g.options).filter(o => o.id !== 'no-sport').map(({ id }) => {
    const base = written.find(t => t.survey.includes(id)) ?? pickTopic(id)!
    if (id === 'concert') base.name = '콘서트 보기'
    const [routine, incident, contrast] = situations[id]
    return combine(base, { ...base, questions: scenarios(routine, incident, contrast) })
  })
}

const profileTopics: BankTopic[] = backgrounds.map(([id, name, context, routine, incident, contrast]) => {
  const questions = scenarios(routine, incident, contrast)
  questions.describe!.push(`Think about your experience with ${context}. Describe a place or a person that stands out and explain why.`)
  return { id: 'profile-' + id, name, kind: 'survey', survey: [id], questions }
})

export function surveySelections(a: SurveyAnswers): string[] {
  return [...new Set([a.job, a.student === 'yes' ? 'yes' : '', a.course, a.residence, ...a.activities].filter(id => id && !['none', 'none5', 'no-sport'].includes(id)))]
}

const extraUnexpected: BankTopic[] = surprises.map(([id, name, place, routine, incident, contrast, issue]) => ({
  id: 'extra-' + id, name, kind: 'unexpected', survey: [],
  questions: { ...scenarios(routine, incident, contrast), describe: [`Describe ${place}. What details would help someone picture it?`], issue: [issue] },
}))

const unexpectedTopics = [...UNEXPECTED.map(t => toBank(t, 'unexpected')), ...extraUnexpected].map(topic => {
  const [describe, habit, past, compare, issue] = alternatives[topic.id]
  return combine(topic, { ...topic, questions: { describe: [describe], habit: [habit], past: [past], compare: [compare], issue: [issue] } })
})

export const BUILTIN_BANK: OpicBank = {
  source: 'builtin',
  topics: [toBank(HOME, 'survey'), ...activityTopics(), ...profileTopics, ...unexpectedTopics],
  roleplays: ROLEPLAYS,
  refs: [],
  syncedAt: null,
}


// Supplement signed-in users in memory only. Keep private ids and references.
export function supplementBank(bank: OpicBank): OpicBank {
  const topics = new Map(bank.topics.map(t => [t.id, t]))
  for (const t of BUILTIN_BANK.topics) {
    const old = topics.get(t.id)
    if (!old) topics.set(t.id, t)
    else if (old.kind === t.kind) topics.set(t.id, combine(old, t))
  }
  const roles = new Map(BUILTIN_BANK.roleplays.map(r => [r.id, r]))
  for (const r of bank.roleplays) roles.set(r.id, r)
  return { ...bank, topics: [...topics.values()], roleplays: [...roles.values()] }
}

/** Reports that mention a topic or roleplay. Roleplay ids carry an rp: prefix. */
export function refsFor(bank: OpicBank, id: string): OpicRef[] {
  return bank.refs.filter(r => r.topics.includes(id))
}

// Topics that test takers report more often come up more often.
function weighted<T extends { id: string }>(bank: OpicBank, list: T[], rand: () => number, prefix = ''): T {
  const weights = list.map(t => 1 + refsFor(bank, prefix + t.id).length)
  let n = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < list.length; i++) if ((n -= weights[i]) < 0) return list[i]
  return list[list.length - 1]
}

/** 롤플레이 한 세트의 11, 12, 13번 문항 */
export function roleplayItems(role: BankRoleplay): OpicItem[] {
  return (['ask', 'solve', 'experience'] as const).map((type, i) => ({ no: 11 + i, type, topic: role.name, topicId: 'rp:' + role.id, text: role[type] }))
}

/** 롤플레이 세트 하나를 고릅니다. 응시 후기가 많은 세트가 더 자주 나옵니다. */
export function pickRoleplay(bank: OpicBank, rand: () => number): BankRoleplay {
  return weighted(bank, bank.roleplays, rand, 'rp:')
}

function combo(topic: BankTopic, types: OpicType[], start: number, rand: () => number): OpicItem[] {
  return types.map((type, i) => {
    const qs = topic.questions[type as BankType] ?? []
    return { no: start + i, type, topic: topic.name, topicId: topic.id, text: qs[Math.floor(rand() * qs.length) % qs.length] }
  })
}

const has = (t: BankTopic, types: OpicType[]) => types.every(k => (t.questions[k as BankType] ?? []).length > 0)

export type Mix = 'balanced' | 'shuffle' | 'intensive'
export interface MockOptions { mix?: Mix; focus?: string; recent?: string[] }

// These are practice presets, not estimated frequencies on the official test.
export function surpriseStarts(mix: Mix, rand: () => number): number[] {
  if (mix === 'balanced') return [pick([5, 8], rand)]
  const position = pick([2, 5, 8], rand)
  if (mix === 'intensive') return [2, 5, 8].filter(n => n !== position)
  return [position]
}

function freshChoice(bank: OpicBank, pool: BankTopic[], used: Set<string>, recent: string[], rand: () => number) {
  const available = pool.filter(t => !used.has(t.id) && !used.has('name:' + t.name))
  const newTopics = available.filter(t => !recent.includes(t.id))
  return weighted(bank, newTopics.length ? newTopics : available, rand)
}

function remember(used: Set<string>, t: BankTopic) {
  used.add(t.id)
  used.add('name:' + t.name)
}

function chooseCombo(bank: OpicBank, picks: string[], types: OpicType[], used: Set<string>, surprise: boolean, options: MockOptions, rand: () => number) {
  const eligible = (t: BankTopic) => has(t, types) && !used.has(t.id) && !used.has('name:' + t.name)
  const survey = surveyTopics(bank, picks).filter(t => eligible(t) && !t.survey.some(id => used.has('survey:' + id)))
  const unexpected = bank.topics.filter(t => t.kind === 'unexpected' && eligible(t))
  const focus = survey.find(t => t.id === options.focus)
  const pool = surprise || !survey.length ? unexpected : survey
  const fallback = BUILTIN_BANK.topics.filter(t => t.kind === 'unexpected' && eligible(t))
  const topic = (!surprise && focus) || freshChoice(bank, pool.length ? pool : fallback, used, options.recent ?? [], rand)
  remember(used, topic)
  if (topic.kind === 'survey') for (const id of topic.survey) used.add('survey:' + id)
  return topic
}

export function firstSession(bank: OpicBank, picks: string[], level: number, rand: () => number, options: MockOptions = {}): OpicItem[] {
  const types = comboTypes(level)
  const starts = surpriseStarts(options.mix ?? 'balanced', rand)
  const used = new Set<string>()
  const a = chooseCombo(bank, picks, types, used, starts.includes(2), options, rand)
  const b = chooseCombo(bank, picks, types, used, starts.includes(5), options, rand)
  return [{ no: 1, type: 'intro', topic: '자기소개', topicId: 'intro', text: INTRO }, ...combo(a, types, 2, rand), ...combo(b, types, 5, rand)]
}

export function secondSession(bank: OpicBank, picks: string[], first: OpicItem[], level: number, rand: () => number, options: MockOptions = {}): OpicItem[] {
  const used = new Set(first.flatMap(x => [x.topicId, 'name:' + x.topic]))
  for (const t of bank.topics) {
    if (t.kind === 'survey' && used.has(t.id)) for (const id of t.survey) used.add('survey:' + id)
  }
  const surprises = first.filter(x => (x.no === 2 || x.no === 5) &&
    (bank.topics.find(t => t.id === x.topicId) ?? BUILTIN_BANK.topics.find(t => t.id === x.topicId))?.kind === 'unexpected').length
  const third = chooseCombo(bank, picks, comboTypes(level), used, surprises < (options.mix === 'intensive' ? 2 : 1), options, rand)
  const roles = bank.roleplays.filter(r => !options.recent?.includes('rp:' + r.id))
  const roleplay = roleplayItems(pickRoleplay(roles.length ? { ...bank, roleplays: roles } : bank, rand))
  const finals = finalTypes(level)
  const last = chooseCombo(bank, picks, finals, used, true, options, rand)
  return [...combo(third, comboTypes(level), 8, rand), ...roleplay, ...combo(last, finals, 14, rand)]
}
