'use client'
import {useEffect,useState} from 'react'
import {SlidersHorizontal,Search,X,ArrowRight} from 'lucide-react'
import {productURL,categoryURL,matches,money,media} from '../lib/urls'
import {useStore,Card,Empty,SaveButton} from './Store'
const defaults={s:'',product_cat:'',size:'',condition:'',height:'',color:'',price:'',sort:''}
function fromLocation(){
  const params=new URLSearchParams(window.location.search)
  return Object.fromEntries(Object.keys(defaults).map(k=>[k,params.get(k)||'']))
}
const fields={size:'Größe',condition:'Zustand',height:'Höhe',color:'Farbe'}
export default function List({category,tag,mode}){
 const {cards,categories,wishes,compare,ready}=useStore()
 const [options,set]=useState(defaults),[expanded,expand]=useState(false)
 useEffect(()=>{
   const load=()=>set(fromLocation())
   load()
   window.addEventListener('popstate',load)
   return ()=>window.removeEventListener('popstate',load)
 },[])
 const update=change=>{
   const value={...options,...change}
   const query=new URLSearchParams(Object.entries(value).filter(([,v])=>v)).toString()
   history.replaceState(null,'',location.pathname+(query?'?'+query:''))
   set(value)
 }
 const select=k=>({value:options[k],onChange:e=>update({[k]:e.target.value})})
 const base=cards.filter(p=>(!category||p.categories.includes(category.slug))&&(!tag||tag.products.includes(p.id))&&(!mode|| (mode==='wishlist'?wishes:compare).includes(p.id)))
 const results=base.filter(p=>
   (!options.product_cat||p.categories.includes(options.product_cat))&&matches(p,options.s)&&
   Object.entries(fields).every(([key,attribute])=>!options[key]||p.attributes[attribute]?.split(', ').includes(options[key]))&&
   (!options.price||p.price<=Number(options.price)))
 if(options.sort==='asc')results.sort((a,b)=>a.price-b.price)
 if(options.sort==='desc')results.sort((a,b)=>b.price-a.price)
 if(options.sort==='title')results.sort((a,b)=>a.title.localeCompare(b.title,'de'))
 const active=Object.keys(defaults).some(k=>options[k])
 if(mode&&!ready)return <p className="empty">Wird geladen …</p>
 if(mode&&!base.length)return <Empty title={mode==='wishlist'?'Ihre Wunschliste ist leer':'Noch keine Container im Vergleich'} desc={mode==='wishlist'?'Merken Sie sich Produkte mit dem Herzsymbol.':'Tippen Sie am Produkt auf die Waage, um Container zu vergleichen.'}/>
 if(mode==='vergleich')return <div className="comparison"><table><thead><tr><th>Modell</th>{base.map(p=><th key={p.id}><SaveButton id={p.id} compare/><a href={productURL(p)}><img width="220" height="165" src={media(p.images[0],true)} alt=""/>{p.title}</a></th>)}</tr></thead>
 <tbody>{['Preis inkl. MwSt.',...new Set(base.flatMap(p=>Object.keys(p.attributes)))].map((label,i)=><tr key={label}><th>{label}</th>{base.map(p=><td key={p.id}>{i===0?(p.variants.length?'ab ':'')+money(p.price):p.attributes[label]||'–'}</td>)}</tr>)}
 <tr><th>Details</th>{base.map(p=><td key={p.id}><a className="text-link" href={productURL(p)}>Zum Produkt <ArrowRight/></a></td>)}</tr></tbody></table></div>
 return <>
   {!mode&&<div className="listing">
    <div className="toolbar">
      <label className="searchinput"><Search/><input {...select('s')} type="search" placeholder="Container suchen" aria-label="Suche im Sortiment"/></label>
      <button className="btn outline filters-show" onClick={()=>expand(!expanded)} aria-expanded={expanded}><SlidersHorizontal/>Filter</button>
      <select aria-label="Sortieren" {...select('sort')}><option value="">Empfohlen</option><option value="asc">Preis aufsteigend</option><option value="desc">Preis absteigend</option><option value="title">Name A–Z</option></select>
    </div>
    <div className={'filters'+(expanded?' expanded':'')}>
      {!category&&<select aria-label="Kategorie" {...select('product_cat')}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.slug}>{c.title}</option>)}</select>}
      {Object.entries(fields).map(([k,label])=>{
        const values=[...new Set(base.flatMap(p=>p.attributes[label]?.split(', ')||[]))].sort()
        return values.length>1?<select aria-label={label} key={k} {...select(k)}><option value="">{label}</option>{values.map(v=><option key={v}>{v}</option>)}</select>:null
      })}
      <select aria-label="Maximalpreis" {...select('price')}><option value="">Preis</option>{[1250,1500,2000,2500,3000,4000].map(n=><option key={n} value={n}>bis {money(n)}</option>)}</select>
    </div>
   </div>}
   <div className="listing-status"><small aria-live="polite">{results.length} Container</small>{active&&<button onClick={()=>update(defaults)}><X size={15}/> Filter zurücksetzen</button>}{compare.length>0&&<a href="/vergleich/">Vergleichen ({compare.length})</a>}</div>
   {results.length?<div className="grid">{results.map(p=><Card key={p.id} p={p}/>)}</div>:<div className="empty"><h2>Keine passenden Container</h2><p>Ändern Sie einen Filter oder suchen Sie im gesamten Sortiment.</p><a className="btn" href="/shop/">Alle Container</a></div>}
   {category&&<div className="related-links"><b>Weitere Kategorien</b>{categories.filter(c=>c.id!==category.id).map(c=><a key={c.id} href={categoryURL(c)}>{c.title}</a>)}</div>}
 </>
}
