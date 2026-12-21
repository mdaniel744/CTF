'use client'
import {useEffect,useState,useRef} from 'react'
import {Maximize2,X,ChevronRight,ChevronLeft,Check,Truck,Landmark} from 'lucide-react'
import {media} from '../lib/urls'
import {Price,SaveButton,Purchase,Variants,useStore} from './Store'
export default function Product({p}){
 const [variant,setVariant]=useState(p.variants[0])
 const [index,setIndex]=useState(0)
 const {compare}=useStore()
 const dialog=useRef(null),thumbs=useRef(null),touch=useRef(0)
 useEffect(()=>{
   const id=Number(new URLSearchParams(location.search).get('variante'))
   const selected=p.variants.find(v=>v.id===id&&v.stock)
   if(selected)setVariant(selected)
 },[p.variants])
 // WooCommerce variant 10591 inherits its parent's cover, followed by its own photos.
 const images=[...new Set([...(variant?.id===10591?[p.images[0]]:[]),...(variant?.images||[]),...p.images])]
 function show(n){
   const next=(n+images.length)%images.length
   setIndex(next)
   const row=thumbs.current
   if(row)row.scrollLeft=row.children[next].offsetLeft-row.clientWidth/2+42
 }
 const swipe={onTouchStart:e=>touch.current=e.touches[0].clientX,onTouchEnd:e=>{
    const diff=e.changedTouches[0].clientX-touch.current
    if(Math.abs(diff)>45)show(index+(diff<0?1:-1))
 },onKeyDown:e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')show(index+(e.key==='ArrowLeft'?-1:1))}}
 const controls=<><button type="button" className="icon prev" aria-label="Vorheriges Foto" onClick={()=>show(index-1)}><ChevronLeft/></button><button type="button" className="icon next" aria-label="Nächstes Foto" onClick={()=>show(index+1)}><ChevronRight/></button><span className="counter">{index+1} / {images.length}</span></>
 return <div className="pdp">
   <div className="gallery">
    <div className="stage" {...swipe}><button type="button" aria-label="Foto vergrößern" onClick={()=>dialog.current.showModal()}><img fetchPriority="high" width="1200" height="900" alt={p.title+' – Ansicht '+(index+1)} src={media(images[index])}/><Maximize2/></button>{controls}</div>
    <div ref={thumbs} className="thumbs">{images.map((id,i)=><button key={id} type="button" onClick={()=>show(i)} aria-label={'Foto '+(i+1)} aria-pressed={i===index}><img width="80" height="60" src={'/thumb/'+id+'.webp'} alt="" loading="lazy"/></button>)}</div>
    <dialog className="lightbox" {...swipe} ref={dialog} aria-label="Produktbilder">
      <button type="button" className="icon close" aria-label="Schließen" onClick={()=>dialog.current.close()}><X/></button>
      <img alt={p.title} width="1200" height="900" src={media(images[index])}/>{controls}
    </dialog>
   </div>
   <div className="buy">
     <div className="buy-top"><span>{p.attributes.Größe} · {p.attributes.Zustand}</span><SaveButton id={p.id}/><SaveButton id={p.id} compare/></div>
     <h1>{p.title}</h1>
     {p.sku&&<small>Art.-Nr. {p.sku}</small>}
     <div className="offer"><Price offer={variant||p}/><small>inkl. 19 % MwSt. zzgl. <a href="/versand-und-lieferung/">570 € Versand</a></small></div>
     <Variants p={p} selected={variant} onSelect={v=>{setVariant(v);setIndex(0);thumbs.current.scrollLeft=0}}/>
     <ul className="facts"><li><Check/>{(variant||p).stock?'Auf Lager':'Aktuell nicht verfügbar'}</li>
       <li><Truck/>Lieferung in der Regel in 3–10 Werktagen</li><li><Landmark/>Vorkasse per SEPA-Überweisung</li></ul>
     <Purchase p={p} variant={variant}/>
     {compare.includes(p.id)&&<a className="compare-link" href="/vergleich/">Zum Produktvergleich ({compare.length})</a>}
   </div>
 </div>
}
