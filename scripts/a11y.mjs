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
  for (const width of [390, 1280]) {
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
    await page.addScriptTag({ path: axe })
    async function check(label) {
      await page.evaluate(() => document.fonts.ready)
      const issues = await page.evaluate(async () => (await window.axe.run()).violations.map(v =>
        [v.id, v.nodes.map(n => [n.target.join(' '), n.failureSummary])]))
      console.log(width, label, JSON.stringify(issues))
      if (issues.length) process.exitCode = 1
    }
    for (const label of ['홈', '학습', '카드 목록', '통계', '저장 상태', '말하기']) {
      await page.locator(label === '저장 상태' ? '.status-btn' : 'nav button').getByText(label, { exact: true }).click()
      await check(label)
    }
    await page.locator('input[type=password]').fill('mock')
    await page.getByRole('button', { name: '열기', exact: true }).click()
    await page.getByText('마이크 및 음성 인식 테스트', { exact: true }).waitFor()
    await check('말하기 목록')
    await page.close()
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
