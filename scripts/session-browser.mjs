// 네트워크와 계정은 가짜로 두고 실제 브라우저의 저장소와 탭 잠금을 검사합니다.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { chromium } from 'playwright-core'
import ts from 'typescript'

const input = readFileSync(new URL('../src/lib/session.ts',import.meta.url),'utf8')
const body = ts.transpile(input,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || '/usr/bin/google-chrome'})
try {
  const ctx = await browser.newContext()
  let lost = false, disconnected = false, exchanges = 0, clock = Math.floor(Date.now()/1000)
  const sessions = new Map()
  const issue = () => randomBytes(32).toString('hex')
  await ctx.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url())
    if (url.hostname !== 'test.invalid') return route.abort()
    if (url.pathname === '/session.js') return route.fulfill({contentType:'text/javascript',body})
    if (req.isNavigationRequest()) return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title>'})
    const auth = req.headers().authorization?.slice(7)
    const send = data => route.fulfill({json:{data}})
    const reject = () => route.fulfill({status:401})
    if (url.pathname.endsWith('/exchange')) {
      exchanges++
      const s = {userId:auth,expires:clock+2592000,accessUntil:clock+900,accessToken:'pa_'+issue(),refreshToken:'pr_'+issue()}
      sessions.set(s.refreshToken,s)
      return send(s)
    }
    if (url.pathname === '/record') {
      const user = [...sessions.values()].find(s => s.accessToken===auth)
      return user ? send(user.userId) : reject()
    }
    if (disconnected) return route.abort()
    const s = sessions.get(auth)
    if (!s) return reject()
    sessions.delete(auth)
    if (url.pathname.endsWith('/logout')) return route.fulfill({status:204})
    s.refreshToken=req.postDataJSON().nextToken
    sessions.set(s.refreshToken,s)
    s.accessToken='pa_'+issue()
    if (lost) { lost=false; return route.abort() }
    return send({...s,refreshToken:undefined})
  })
  async function tab() {
    const p = await ctx.newPage()
    await p.goto('https://test.invalid/')
    await p.evaluate(async () => {
      window.session = (await import('/session.js')).createSession(location.origin)
      window.read = async () => (await (await session.request(window.original,location.origin+'/record',{},fetch)).json()).data
    })
    return p
  }
  const a = await tab()
  await a.evaluate(async () => {await session.exchange('first',()=>true); window.original=session.peek('first').accessToken})
  const b = await tab()
  assert.equal(await b.evaluate(()=>session.restore()),'first')
  assert.equal(await a.evaluate(()=>read()),'first')
  assert.equal(await a.evaluate(()=>read()),'first')
  await a.close()
  await b.close()
  const c = await tab(), d = await tab()
  lost=true
  await assert.rejects(c.evaluate(()=>session.restore()))
  assert.deepEqual(await Promise.all([c,d].map(p=>p.evaluate(()=>session.restore()))),['first','first'])
  assert.equal(exchanges,1)
  await c.evaluate(()=>{window.original=session.peek('first').accessToken})
  await d.evaluate(async()=>{await session.exchange('second',()=>true)})
  await assert.rejects(c.evaluate(()=>read()))
  assert.equal(await c.evaluate(()=>session.restore()),'second')
  assert.equal(sessions.size,1)
  disconnected=true
  await d.evaluate(()=>session.logout())
  assert.equal(await c.evaluate(()=>session.restore()),null)
  disconnected=false
  assert.equal(await c.evaluate(()=>session.restore()),null)
  assert.equal(sessions.size,0)
  await d.evaluate(async()=>{await session.exchange('third',()=>true);const old=Date.now(); Date.now=()=>old+2592001000})
  assert.equal(await d.evaluate(()=>session.restore()),null)
  assert.equal(await c.evaluate(()=>session.signal()),'off')
  console.log('탭 복원, 재시도, 계정 격리, 오프라인 로그아웃, 만료 통과')
} finally { await browser.close() }
