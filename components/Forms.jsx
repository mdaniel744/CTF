'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,CircleCheck,Landmark,Send} from 'lucide-react'
import {money} from '../lib/urls'
import {CartItems,Empty,Summary,useStore,Quantity,Variants} from './Store'

export function Cart(){
 const {ready,lines}=useStore()
 if(!ready)return <div className="empty">Warenkorb wird geladen …</div>
 if(!lines.length)return <Empty title="Ihr Warenkorb ist leer"/>
 return <div className="checkout">
   <div><CartItems/><a href="/shop/" className="text-link">Weiter einkaufen <ArrowRight/></a></div>
   <aside className="box"><h2>Bestellübersicht</h2><Summary/><a className="btn full" href="/kasse/">Zur Kasse <ArrowRight/></a>
   <a className="btn outline full" href="/angebot/?warenkorb=1">Angebot anfragen</a></aside>
 </div>
}
export default function Form({type,preview}){
 const {ready,lines,clear,cards}=useStore()
 const order=type==='order',quote=type==='quote'
 const [result,done]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [selected,choose]=useState(''),[variant,change]=useState(),[qty,setQty]=useState(1),[basket,all]=useState(false)
 const requestId=useRef(''), form=useRef(null)
 const product=cards.find(p=>p.id===Number(selected))
 useEffect(()=>{
   const params=new URLSearchParams(location.search)
   const p=cards.find(p=>p.id===Number(params.get('produkt')))
   if(p){choose(String(p.id));change(p.variants.find(v=>v.id===Number(params.get('variante')))||p.variants[0])}
   all(params.get('warenkorb')==='1')
   const abort=new AbortController()
   fetch('/api/account/',{signal:abort.signal}).then(r=>r.json()).then(({account})=>{
     if(!account||!form.current)return
     for(const field of ['name','email']){
       const el=form.current.elements.namedItem(field)
       if(el&&!el.value)el.value=account[field]
     }
   }).catch(()=>{})
   return ()=>abort.abort()
 },[cards,ready])
 if(result)return <div className="success box" role="status">
    <CircleCheck size={42}/><h2>{result.preview?'Test erfolgreich gespeichert':order?'Bestellung eingegangen':'Vielen Dank für Ihre Anfrage'}</h2>
    <p>Ihre Referenz <strong>{result.reference}</strong></p>
    <p>{result.preview?'Dieser Vorgang wurde nur lokal gespeichert. Es wurde weder eine Nachricht versendet noch eine Zahlung ausgelöst.':order?'Der Eingang ist noch keine Auftragsannahme. Bitte warten Sie vor der Überweisung auf die Auftragsbestätigung mit den Bankdaten.':'Wir melden uns unter den angegebenen Kontaktdaten.'}</p>
    <a href="/shop/" className="btn">Zum Shop</a>
 </div>
 if(order&&!ready)return <p>Warenkorb wird geladen …</p>
 if(order&&!lines.length)return <Empty title="Ihr Warenkorb ist leer"/>
 const useCart=order||(quote&&basket&&lines.length>0)
 async function submit(event){
   event.preventDefault()
   if(busy)return
   wait(true);warn('')
   const values=Object.fromEntries(new FormData(event.currentTarget))
   requestId.current ||= crypto.randomUUID()
   const items=useCart?lines.map(({id,variantId,qty})=>({id,variantId,qty})):product?[{id:product.id,variantId:variant?.id??null,qty}]:[]
   try{
     const response=await fetch('/api/store/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,type,terms:values.terms==='on',requestId:requestId.current,items})})
     const data=await response.json()
     if(!data.ok){warn(data.error);return}
     if(order)clear()
     done(data)
     window.scrollTo(0,0)
   }catch{warn('Der Eingang konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.')}
   finally{wait(false)}
 }
 return <form ref={form} method="post" onSubmit={submit} className={'form '+(useCart?'checkout':'')} onChange={()=>{if(!busy)requestId.current=''}}>
   <div className="box">
     <h2>{order?'Rechnungs- und Lieferadresse':quote?'Unverbindliches Angebot':'Nachricht senden'}</h2>
     {preview&&<p className="notice">Lokale Vorschau. Eingaben bleiben auf diesem Gerät. Es erfolgt keine Übermittlung an CTF Container.</p>}
     {quote&&!useCart&&<div className="choose">
       <label>Container<select value={selected} onChange={e=>{choose(e.target.value);change(cards.find(p=>p.id===Number(e.target.value))?.variants[0])}}>
          <option value="">Beratung zur Auswahl</option>{cards.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}
       </select></label>
       {product&&<><Variants p={product} selected={variant} onSelect={change}/><div className="line-tools"><Quantity qty={qty} set={setQty}/><b>{money((variant||product).price*qty)}</b></div></>}
     </div>}
     <div className="fields">
       <label>Vor- und Nachname *<input autoComplete="name" name="name" required minLength={2} maxLength={120}/></label>
       <label>Firma<input autoComplete="organization" name="company" maxLength={160}/></label>
       <label>E-Mail *<input type="email" autoComplete="email" name="email" required maxLength={254}/></label>
       <label>Telefon<input type="tel" autoComplete="tel" name="phone" maxLength={40}/></label>
       {order&&<label className="wide">Straße und Hausnummer *<input name="street" autoComplete="address-line1" maxLength={180} minLength={2} required/></label>}
       {(order||quote)&&<><label>Postleitzahl {order&&'*'}<input inputMode="numeric" pattern="[0-9]{5}" name="zip" autoComplete="postal-code" maxLength={5} required={order}/></label><label>Ort {order&&'*'}<input name="city" maxLength={100} autoComplete="address-level2" required={order}/></label></>}
       <label className="wide">{order?'Hinweise zur Lieferung':'Ihre Nachricht'} {!order&&!product&&!useCart&&'*'}<textarea name="message" rows={order?3:5} maxLength={4000} required={!order&&!product&&!useCart}/></label>
     </div>
     {order&&<div className="payment"><h3><Landmark/> SEPA-Überweisung</h3><p>Vorkasse nach Auftragsbestätigung. Die Bankverbindung erhalten Sie von CTF Container. Lieferung innerhalb Deutschlands in der Regel 3–10 Werktage nach Zahlungseingang.</p><a href="/zahlungsbedingungen/" target="_blank">Zahlungsbedingungen</a></div>}
     <p className="privacy">* Pflichtfelder · <a href="/datenschutzerklaerung/" target="_blank">Datenschutzerklärung</a></p>
   </div>
   <div className={useCart?'box':'send'}>
     {useCart&&<><h2>{order?'Ihre Bestellung':'Ihre Auswahl'}</h2><CartItems readOnly/><Summary/><a className="edit-cart" href="/warenkorb/">Warenkorb bearbeiten</a></>}
     {order&&<label className="terms"><input name="terms" type="checkbox" required/><span>Ich akzeptiere die <a href="/agb/" target="_blank">AGB</a> und habe die <a href="/erstattungen-rueckgaben/" target="_blank">Rückgabebedingungen</a> gelesen.</span></label>}
     {error&&<p role="alert" className="error">{error}</p>}
     <button className="btn full" disabled={busy}>{busy?'Wird gespeichert …':preview?order?'Testbestellung speichern':'Testanfrage speichern':order?'Zahlungspflichtig bestellen':quote?'Angebot anfragen':'Nachricht senden'}{!order&&<Send/>}</button>
   </div>
 </form>
}
