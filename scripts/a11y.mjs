import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const server = await preview({ preview: { host: '127.0.0.1', port: 0, proxy: {} } })
const origin = new URL(server.resolvedUrls.local[0]).origin
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ||
    ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => existsSync(p)) })
  for (const width of [390, 1280]) for (const dark of [false, true]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(7000)
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/v1/certdeck/unlock') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': origin } })
      if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort()
      return route.continue()
    })
    await page.goto(origin)
    await page.locator('.loading-panel').waitFor({ state: 'hidden' })
    if (dark) {
      await page.getByRole('button', { name: '다크 모드 전환' }).click()
      await page.getByRole('button', { name: '라이트 모드 전환' }).waitFor()
    }
    await page.addScriptTag({ path: axe })
    async function check(label) {
      await page.evaluate(() => document.fonts.ready)
      const issues = await page.evaluate(async () => (await window.axe.run()).violations.map(v =>
        [v.id, v.nodes.map(n => [n.target.join(' '), n.failureSummary])]))
      console.log(width, dark ? 'dark' : 'light', label, JSON.stringify(issues))
      if (issues.length) process.exitCode = 1
    }
    const clickButton = name => page.getByRole('button', { name, exact: true }).click()
    await clickButton('한국사')
    await check('한국사 홈')
    await page.locator('.cat-card').filter({ hasText: '고려' }).click()
    await page.getByText('선택한 39문항 풀기').waitFor()
    await page.getByLabel('학습 유형').selectOption('왕')
    await page.getByText('선택한 13문항 풀기').waitFor()
    await page.locator('.library-item .history-detail summary').first().click()
    await page.getByText('주제별 연표 보기').click()
    await page.getByLabel('연표 주제').selectOption({label:'고려의 대외 관계와 정변'})
    await page.locator('.history-steps').getByText('귀주 대첩').waitFor()
    await check('고려 왕 비교')
    await page.getByText('주제별 연표 보기').click()
    await clickButton('조건 지우기')
    await page.getByLabel('한국사 검색').fill('달성공원')
    await page.getByText('선택한 1문항 풀기').waitFor()
    await page.getByLabel('반복 주제만').check()
    await clickButton('선택한 1문항 풀기')
    await page.locator('h1 .history-term').filter({hasText:'달성공원'}).waitFor()
    if (await page.locator('.history-quiz [role=status] strong').count()) throw new Error('정답이 먼저 표시됩니다.')
    await check('한국사 문제')
    const options = page.locator('.quiz-options button')
    if (await options.count() !== 5) throw new Error('보기 수 오류')
    await options.filter({ hasNotText: '대한광복회' }).first().click()
    await page.locator('.history-quiz [role=status] p').filter({hasText:/틀렸어요.*대한광복회/}).waitFor()
    if (await page.locator('.quiz-options button:enabled').count()) throw new Error('중복 응답 가능')
    await page.getByText('앞뒤 사건 보기').click()
    await page.locator('.history-steps').getByText('1915년').waitFor()
    await check('한국사 오답 비교')
    await clickButton('결과 보기')
    await clickButton('오답 1개 다시 풀기')
    await options.filter({ hasText: '대한광복회' }).click()
    await page.locator('.history-quiz [role=status] p').filter({hasText:/맞혔어요.*대한광복회/}).waitFor()
    await clickButton('결과 보기')
    await page.getByText('1문항 중 1문항을 맞혔어요.').waitFor()
    await check('한국사 재도전 결과')
    await page.locator('nav button').getByText('홈', { exact: true }).click()
    await clickButton('AICE 파이썬')
    for (const label of ['홈', '학습', '카드 목록', '통계', '저장 상태', '말하기']) {
      // 저장 상태 버튼 이름은 로그인 상태에 따라 로그인, 계정, 다시 연결 필요로 바뀝니다.
      if (label === '저장 상태') await page.locator('.status-btn').click()
      else await page.locator('nav button').getByText(label, { exact: true }).click()
      await check(label)
    }
    await page.locator('input[type=password]').fill('mock')
    await page.getByRole('button', { name: '열기', exact: true }).click()
    await page.getByText('마이크 및 음성 인식 테스트', { exact: true }).waitFor()
    await check('말하기 목록')
    await page.getByText('복사해 둔 OPIc 돌아보기 복구',{exact:true}).click()
    await page.getByLabel('돌아보기 내용',{exact:true}).fill('OPIc 모의고사 돌아보기\n난이도 6단계, 재조정 후 6단계. 15문항까지 진행했습니다.\n예상 등급\nIM1 ~ IM2 인식한 답변 기준\nQ1 test phrase')
    await clickButton('결과 복구')
    await page.getByText('결과를 복구했어요.',{exact:false}).waitFor()
    await clickButton('답변 보기')
    await page.getByRole('region',{name:'보관한 OPIc 돌아보기'}).getByText('test phrase',{exact:false}).waitFor()
    const stored=await page.evaluate(()=>localStorage.getItem('certdeck:speaking-results:v1'))
    if(stored.includes('test phrase')||!stored.includes('recovered-'))throw new Error('복구 요약에 인식문이 들어갔습니다.')
    await check('OPIc 돌아보기 텍스트 복구')
    await clickButton('닫기')
    await page.locator('.sp-history').getByRole('button',{name:/기록 삭제$/}).click()
    await check('말하기 기록 삭제 확인')
    await page.locator('.sp-history').getByRole('button',{name:'삭제 확인',exact:true}).click()
    await page.getByText('아직 저장한 결과가 없어요.',{exact:false}).waitFor()
    await page.getByText('복사해 둔 OPIc 돌아보기 복구',{exact:true}).click()
    await page.locator('section').filter({ has: page.getByRole('heading', { name: 'TOEIC Speaking', exact: true }) }).getByRole('button', { name: '시작', exact: true }).click()
    for (const number of [5, 6]) {
      const choice = page.getByRole('radio', { name: new RegExp('모의고사 ' + number + '회') })
      await choice.check()
      if (!await choice.isChecked()) throw new Error(number + '회 선택 실패')
    }
    await check('TOEIC 설정')
    const button = name => page.getByRole('button', { name, exact: true })
    const openPractice = name => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) }).getByRole('button', { name: '시작', exact: true }).click()
    await button('말하기 모의고사 목록').click()
    await openPractice('OPIc 유형별 말하기')
    await page.getByRole('combobox', { name: '질문 유형' }).selectOption('compare')
    await page.getByLabel('질문을 음성으로 듣기').uncheck()
    await check('유형별 말하기')
    await button('연습 시작').click()
    for (let i = 0; i < 3; i++) {
      await page.locator('.ex-steps .now').filter({ hasText: String(i + 1) }).waitFor()
      await button('Next').click()
    }
    await page.getByText('답변 돌아보기', { exact: true }).waitFor()
    if (await page.locator('.sp-review-item').count() !== 3) throw new Error('연습 결과 개수 오류')
    await check('유형별 돌아보기')
    await button('말하기 모의고사 목록').click()
    await openPractice('OPIc')
    await button('설문 시작').click()
    for (const part of ['job', 'student', 'course', 'residence']) await page.locator('input[name=opic-' + part + ']').first().check()
    for (const [i, count] of [5, 4, 2, 1].entries()) {
      for (let j = 0; j < count; j++) await page.locator('.sp-grid').nth(i).getByRole('checkbox').nth(j).check()
    }
    await button('다음').click()
    await page.locator('input[name=opic-mix]').last().check()
    await page.getByRole('combobox', { name: '집중할 서베이 주제' }).selectOption('profile-owner')
    await check('돌발 설정')
    if (width === 390 && !dark) {
      // Only use the isolated local preview. No microphone, recognition or real unlock.
      await page.locator('input[name=opic-level]').nth(4).check()
      await button('다음').click()
      for (const box of await page.getByRole('checkbox').all()) {
        if (await box.isChecked()) await box.uncheck()
      }
      await button('시작').click()
      for (let no = 1; no <= 15; no++) {
        if (no === 8) await button('어려운 질문').click()
        await page.locator('.ex-steps .now').filter({ hasText: new RegExp('^' + no + '$') }).waitFor()
        await button('Next').click()
      }
      await page.getByRole('heading', { name: 'OPIc 모의고사 돌아보기' }).waitFor()
      const headers = page.locator('.sp-review-item header')
      if (await headers.count() !== 15 || await headers.filter({ hasText: '사업 운영' }).count() !== 3 ||
        await headers.getByText('돌발', { exact: true }).count() !== 6) throw new Error('OPIc 출제 구성 오류')
    }
    await page.close()
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
