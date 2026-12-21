'use client'
import {useState,useEffect,useRef} from 'react'
import {Phone,Mail,Truck,ChevronDown,ArrowRight,Search,ShoppingCart,Heart,UserRound,Menu,Scale} from 'lucide-react'
import {categoryURL,productURL,matches,money,media} from '../lib/urls'
import {Dialog,useStore} from './Store'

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
export default function Header(){
  const {panel,setPanel,count,wishes,compare,categories}=useStore()
  const [open,set]=useState(false)
  const menu=useRef(null)
  useEffect(()=>{
    const outside=e=>{if(!menu.current?.contains(e.target))set(false)}
    const escape=e=>{if(e.key==='Escape')set(false)}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[])
  return <header>
   <div className="top"><div className="wrap">
    <a href="tel:+4915907925032"><Phone/>+49 1590 7925032</a>
    <a className="top-mail" href="mailto:info@ctfcontainer.de"><Mail/>info@ctfcontainer.de</a>
    <a className="top-ship" href="/versand-und-lieferung/"><Truck/>Deutschlandweite Lieferung</a>
   </div></div>
   <div className="wrap navbar">
    <button className="icon mobile-menu" onClick={()=>setPanel('menu')} aria-label="Menü öffnen"><Menu/></button>
    <a className="logo" href="/"><img className="brand" src="/media/23.webp" width="130" height="65" alt="CTF Container – Startseite"/></a>
    <nav className="desktop" aria-label="Hauptnavigation">
      <div className="menu" ref={menu} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))set(false)}}>
        <button aria-expanded={open} onClick={()=>set(!open)}>Container kaufen <ChevronDown size={16}/></button>
        {open&&<div className="drop">{categories.map(c=><a href={categoryURL(c)} key={c.id}><img width="60" height="30" src={'/type-'+c.id+'.webp'} alt=""/>{c.title}</a>)}<a className="text-link" href="/shop/">Alle Container <ArrowRight/></a></div>}
      </div>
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
   {panel==='menu'&&<Dialog title="Menü" side><nav className="mobile-nav"><a href="/shop/">Alle Container</a>
      {categories.map(c=><a key={c.id} href={categoryURL(c)}><img width="48" height="24" alt="" src={'/type-'+c.id+'.webp'}/>{c.title}</a>)}
      <NavLinks/><a href="/mein-konto/">Mein Konto</a><a href="/vergleich/">Vergleich ({compare.length})</a><a className="btn" href="/angebot/">Angebot anfragen</a>
   </nav></Dialog>}
  </header>
}
