'use client'
import {useState,useEffect,useRef} from 'react'
import {Phone,Mail,Truck,ChevronDown,ArrowRight,Search,ShoppingCart,Heart,UserRound,Menu,Scale} from 'lucide-react'
import {productURL,matches,money,media} from '../lib/urls'
import {Dialog,useStore} from './Store'
import CategoryTiles from './CategoryTiles'

import {merchant,phoneLink,mailLink} from '../lib/merchant.mjs'
const links=[['/versand-und-lieferung/','Versand & Lieferung'],['/ueber-uns/','Über uns'],['/kontakt/','Kontakt']]
function NavLinks(){return links.map(([href,name])=><a key={href} href={href}>{name}</a>)}
function SearchBox(){
  const {cards,categories}=useStore()
  const [q,setQ]=useState(''), [cat,setCat]=useState('')
  const results=cards.filter(p=>(!cat||p.categories.includes(cat))&&matches(p,q))
  return <>
    <form className="search-box" action="/shop/" role="search">
      <input autoFocus type="search" name="s" aria-label="Suchbegriff" placeholder="Größe, Farbe oder Modell …" value={q} onChange={e=>setQ(e.target.value)}/>
      <select aria-label="Produktkategorie" name="product_cat" value={cat} onChange={e=>setCat(e.target.value)}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.slug}>{c.title}</option>)}</select>
      <button className="btn" aria-label="Suchen"><Search/></button>
    </form>
    <div className="results"><small aria-live="polite">{results.length} Treffer</small>{results.slice(0,5).map(p=><a href={productURL(p)} key={p.id}><img width="66" height="50" src={media(p.images[0],true)} alt=""/><span>{p.title}</span><b>{money(p.price)}</b></a>)}
      {!results.length&&<p>Probieren Sie einen anderen Suchbegriff oder wählen Sie eine andere Kategorie.</p>}
      <a className="text-link" href={'/shop/?s='+encodeURIComponent(q)+'&product_cat='+cat}>Alle Ergebnisse anzeigen <ArrowRight/></a>
    </div>
  </>
}
function CategoryMenu({categories}){
  const [open,setOpen]=useState(false)
  const menu=useRef(null), trigger=useRef(null), delay=useRef(null)
  const pinned=useRef(false)
  function close(){
    clearTimeout(delay.current)
    pinned.current=false
    setOpen(false)
  }
  function enter(e){
    clearTimeout(delay.current)
    if(e.pointerType==='mouse')setOpen(true)
  }
  function leave(e){
    if(e.pointerType!=='mouse'||menu.current.querySelector(':focus-visible'))return
    delay.current=setTimeout(close,160)
  }
  function activate(){
    clearTimeout(delay.current)
    // A click following hover keeps the menu open. A second click dismisses it.
    if(pinned.current)return close()
    pinned.current=true
    setOpen(true)
  }
  function navigate(e){
    if(!['ArrowDown','ArrowUp'].includes(e.key))return
    e.preventDefault()
    clearTimeout(delay.current)
    pinned.current=true
    setOpen(true)
    const links=Array.from(menu.current.querySelectorAll('a'))
    const pos=links.indexOf(e.target)
    const next=e.key==='ArrowDown'?(pos+1)%links.length:pos<=0?links.length-1:pos-1
    requestAnimationFrame(()=>links[next]?.focus())
  }
  useEffect(()=>{
    const outside=e=>{if(!menu.current?.contains(e.target))close()}
    const escape=e=>{
      if(e.key!=='Escape')return
      if(menu.current?.contains(document.activeElement))trigger.current.focus()
      close()
    }
    const narrow=matchMedia('(max-width:920px)')
    narrow.addEventListener('change',close)
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{
      clearTimeout(delay.current)
      narrow.removeEventListener('change',close)
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('keydown',escape)
    }
  },[])
  return <div className="menu" ref={menu} onPointerEnter={enter} onPointerLeave={leave}
    onKeyDown={navigate} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close()}}>
    <button type="button" ref={trigger} aria-expanded={open} aria-controls="category-menu" onClick={activate}>
      Container kaufen <ChevronDown size={16}/>
    </button>
    <div id="category-menu" className="drop" inert={!open}>
      <div className="row-heading">
        <strong>Container nach Kategorie</strong>
        <a className="text-link" href="/shop/">Alle Container</a>
      </div>
      <CategoryTiles categories={categories}/>
    </div>
  </div>
}
export default function Header(){
  const {panel,setPanel,count,wishes,compare,categories}=useStore()
  return <header>
   <div className="top"><div className="wrap">
    <a href={phoneLink}><Phone/>{merchant.telephone}</a>
    <a className="top-mail" href={mailLink}><Mail/>{merchant.email}</a>
    <a className="top-ship" href="/versand-und-lieferung/"><Truck/>Kostenlose Lieferung in DE</a>
   </div></div>
   <div className="wrap navbar">
    <button className="icon mobile-menu" onClick={()=>setPanel('menu')} aria-label="Menü öffnen"><Menu/></button>
    <a className="logo" href="/"><img className="brand" src="/ctf-container.svg" width="170" height="50" alt="CTF Container – Startseite"/></a>
    <nav className="desktop" aria-label="Hauptnavigation">
      <CategoryMenu categories={categories}/>
      <NavLinks/>
    </nav>
    <div className="tools">
      <button type="button" className="icon" onClick={()=>setPanel('search')} aria-label="Suche"><Search/></button>
      <a className="icon account-icon" href="/mein-konto/" aria-label="Mein Konto"><UserRound/></a>
      <a className="icon" href="/wishlist/" aria-label="Wunschliste"><Heart/>{wishes.length>0&&<i>{wishes.length}</i>}</a>
      {compare.length>0&&<a className="icon compare-icon" href="/vergleich/" aria-label="Vergleich"><Scale/><i>{compare.length}</i></a>}
      <button className="icon cart-icon" onClick={()=>setPanel('cart')} aria-label={'Warenkorb, '+count+' Artikel'}><ShoppingCart/><i>{count}</i></button>
    </div>
   </div>
   {panel==='search'&&<Dialog title="Container suchen"><SearchBox/></Dialog>}
   {panel==='menu'&&<Dialog title="Menü" side="left"><nav className="mobile-nav"><a href="/shop/" className="text-link">Alle Container</a>
      <CategoryTiles categories={categories}/>
      <NavLinks/><a href="/mein-konto/">Mein Konto</a><a href="/vergleich/">Vergleich ({compare.length})</a><a className="btn" href="/angebot/">Angebot anfragen</a>
   </nav></Dialog>}
  </header>
}
