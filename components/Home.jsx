'use client'
import {useRef,useState} from 'react'
import {ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react'
import {Card,useStore} from './Store'
import {categoryURL} from '../lib/urls'
export function Hero(){
 const [second,setSecond]=useState(false)
 const touch=useRef(0)
 return <section className={'hero'+(second?' second':'')} aria-label="Container-Angebote" onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{if(Math.abs(e.changedTouches[0].clientX-touch.current)>50)setSecond(!second)}}>
   {second?<img className="hero-photo" src="/media/11038.webp" alt="Seitlich geöffneter Seecontainer"/>:
    <img className="hero-photo" alt="Blauer CTF Seecontainer am Containerterminal" src="/terminal-1560.webp" srcSet="/terminal-960.webp 960w, /terminal-1560.webp 1560w, /terminal-2160.webp 2160w" sizes="(max-width:700px) 185vw, 105vw" fetchPriority="high" width="2160" height="720"/>}
   <div className="wrap hero-inner"><div className="hero-text" aria-live="polite">
      <div className="kicker">{second?'Open Side Container':'Containerhandel seit 2013'}</div>
      <h1>{second?<>Seecontainer mit<br/>offener Seite</>:<>Neue und gebrauchte<br/>Seecontainer</>}</h1>
      <p>{second?'Einfach be- und entladen. Die große Seitenöffnung schafft Platz für sperrige Güter und lange Bauteile.':'Geprüfte Container in 10, 20 und 40 Fuß. Direkt ab Depot oder mit Lieferung in ganz Deutschland.'}</p>
      <div className="actions"><a className="btn gold" href={second?'/produktkategorie/offener-seiten-container/':'/shop/'}>{second?'Modelle ansehen':'Container entdecken'} <ArrowRight/></a><a className="btn glass" href="/angebot/">Angebot anfragen</a></div>
    </div>
    <div className="indicators">{['Neue und gebrauchte Seecontainer','Seecontainer mit offener Seite'].map((name,i)=><button key={name} aria-label={name} aria-pressed={Number(second)===i} onClick={()=>setSecond(!!i)}/>)}</div>
   </div>
 </section>
}
export function Categories(){
 const {categories}=useStore()
 return <section className="wrap types">
    <div className="row-heading"><h2>Container nach Kategorie</h2><a href="/shop/" className="text-link">Alle Container <ArrowRight/></a></div>
    <div className="type-grid">{categories.map((c,i)=><a className="type" href={categoryURL(c)} key={c.id}>
      <img width="420" height="210" alt="" src={'/type-'+c.id+'.webp'}/><span>{['10 Fuß','20 Fuß','40 Fuß','Open Side','Doppeltür','Gebraucht'][i]}<ArrowUpRight size={17}/></span>
    </a>)}</div>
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
