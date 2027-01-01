import { Icon } from './Icon'
import hunmin from '../assets/hunmin-jeongeum.jpg'
import type { Answer, Card } from '../model'
import type { DeckInfo } from '../decks'
import type { CSSProperties } from 'react'
interface Props {deck:DeckInfo; cards:Card[]; answers:Answer[]; shuffle:boolean; start:(review:boolean)=>void; library:(name:string)=>void}
export default function Home({deck,cards,answers,shuffle,start,library}:Props){
 const groups=deck.categories
 const known=new Map(answers.map(a=>[a.cardId,a.known]))
 const count=cards.filter(c=>known.get(c.id)).length
 const missed=cards.filter(c=>known.get(c.id)===false).length
 const pct=(a:number,b:number)=>b?Math.round(a/b*100):0
 const done=pct(count,cards.length)
 return <div className={'home-view home-'+deck.id}>
  <div className="intro"><p className="kicker">{deck.id==='history'?'한국사능력검정시험 심화':'AICE 파이썬'}</p><h1>{deck.id==='history'?'오늘의 한국사 복습':'오늘의 파이썬 복습'}</h1>
  <p className="intro-desc">{deck.intro}</p></div>
  <section className="overview" aria-label="전체 학습 현황">
   <div className="overview-content">
    <h2>전체 암기 진행률</h2><div className="hero-stat"><b>{done}</b><span>%</span></div>
    <div className="hero-bar" role="progressbar" aria-label="전체 암기 진행률" aria-valuenow={done} aria-valuemin={0} aria-valuemax={100}><i style={{width:done+'%'}}/></div>
    <p className="hero-info"><b>{count}</b> / {cards.length}장 외움, 다시 볼 카드 <b>{missed}</b>장</p>
   </div>
   {deck.id==='history'
    ? <figure className="hero-figure">
       <img src={hunmin} width={425} height={492} alt="훈민정음 언해본 첫 장. 세로로 쓴 한자와 한글 본문" loading="eager"/>
       <figcaption>훈민정음 언해본 첫 장 <a href="https://commons.wikimedia.org/wiki/File:Hunmin_jeong-eum.jpg" target="_blank" rel="noreferrer">위키미디어 공용, 퍼블릭 도메인</a></figcaption>
      </figure>
    : <figure className="hero-code" aria-label="AICE 파이썬 예제 코드">
       <pre><code>{`import pandas as pd
df = pd.read_csv('data.csv')
df = df.dropna()
X = df.drop('target', axis=1)
y = df['target']
model.fit(X, y)`}</code></pre>
       <figcaption>카드에서 다루는 전처리와 학습 흐름</figcaption>
      </figure>}
  </section>
  <section className="start-actions" aria-label="학습 시작">
  <button className="start-btn all" onClick={()=>start(false)}><span className="action-icon"><Icon name="shuffle" size={24}/></span>
   <span><strong>{shuffle?'전체 섞어서 시작':'전체 순서대로 시작'}</strong><small>전체 {cards.length}장의 카드로 학습해요</small></span><Icon name="arrow"/></button>
  <button className="start-btn review" onClick={()=>start(true)}><span className="action-icon"><Icon name="rotate" size={24}/></span>
   <span><strong>못 외운 카드만 복습</strong><small>다시 볼 카드 {missed}장</small></span><Icon name="arrow"/></button>
  </section>
  <section className="categories"><header className="cat-heading"><h2><Icon name="grid" size={19}/>카테고리별 진행률</h2><span>{groups.length}개 카테고리</span></header>
   <div className="cat-grid">{groups.map(g=>{
    const list=cards.filter(c=>c.category===g.name), done=list.filter(c=>known.get(c.id)).length
    return <button key={g.name} className="cat-card" style={{'--cat':g.color,'--chip':g.chip} as CSSProperties}
       onClick={()=>library(g.name)} aria-description="카드 목록 보기">
      <div className="cat-top"><span className="cat-icon"><Icon name={g.icon} size={24}/></span><div className="cat-title"><h3>{g.name}</h3><span>{g.label}</span></div>
       <span className="count-pill">{list.length}장</span><Icon name="next" size={13}/></div>
      <p>{g.desc}</p><div className="cat-track"><i style={{width:pct(done,list.length)+'%'}}/></div>
      <div className="cat-bottom"><span>암기 <b>{done}</b> / {list.length}장</span><strong>{pct(done,list.length)}%</strong></div>
    </button>})}</div>
  </section>
 </div>
}
