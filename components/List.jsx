'use client'
import {ArrowRight} from 'lucide-react'
import {productURL,categoryURL,money,media} from '../lib/urls'
import {useStore,Card,Empty,SaveButton} from './Store'
import Catalog from './Catalog'
export default function List({category,tag,mode}){
 const {cards,categories,wishes,compare,ready}=useStore()
 const base=cards.filter(p=>(!category||p.categories.includes(category.slug))&&(!tag||tag.products.includes(p.id))&&(!mode|| (mode==='wishlist'?wishes:compare).includes(p.id)))
 if(mode&&!ready)return <p className="empty">Wird geladen …</p>
 if(mode&&!base.length)return <Empty title={mode==='wishlist'?'Ihre Wunschliste ist leer':'Noch keine Container im Vergleich'} desc={mode==='wishlist'?'Merken Sie sich Produkte mit dem Herzsymbol.':'Tippen Sie am Produkt auf die Waage, um Container zu vergleichen.'}/>
 if(mode==='vergleich')return <div className="comparison"><table><thead><tr><th>Modell</th>{base.map(p=><th key={p.id}><SaveButton id={p.id} compare/><a href={productURL(p)}><img width="220" height="165" src={media(p.images[0],true)} alt=""/>{p.title}</a></th>)}</tr></thead>
 <tbody>{['Preis inkl. MwSt.',...new Set(base.flatMap(p=>Object.keys(p.attributes)))].map((label,i)=><tr key={label}><th>{label}</th>{base.map(p=><td key={p.id}>{i===0?(p.variants.length?'ab ':'')+money(p.price):p.attributes[label]||'–'}</td>)}</tr>)}
 <tr><th>Details</th>{base.map(p=><td key={p.id}><a className="text-link" href={productURL(p)}>Zum Produkt <ArrowRight/></a></td>)}</tr></tbody></table></div>
 return <>
   {mode?<><div className="listing-status"><small>{base.length} Container</small>{compare.length>0&&<a href="/vergleich/">Vergleichen ({compare.length})</a>}</div>
     <div className="grid">{base.map(p=><Card key={p.id} p={p}/>)}</div></>:
     <Catalog base={base} category={category}/>}
   {category&&<div className="related-links"><b>Weitere Kategorien</b>{categories.filter(c=>c.id!==category.id).map(c=><a key={c.id} href={categoryURL(c)}>{c.title}</a>)}</div>}
 </>
}
