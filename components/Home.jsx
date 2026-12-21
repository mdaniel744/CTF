'use client'
import {useRef,useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {Card,useStore} from './Store'
import CategoryTiles from './CategoryTiles'
export function Hero(){
 const [second,setSecond]=useState(false)
 const touch=useRef(0)
 return <section className={'hero'+(second?' second':'')} aria-label="Container-Angebote" onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{if(Math.abs(e.changedTouches[0].clientX-touch.current)>50)setSecond(!second)}}>
   {second?<img className="hero-photo" key="open" src="/media/10968.webp" width="1024" height="768" alt="Blau-weißer Seecontainer mit geöffneter Längsseite auf dem Depotgelände"/>:
    <img className="hero-photo" key="depot" alt="Ein Kran hebt einen Seecontainer zwischen gestapelten Containern an" src="/media/41.webp" srcSet="/media/41-sm.webp 780w, /media/41.webp 1680w" sizes="(max-width:700px) 100vw, 70vw" fetchPriority="high" width="1680" height="1116"/>}
   <div className="wrap hero-inner"><div className="hero-text" aria-live="polite">
      <div className="kicker">{second?'Open Side Container':'Containerhandel seit 2013'}</div>
      <h1>{second?<>Seecontainer mit<br/>offener Seite</>:<>Neue und gebrauchte<br/>Seecontainer</>}</h1>
      <p>{second?'Einfach be- und entladen. Die große Seitenöffnung schafft Platz für sperrige Güter und lange Bauteile.':'Geprüfte Container in 10, 20 und 40 Fuß. Direkt ab Depot oder mit Lieferung in ganz Deutschland.'}</p>
      <div className="actions"><a className="btn gold" href={second?'/produktkategorie/offener-seiten-container/':'/shop/'}>{second?'Modelle ansehen':'Container entdecken'}</a><a className="btn glass" href="/angebot/">Angebot anfragen</a></div>
    </div>
    <div className="indicators">{['Neue und gebrauchte Seecontainer','Seecontainer mit offener Seite'].map((name,i)=><button key={name} aria-label={name} aria-pressed={Number(second)===i} onClick={()=>setSecond(!!i)}/>)}</div>
   </div>
 </section>
}
export function Categories(){
 const {categories}=useStore()
 return <section className="wrap types">
    <div className="row-heading"><h2>Container nach Kategorie</h2><a href="/shop/" className="text-link">Alle Container</a></div>
    <CategoryTiles categories={categories}/>
 </section>
}
export function Rail({ids,title}){
 const {cards}=useStore()
 const ref=useRef(null)
 const go=dir=>{
   const node=ref.current, last=node.scrollWidth-node.clientWidth
   const next=node.scrollLeft+dir*(node.firstChild.offsetWidth+20)
   const left=dir>0&&node.scrollLeft>=last-2?0:dir<0&&node.scrollLeft<2?last:next
   node.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 return <section className="wrap rail-wrap">
   <div className="row-heading"><h2>{title}</h2><div className="arrows"><button type="button" className="icon" aria-label="Vorherige Produkte" onClick={()=>go(-1)}><ChevronLeft/></button><button type="button" className="icon" aria-label="Weitere Produkte" onClick={()=>go(1)}><ChevronRight/></button></div></div>
   <div className="rail" ref={ref}>{ids.map(id=>cards.find(p=>p.id===id)).filter(Boolean).map(p=><Card p={p} key={p.id}/>)}</div>
 </section>
}
