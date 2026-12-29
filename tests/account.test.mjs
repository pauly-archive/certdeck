import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
class MemoryStorage {
  data = new Map()
  getItem(k) { return this.data.get(k) ?? null }
  setItem(k, v) { this.data.set(k, String(v)) }
  removeItem(k) { this.data.delete(k) }
  clear() { this.data.clear() }
}
Object.defineProperty(globalThis,'localStorage',{value:new MemoryStorage(),configurable:true})
Object.defineProperty(globalThis,'sessionStorage',{value:new MemoryStorage(),configurable:true})
globalThis.window = new EventTarget()
const { connect, disconnect, syncNow, getCloud, reloadAccount, importGuest, withdraw } = await import('../src/lib/sync.ts')
const { owner, selectOwner, saveProgress, records, readProgress } = await import('../src/lib/scope.ts')
const token = id => 'x.'+Buffer.from(JSON.stringify({name:id,sub:id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.x'
const sample = id => ({answers:[{cardId:id,known:true,at:'2026-12-20T10:00:00Z'}],settings:{dark:false,shuffle:true}})
function fake(){
 const data=new Map(),calls=[]
 const f=async (u,i={})=>{
  const h=new Headers(i.headers),t=h.get('Authorization').split(' ')[1],id=JSON.parse(Buffer.from(t.split('.')[1],'base64url').toString()).sub,m=i.method??'GET'
  calls.push({id,m,u:String(u)})
  if(String(u).endsWith('/me'))return Response.json({data:{userId:id}})
  const r=data.get(id)
  if(m==='GET')return r?Response.json({data:r}):new Response(null,{status:404})
  if(m==='DELETE'){data.delete(id);return new Response(null,{status:204})}
  if(r?h.get('If-Match')!=='"'+r.version+'"':h.get('If-None-Match')!=='*')return new Response(null,{status:409})
  const next={version:(r?.version??0)+1,value:JSON.parse(i.body)}
  data.set(id,next);return Response.json({data:{version:next.version}})
 }
 return {data,calls,f}
}
beforeEach(()=>{disconnect();localStorage.clear();sessionStorage.clear();reloadAccount()})
test('기존 비로그인 기록을 보존하고 계정별 기록을 복원합니다',async()=>{
 const s=fake();saveProgress(sample(1));await connect(token('a'),s.f);assert.deepEqual(records(),{});assert.equal(s.data.size,0)
 saveProgress(sample(2));await syncNow(s.f);assert.deepEqual(s.data.get('a').value.data.progress,sample(2))
 await connect(token('b'),s.f);assert.deepEqual(records(),{});disconnect();assert.deepEqual(records().progress,sample(1))
 await connect(token('a'),s.f);assert.deepEqual(records().progress,sample(2))
})
test('사용자가 선택한 기존 기록만 복사하고 원본은 남깁니다',async()=>{
 const s=fake();saveProgress(sample(1));await connect(token('a'),s.f)
 const prev=globalThis.fetch;globalThis.fetch=s.f
 try{await importGuest()}finally{globalThis.fetch=prev}
 assert.deepEqual(records(null).progress,sample(1));assert.deepEqual(s.data.get('a').value.data.progress,sample(1))
})
test('다른 탭에서 계정이 바뀌면 이전 토큰을 쓰지 않습니다',async()=>{
 const s=fake();await connect(token('a'),s.f);saveProgress(sample(2));await syncNow(s.f)
 const count=s.calls.length;selectOwner('b');saveProgress(sample(3));await syncNow(s.f);reloadAccount();await syncNow(s.f)
 assert.equal(s.calls.length,count);assert.deepEqual(s.data.get('a').value.data.progress,sample(2))
})
test('동시 변경 충돌 및 서버 장애 때 기존 기록을 보존합니다',async()=>{
 const s=fake();await connect(token('a'),s.f);saveProgress(sample(1));await syncNow(s.f)
 saveProgress(sample(2));s.data.set('a',{version:9,value:{data:{progress:sample(3)}}});await syncNow(s.f)
 assert.equal(getCloud().status,'conflict');assert.deepEqual(records().progress,sample(2))
 await syncNow(async()=>{throw Error('offline')});assert.deepEqual(records().progress,sample(2))
})
test('기록 삭제는 CertDeck 프로젝트만 요청합니다',async()=>{
 const s=fake();await connect(token('a'),s.f);saveProgress(sample(2));await syncNow(s.f);await withdraw({clearLocal:true},s.f)
 assert.ok(s.calls.some(x=>x.m==="DELETE" && x.u.endsWith("/records/speaking-v1")));assert.equal(owner(),null);assert.equal(s.data.size,0);assert.match(s.calls.at(-1).u,/projects\/certdeck\/records\/data$/)
})
test('새 탭에서도 계정 선택을 유지하고 토큰이 없으면 서버에 쓰지 않습니다',async()=>{
 const s=fake();await connect(token('a'),s.f);saveProgress(sample(2));await syncNow(s.f);const count=s.calls.length
 sessionStorage.clear();reloadAccount()
 assert.equal(owner(),'a');assert.deepEqual(records().progress,sample(2))
 saveProgress(sample(3));await syncNow(s.f);assert.equal(s.calls.length,count);assert.deepEqual(readProgress('a'),sample(3))
})
test('다른 탭이 먼저 첫 기록을 만들면 덮어쓰지 않고 충돌로 멈춥니다',async()=>{
 const s=fake();await connect(token('a'),s.f)
 const other={version:1,value:{data:{progress:sample(5)}}};s.data.set('a',other)
 saveProgress(sample(2));await syncNow(s.f)
 assert.equal(getCloud().status,'conflict');assert.deepEqual(s.data.get('a'),other);assert.deepEqual(records().progress,sample(2))
})
test('로그아웃 뒤 기록은 게스트에만 저장하고 계정 기록과 서버는 그대로 둡니다',async()=>{
 const s=fake();await connect(token('a'),s.f);saveProgress(sample(2));await syncNow(s.f);const count=s.calls.length,saved=JSON.stringify(s.data.get('a'))
 disconnect();assert.equal(owner(),null);saveProgress(sample(4));await syncNow(s.f)
 assert.deepEqual(records(null).progress,sample(4));assert.deepEqual(readProgress('a'),sample(2));assert.equal(s.calls.length,count);assert.equal(JSON.stringify(s.data.get('a')),saved)
})
test('선택하지 않은 말하기 결과는 일반 계정 저장에 포함되지 않습니다',async()=>{
 const s=fake();await connect(token('a'),s.f)
 const {recordPrefix}=await import('../src/lib/scope.ts')
 localStorage.setItem(recordPrefix()+'speaking-results:v1',JSON.stringify([{test:'toeic',id:'sample-hidden',at:'2026-12-01',setId:'id',title:'title',total:1,max:3,rated:1}]))
 saveProgress(sample(3));await syncNow(s.f)
 assert.ok(!JSON.stringify(s.data.get('a')).includes('sample-hidden'))
 assert.ok(!s.calls.some(x=>x.u.endsWith('/records/speaking-v1')))
})
