import { useEffect, useRef, useState } from 'react'
import { api } from './lib/api'
import type { State, Card, Settings, DeckId } from './model'
import { OWNER_KEY, REPLACE, owner, progressKey } from './lib/scope'
import { startAutoSync, useCloud } from './lib/sync'
import { DECKS, answersOf, cardsOf, decksIn, saveDeck, savedDeck } from './decks'
import { AccountNotice, accountLabel } from './components/Cloud'
import DeckSwitch from './components/DeckSwitch'
import { Icon } from './components/Icon'
import Home from './components/Home'
import Study from './views/Study'
import HistoryQuiz from './views/HistoryQuiz'
import Library from './views/Library'
import Stats from './views/Stats'
import Speaking from './views/Speaking'
import StorageStatus from './views/StorageStatus'
import { logProblem } from './lib/status'
import type { SpeakingTest } from './views/Speaking'
import './index.css'
const tabs = [['home','홈'],['book','학습'],['cards','카드 목록'],['chart','통계'],['mic','말하기']]
async function request(path:string,method='GET',data?:unknown){
 const response = await api(path,{method, headers:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)})
 if(!response.ok) throw new Error('기록을 불러오거나 저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
 return response
}
const TAB_PATHS=['','study','cards','stats','speaking','storage']
function tabFromHash(){const name=location.hash.replace(/^#\/?/,'');const i=TAB_PATHS.indexOf(name);return i>0&&(i!==5||import.meta.env.MODE==='pages')?i:0}
export default function App(){
 const [state,setState]=useState<State|null>(null),[tab,setTab]=useState(()=>{const t=tabFromHash();return t===1?0:t}),[message,notify]=useState('')
 const [fail,setFail]=useState(false),[deck,setDeck]=useState<Card[]>([]),[round,setRound]=useState(0)
 const [category,setCategory]=useState('전체'),[speakTest,setSpeakTest]=useState<SpeakingTest|null>(null)
 const [deckId,setDeckId]=useState<DeckId>(savedDeck)
 const cloud=useCloud()
 const stateRequest = useRef(0)
 const activeScope = useRef(owner())
 async function refreshState() {
   const version = ++stateRequest.current, scope = owner()
   const next: State = await (await request('state')).json()
   if (version === stateRequest.current && scope === owner()) setState(next)
 }
 async function load(){setFail(false);try{await refreshState()}catch{setFail(true);logProblem('storage','학습 기록을 불러오지 못했습니다.')}}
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
 const deckRef=useRef(false);deckRef.current=deck.length>0
 useEffect(()=>{window.scrollTo({top:0})},[tab,round])
 // 화면마다 주소 끝에 #/이름 을 붙여 새로 고침과 뒤로 가기에도 같은 화면을 엽니다.
 useEffect(()=>{const want=tab?'#/'+TAB_PATHS[tab]:'';if(location.hash!==want)history.pushState(null,'',want||location.pathname+location.search)},[tab])
 useEffect(()=>{const back=()=>{const t=tabFromHash();setTab(t===1&&!deckRef.current?0:t)};window.addEventListener('popstate',back);return()=>window.removeEventListener('popstate',back)},[])
 function begin(list:Card[], ordered=false){
   if(!list.length){notify('복습할 카드가 아직 없어요. 전체 학습을 먼저 시작해 보세요.');return}
   const arr=list.slice();if(!ordered && state?.settings.shuffle)for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
   setDeck(arr);setRound(k=>k+1);setTab(1)
 }
 // 서버 버전은 AICE 카드만 있으므로 묶음 고르기를 보이지 않고, 기록 초기화도 예전처럼 전부 지운다
 const decks=state?decksIn(state.cards):[]
 const current=decks.find(d=>d.id===deckId)??decks[0]??DECKS[0]
 const deckCards=state?cardsOf(state.cards,current.id):[]
 const deckAnswers=state?answersOf(state.answers,deckCards):[]
 function chooseDeck(id:DeckId){if(id===current.id)return;setDeckId(id);saveDeck(id);setDeck([]);setRound(k=>k+1);setCategory('전체')}
 async function onAnswer(id:number,known:boolean){await request('answers','POST',{cardId:id,known});await refreshState()}
 async function settings(s:Settings){await request('settings','PUT',s);await refreshState()}
 async function reset(){await request(decks.length>1?'answers?deck='+current.id:'answers','DELETE');await refreshState();setDeck([]);setRound(k=>k+1)}
 function start(review:boolean){const status=new Map(deckAnswers.map(a=>[a.cardId,a.known]));begin(review?deckCards.filter(c=>status.get(c.id)===false):deckCards)}
 function speaking(test:SpeakingTest|null){setSpeakTest(test);setTab(4)}
 function select(i:number){if(i===4){speaking(null);return}if(!state)return;if(i===1&&!deck.length)start(false);else {if(i===2)setCategory('전체');setTab(i)}}
 return <><header className="app-header"><div className="header-inner">
  <button className="brand" onClick={()=>setTab(0)} aria-label="CertDeck 홈"><span className="brand-icon"><Icon name="book" size={23}/></span><span>CertDeck</span></button>
  <span className="header-divider"/><span className="brand-caption">{import.meta.env.MODE === 'pages' ? '학습 기록' : 'PYTHON FLASHCARDS'}</span>
  {import.meta.env.MODE==='pages'&&<button className="theme-btn status-btn" aria-current={tab===5?'page':undefined} title="계정과 저장 상태" onClick={()=>setTab(5)}><Icon name="stack" size={16}/><span>{accountLabel(cloud.enabled,cloud.status)}</span></button>}
  <button className="theme-btn" aria-label={state?.settings.dark?'라이트 모드 전환':'다크 모드 전환'} disabled={!state}
    onClick={()=>settings({...state.settings,dark:!state.settings.dark}).catch(()=>notify('설정을 저장하지 못했어요. 다시 시도해 주세요.'))}>
   <Icon name={state?.settings.dark?'sun':'moon'} size={16}/><span>{state?.settings.dark?'라이트 모드':'다크 모드'}</span></button>
 </div></header>
 <main className="workspace">{import.meta.env.MODE==='pages'&&tab!==5&&<AccountNotice onOpen={()=>setTab(5)}/>}{tab===4&&<Speaking key={owner()} initial={speakTest}/>}{tab===5&&<StorageStatus/>}{!state?tab<4&&<div className="loading-panel">{fail?<><p>학습 기록을 불러오지 못했어요.</p><button onClick={load}>다시 불러오기</button></>:'학습 카드를 불러오는 중이에요…'}</div>:<>
  {decks.length>1&&(tab===0||tab===2||tab===3)&&<DeckSwitch decks={decks} current={current.id} onChange={chooseDeck}/>}
  {tab===0&&<Home deck={current} cards={deckCards} answers={deckAnswers} shuffle={state.settings.shuffle} start={start} library={name=>{setCategory(name);setTab(2)}}/>}
  {deck.length>0&&<div hidden={tab!==1}>{current.id==='history'?<HistoryQuiz key={round} deck={deck} onAnswer={onAnswer} onRetry={begin} onHome={()=>setTab(0)}/>:<Study key={round} deck={deck} onAnswer={onAnswer} onRetry={begin} onHome={()=>setTab(0)} active={tab===1}/> } </div>}
  {tab===2&&<Library key={current.id} deck={current} cards={deckCards} answers={deckAnswers} initialCategory={category} onStudy={begin}/>}
  {tab===3&&<Stats key={current.id} deck={current} shared={decks.length>1} cards={deckCards} answers={deckAnswers} settings={state.settings} onSettings={settings} onReset={reset}/>}
 </>}</main>
 <nav className="bottom-nav" aria-label="주 메뉴"><div>{tabs.map(([icon,label],i)=><button key={label} aria-current={tab===i?'page':undefined} onClick={()=>select(i)}><Icon name={icon} size={21}/><span>{label}</span></button>)}</div></nav>
 {message&&<div className="toast" role="status">{message}<button aria-label="닫기" onClick={()=>notify('')}>×</button></div>}
 </>
}
