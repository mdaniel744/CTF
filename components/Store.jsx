'use client'
import {createContext,useContext,useEffect,useRef,useState} from 'react'
import {X,Minus,Plus,Heart,Trash2,ShoppingCart,Scale,Eye,ArrowRight,Check,FileText} from 'lucide-react'
import {media,money,productURL} from '../lib/urls'
import {totals} from '../lib/checkout.mjs'
import {quoteUrl} from '../lib/submission.mjs'
const Context=createContext(null)
export const useStore=()=>useContext(Context)
const key='ctf.store.v1'
const empty={items:[],wishes:[],compare:[]}
function restore(cards){
  try{
    const raw=JSON.parse(localStorage.getItem(key))
    const valid=id=>cards.some(p=>p.id===id)
    const list=ids=>[...new Set(ids.filter(valid))]
    const items=raw.items.filter(i=>{
      const p=cards.find(p=>p.id===i.id)
      return p && (p.variants.length?p.variants.some(v=>v.id===i.variantId):i.variantId===null)&&Number.isInteger(i.qty)&&i.qty>=1&&i.qty<=99
    })
    return {items,wishes:list(raw.wishes),compare:list(raw.compare)}
  }catch{return empty}
}
export function Store({cards,categories,children}){
  const [data,setData]=useState(empty), [ready,setReady]=useState(false), [panel,setPanel]=useState('')
  useEffect(()=>{
    const read=()=>setData(restore(cards))
    read()
    setReady(true)
    const sync=e=>{if(e.key===key||!e.key)read()}
    const restorePage=e=>{if(e.persisted)read()}
    window.addEventListener('storage',sync)
    window.addEventListener('pageshow',restorePage)
    return ()=>{
      window.removeEventListener('storage',sync)
      window.removeEventListener('pageshow',restorePage)
    }
  },[cards])
  function change(field,value){
    const next={...data,[field]:value}
    setData(next)
    try{localStorage.setItem(key,JSON.stringify(next))}catch{}
  }
  function toggle(field,id){
    const values=data[field]
    change(field,values.includes(id)?values.filter(n=>n!==id):[...values,id])
  }
  const lines=data.items.map(i=>{
    const product=cards.find(p=>p.id===i.id)
    const variant=product.variants.find(v=>v.id===i.variantId)
    const offer=variant||product
    return {...i,product,limit:offer.quantity,price:offer.price,variant:variant?.label,image:offer.images[0]||product.images[0]}
  })
  function add(p,v=null,qty=1){
    const variantId=v?.id??null
    const index=lines.findIndex(i=>i.id===p.id&&i.variantId===variantId)
    if((lines[index]?.qty||0)+qty>(v||p).quantity){setPanel(p);return}
    if(index<0) change('items',[...data.items,{id:p.id,variantId,qty}])
    else update(index,Math.min(99,lines[index].qty+qty))
    setPanel('cart')
  }
  function update(index,qty){
    change('items',qty?data.items.map((i,j)=>j===index?{...i,qty}:i):data.items.filter((_,j)=>j!==index))
  }
  const count=lines.reduce((s,i)=>s+i.qty,0)
  return <Context.Provider value={{...data,ready,cards,categories,lines,count,add,update,toggle,clear:()=>change('items',[]),panel,setPanel}}>
    {children}
    {panel==='cart'&&<Dialog title={'Warenkorb ('+count+')'} side>
      {lines.length?<><CartItems/><Summary/><CheckoutLink/>
        <a className="btn outline full" href="/angebot/?warenkorb=1"><FileText/>Angebot anfragen</a>
        <a className="text-link full" href="/warenkorb/">Warenkorb ansehen</a></>:<Empty title="Ihr Warenkorb ist leer"/>}
    </Dialog>}
    {panel?.id&&<Dialog title="Schnellansicht"><Quick product={panel}/></Dialog>}
  </Context.Provider>
}
export function Dialog({title,children,side=false,onDismiss,className=''}){
  const ref=useRef(null)
  const {setPanel}=useStore()
  const close=()=>{
    const node=ref.current
    const dismiss=onDismiss||(()=>setPanel(''))
    if(side!=='left'||matchMedia('(prefers-reduced-motion: reduce)').matches)return dismiss()
    if(node.classList.contains('leaving'))return
    node.classList.add('leaving')
    Promise.allSettled(node.getAnimations().map(a=>a.finished)).then(()=>{
      if(node.open)dismiss()
    })
  }
  useEffect(()=>{
    const node=ref.current
    node.showModal()
    return ()=>node.close()
  },[])
  const kind=side==='left'?'drawer drawer-left':side?'drawer':'modal'
  return <dialog className={kind+' '+className} ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current) close()}}>
    <div className="inside"><div className="dialog-head"><h2>{title}</h2><button type="button" className="icon" aria-label="Schließen" onClick={close}><X/></button></div>{typeof children==='function'?children(close):children}</div>
  </dialog>
}
export function Empty({title,desc}){
  return <div className="empty"><h2>{title}</h2>{desc&&<p>{desc}</p>}<a className="btn" href="/shop/">Container entdecken <ArrowRight/></a></div>
}
export function Quantity({qty,set,max=99}){
  return <div className="quantity"><button type="button" disabled={qty<=1} aria-label="Menge verringern" onClick={()=>set(qty-1)}><Minus/></button><output aria-label="Menge">{qty}</output><button type="button" disabled={qty>=max} aria-label="Menge erhöhen" onClick={()=>set(qty+1)}><Plus/></button></div>
}
export function SaveButton({id,compare=false}){
  const store=useStore(), field=compare?'compare':'wishes',selected=store[field].includes(id)
  const label=compare?(selected?'Aus Vergleich entfernen':'Vergleichen'):(selected?'Von Wunschliste entfernen':'Auf die Wunschliste')
  return <button type="button" aria-pressed={selected} aria-label={label} title={label} onClick={()=>store.toggle(field,id)} className={'icon save '+(selected?'on':'')}>{compare?<Scale/>:<Heart fill={selected?'currentColor':'none'}/>}</button>
}
export function Price({offer}){
  return <div className="price">{offer.variants?.length>0&&!offer.matchedVariant&&<small>ab </small>}{money(offer.price)}</div>
}
export function Card({p}){
  const {setPanel,add}=useStore()
  const href=productURL(p)+(p.matchedVariant?'?variante='+p.matchedVariant:'')
  return <article className="card">
    <div className="card-img">
      <a href={href} aria-label={p.title}><img src={media(p.images[0],true)} alt={p.title} loading="lazy" width="540" height="405"/></a>
      <SaveButton id={p.id}/>
      <div className="peek"><button type="button" className="icon" onClick={()=>setPanel(p)} aria-label="Schnellansicht" title="Schnellansicht"><Eye/></button><SaveButton id={p.id} compare/></div>
    </div>
    <div className="card-body"><small>{[p.attributes.Größe,p.attributes.Höhe==='Standardhöhe'?'Standard':p.attributes.Höhe,p.attributes.Zustand?.includes('Einmalfahrt')?'Einmalfahrt':'Gebraucht'].filter(Boolean).join(' · ')}</small>
    <h3><a href={href}>{p.title}</a></h3>
    <div className="card-price"><div><Price offer={p}/><small>inkl. MwSt. und <a href="/versand-und-lieferung/">Lieferung in DE</a></small></div><button type="button" className="icon" title={!p.stock?'Angebot anfragen':p.variants.length?'Variante wählen':'In den Warenkorb'} aria-label={!p.stock?'Angebot anfragen':p.variants.length?'Variante wählen':'In den Warenkorb'} onClick={()=>p.variants.length||!p.stock?setPanel(p):add(p)}>{p.stock?<ShoppingCart/>:<FileText/>}</button></div></div>
  </article>
}
export function Variants({p,selected,onSelect}){
  return p.variants.length>0?<fieldset className="variants"><legend>Farbe auswählen</legend>
    {p.variants.map(v=><button type="button" key={v.id} aria-pressed={selected?.id===v.id} onClick={()=>onSelect(v)}><i style={{background:v.label==='RAL 5010'?'#064e89':'#9da3a6'}}/>{v.label}{v.id===selected?.id&&<Check size={16}/>}</button>)}
  </fieldset>:null
}
export function Purchase({p,variant}){
  const {add,lines}=useStore(), [qty,setQty]=useState(1)
  const inCart=lines.find(i=>i.id===p.id&&i.variantId===(variant?.id??null))?.qty||0
  const available=(variant||p).quantity-inCart
  return <>
    <div className="purchase"><Quantity qty={qty} set={setQty}/><button className="btn" type="button" disabled={qty>available} onClick={()=>add(p,variant,qty)}><ShoppingCart/>In den Warenkorb</button></div>
    {qty>available&&<p role="status">Online verfügbar: {Math.max(0,available)}. Für weitere Container bitte ein Angebot anfragen.{inCart>0&&' Bereits im Warenkorb: '+inCart+'.'}</p>}
    <a className="btn outline full" href={quoteUrl(p,variant,qty)}><FileText/>Angebot anfragen</a>
  </>
}
function Quick({product:p}){
  const [v,setV]=useState(p.variants.find(v=>v.id===p.matchedVariant)||p.variants[0])
  return <div className="quick"><img width="540" height="405" alt={p.title} src={media(v?.images[0]||p.images[0],true)}/><h3>{p.title}</h3>
    <Variants p={p} selected={v} onSelect={setV}/><Price offer={v||p}/><small>inkl. MwSt. und <a href="/versand-und-lieferung/">Lieferung in DE</a></small>
    <Purchase p={p} variant={v}/><a className="text-link" href={productURL(p)+(v?'?variante='+v.id:'')}>Produktdetails <ArrowRight/></a></div>
}
export function CartItems({readOnly=false}){
  const {lines,update}=useStore()
  return <div>{lines.map((line,i)=><div className="cart-item" key={line.id+'-'+line.variantId}>
    <img width="100" height="75" src={media(line.image,true)} alt=""/>
    <div><a href={productURL(line.product)+(line.variantId?'?variante='+line.variantId:'')}>{line.product.title}</a>
      {line.variant&&<small>{line.variant}</small>}
      {!readOnly&&line.qty>=line.limit&&<small>Online verfügbar: {line.limit} · <a href={quoteUrl(line.product,line.product.variants.find(v=>v.id===line.variantId),line.qty)}>Mehr anfragen</a></small>}
      <div className="line-tools">{readOnly?<small>{line.qty} × {money(line.price)}</small>:<Quantity qty={line.qty} max={line.limit} set={q=>update(i,q)}/>}<strong>{money(line.price*line.qty)}</strong>
      {!readOnly&&<button type="button" className="icon" onClick={()=>update(i,0)} aria-label="Artikel entfernen"><Trash2/></button>}</div>
    </div>
  </div>)}</div>
}
export function CheckoutLink(){
  const {lines}=useStore()
  if(lines.some(i=>i.qty>i.limit))return <p role="alert">Die gewünschte Menge ist nicht mehr verfügbar. Bitte reduzieren Sie die Menge oder fragen Sie ein Angebot an.</p>
  return <a className="btn full" href="/kasse/">Zur Kasse <ArrowRight/></a>
}
export function Summary(){
  const {lines}=useStore()
  const sum=totals(lines)
  return <div className="summary">
    <p>Zwischensumme <b>{money(sum.subtotal)}</b></p>
    <p><a href="/versand-und-lieferung/">Lieferung in Deutschland</a><b>{money(sum.shipping)}</b></p>
    <p className="total">Gesamt <b>{money(sum.total)}</b></p>
    <p>inkl. 19 % MwSt. <span>{money(sum.vat)}</span></p>
  </div>
}
