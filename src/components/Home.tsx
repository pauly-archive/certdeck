import { Icon } from './Icon'
import { DeskArt } from './DeskArt'
import type { State } from '../model'
import type { CSSProperties } from 'react'
import type { SpeakingTest } from '../views/Speaking'
import '../views/speaking.css'
const groups = [
 {name:'라이브러리 기초', label:'LIBRARY', icon:'code', desc:'라이브러리 import와 기본 문법', color:'#587fb5', chip:'#eaf1fb'},
 {name:'데이터 전처리', label:'PREPROCESSING', icon:'sliders', desc:'결측치 처리부터 데이터 변환까지', color:'#559a7b', chip:'#e6f3eb'},
 {name:'데이터 시각화', label:'VISUALIZATION', icon:'chart', desc:'그래프로 이해하는 데이터', color:'#b18b49', chip:'#faf1d9'},
 {name:'머신러닝', label:'MACHINE LEARNING', icon:'brain', desc:'모델 학습과 성능 평가', color:'#9476b4', chip:'#f0eaf8'},
]
interface Props {state:State; start:(review:boolean)=>void; library:(name:string)=>void; speaking:(test:SpeakingTest)=>void}
export default function Home({state,start,library,speaking}:Props){
 const {cards,answers}=state
 const known=new Map(answers.map(a=>[a.cardId,a.known]))
 const count=cards.filter(c=>known.get(c.id)).length
 const missed=cards.filter(c=>known.get(c.id)===false).length
 const pct=(a:number,b:number)=>b?Math.round(a/b*100):0
 return <div className="home-view">
  <div className="intro"><p className="kicker"><i/> STUDY DASHBOARD</p><h1>나의 학습 대시보드</h1>
  <p className="intro-desc">AICE 파이썬 예제 카드를 외우고 TOEIC Speaking과 OPIc 말하기 모의고사를 연습합니다.</p></div>
  <section className="overview" aria-label="전체 학습 현황">
   <div className="overview-content"><span className="hero-label"><span className="led"/>LEARNING PROGRESS</span>
    <h2>전체 암기 진행률</h2><div className="hero-stat"><b>{pct(count,cards.length)}</b><span>%</span><small>완료</small></div>
    <div className="hero-bar" role="progressbar" aria-label="전체 암기 진행률" aria-valuenow={pct(count,cards.length)} aria-valuemin={0} aria-valuemax={100}><i style={{width:pct(count,cards.length)+'%'}}/></div>
    <div className="hero-info"><span><Icon name="stack" size={15}/> <b>{count}</b> / {cards.length}장 암기 완료</span></div>
   </div><DeskArt/>
  </section>
  <section className="start-actions" aria-label="학습 시작">
  <button className="start-btn all" onClick={()=>start(false)}><span className="action-icon"><Icon name="shuffle" size={24}/></span>
   <span><strong>{state.settings.shuffle?'전체 섞어서 시작':'전체 순서대로 시작'}</strong><small>전체 {cards.length}장의 카드로 학습해요</small></span><Icon name="arrow"/></button>
  <button className="start-btn review" onClick={()=>start(true)}><span className="action-icon"><Icon name="rotate" size={24}/></span>
   <span><strong>못 외운 카드만 복습</strong><small>다시 볼 카드 {missed}장</small></span><Icon name="arrow"/></button>
  </section>
  <section className="categories"><header className="cat-heading"><h2><Icon name="grid" size={19}/>카테고리별 진행률</h2><span>4개 카테고리</span></header>
   <div className="cat-grid">{groups.map(g=>{
    const list=cards.filter(c=>c.category===g.name), done=list.filter(c=>known.get(c.id)).length
    return <button key={g.name} className="cat-card" style={{'--cat':g.color,'--chip':g.chip} as CSSProperties}
       onClick={()=>library(g.name)} aria-label={`${g.name} 카드 목록 보기`}>
      <div className="cat-top"><span className="cat-icon"><Icon name={g.icon} size={24}/></span><div className="cat-title"><h3>{g.name}</h3><span>{g.label}</span></div>
       <span className="count-pill">{list.length}장</span><Icon name="next" size={13}/></div>
      <p>{g.desc}</p><div className="cat-track"><i style={{width:pct(done,list.length)+'%'}}/></div>
      <div className="cat-bottom"><span>암기 <b>{done}</b> / {list.length}장</span><strong>{pct(done,list.length)}%</strong></div>
    </button>})}</div>
  </section>
  <section className="speaking-entry"><header className="cat-heading"><h2><Icon name="mic" size={19}/>말하기 모의고사</h2><span>시험 2종</span></header>
   <div className="speaking-links">
    <button onClick={()=>speaking('toeic')}><strong>TOEIC Speaking</strong><small>11문항, 약 20분, 문항별 준비와 답변 시간</small></button>
    <button onClick={()=>speaking('opic')}><strong>OPIc</strong><small>설문과 자가 평가 뒤 15문항, 난이도 재조정</small></button>
   </div>
  </section>
 </div>
}
