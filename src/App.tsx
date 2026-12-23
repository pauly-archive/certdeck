import { useEffect, useRef, useState } from 'react'
import { api } from './lib/api'
import type { State, Card, Settings } from './model'
import { OWNER_KEY, REPLACE, owner, progressKey } from './lib/scope'
import { startAutoSync } from './lib/sync'
import Cloud from './components/Cloud'
import { Icon } from './components/Icon'
import Home from './components/Home'
import Study from './views/Study'
import Library from './views/Library'
import Stats from './views/Stats'
import Speaking from './views/Speaking'
import type { SpeakingTest } from './views/Speaking'
import './index.css'
const tabs = [['home','홈'],['book','학습'],['cards','카드 목록'],['chart','통계'],['mic','말하기']]
async function request(path:string,method='GET',data?:unknown){
 const response = await api(path,{method, headers:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)})
 if(!response.ok) throw new Error('기록을 불러오거나 저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
 return response
}
export default function App(){
 const [state,setState]=useState<State|null>(null),[tab,setTab]=useState(0),[message,notify]=useState('')
 const [fail,setFail]=useState(false),[deck,setDeck]=useState<Card[]>([]),[round,setRound]=useState(0)
 const [category,setCategory]=useState('전체'),[speakTest,setSpeakTest]=useState<SpeakingTest|null>(null)
 const stateRequest = useRef(0)
 const activeScope = useRef(owner())
 async function refreshState() {
   const version = ++stateRequest.current, scope = owner()
   const next: State = await (await request('state')).json()
   if (version === stateRequest.current && scope === owner()) setState(next)
 }
 async function load(){setFail(false);try{await refreshState()}catch{setFail(true)}}
 useEffect(() => {
   function resetScope() {
     if (activeScope.current !== owner()) { activeScope.current=owner();stateRequest.current++;setState(null);setDeck([]);setRound(k=>k+1);setTab(0) }
     void load()
   }
   function syncProgress(event: StorageEvent) {
     if (event.storageArea === localStorage && (event.key === OWNER_KEY || event.key === null)) resetScope()
     else if (event.storageArea === localStorage && event.key === progressKey()) void load()
   }
   if (import.meta.env.MODE === 'pages') {
     window.addEventListener('storage', syncProgress)
     window.addEventListener(REPLACE, resetScope)
     const stop = startAutoSync()
     void load()
     return () => { stop(); window.removeEventListener('storage', syncProgress); window.removeEventListener(REPLACE, resetScope) }
   }
   void load()
 }, [])
 useEffect(()=>{document.documentElement.dataset.theme=state?.settings.dark?'dark':'light'},[state?.settings.dark])
 useEffect(()=>{if(!message)return; const t=window.setTimeout(()=>notify(''),4500);return ()=>clearTimeout(t)},[message])
 useEffect(()=>{window.scrollTo({top:0})},[tab,round])
 function begin(list:Card[]){
   if(!list.length){notify('복습할 카드가 아직 없어요. 전체 학습을 먼저 시작해 보세요.');return}
   const arr=list.slice();if(state?.settings.shuffle)for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
   setDeck(arr);setRound(k=>k+1);setTab(1)
 }
 async function onAnswer(id:number,known:boolean){await request('answers','POST',{cardId:id,known});await refreshState()}
 async function settings(s:Settings){await request('settings','PUT',s);await refreshState()}
 async function reset(){await request('answers','DELETE');await refreshState();setDeck([]);setRound(k=>k+1)}
 function start(review:boolean){const status=new Map(state.answers.map(a=>[a.cardId,a.known]));begin(review?state.cards.filter(c=>status.get(c.id)===false):state.cards)}
 function speaking(test:SpeakingTest|null){setSpeakTest(test);setTab(4)}
 function select(i:number){if(i===4){speaking(null);return}if(!state)return;if(i===1&&!deck.length)start(false);else {if(i===2)setCategory('전체');setTab(i)}}
 return <><header className="app-header"><div className="header-inner">
  <button className="brand" onClick={()=>setTab(0)} aria-label="CertDeck 홈"><span className="brand-icon"><Icon name="book" size={23}/></span><span>CertDeck</span></button>
  <span className="header-divider"/><span className="brand-caption">{import.meta.env.MODE === 'pages' ? '학습 기록' : 'PYTHON FLASHCARDS'}</span>
  <button className="theme-btn" aria-label={state?.settings.dark?'라이트 모드로 전환':'다크 모드로 전환'} disabled={!state}
    onClick={()=>settings({...state.settings,dark:!state.settings.dark}).catch(()=>notify('설정을 저장하지 못했어요. 다시 시도해 주세요.'))}>
   <Icon name={state?.settings.dark?'sun':'moon'} size={16}/><span>{state?.settings.dark?'라이트 모드':'다크 모드'}</span></button>
 </div></header>
 <main className="workspace">{import.meta.env.MODE==='pages'&&<Cloud/>}{tab===4&&<Speaking initial={speakTest}/>}{!state?tab!==4&&<div className="loading-panel">{fail?<><p>학습 기록을 불러오지 못했어요.</p><button onClick={load}>다시 불러오기</button></>:'학습 카드를 불러오는 중이에요…'}</div>:<>
  {tab===0&&<Home state={state} start={start} library={name=>{setCategory(name);setTab(2)}} speaking={speaking}/>}
  {deck.length>0&&<div hidden={tab!==1}><Study key={round} deck={deck} onAnswer={onAnswer} onRetry={begin} onHome={()=>setTab(0)} active={tab===1}/></div>}
  {tab===2&&<Library cards={state.cards} answers={state.answers} initialCategory={category}/>}
  {tab===3&&<Stats {...state} onSettings={settings} onReset={reset}/>}
 </>}</main>
 <nav className="bottom-nav" aria-label="주 메뉴"><div>{tabs.map(([icon,label],i)=><button key={label} aria-current={tab===i?'page':undefined} onClick={()=>select(i)}><Icon name={icon} size={21}/><span>{label}</span></button>)}</div></nav>
 {message&&<div className="toast" role="status">{message}<button aria-label="닫기" onClick={()=>notify('')}>×</button></div>}
 </>
}
