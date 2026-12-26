'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,CircleCheck,Landmark,Send} from 'lucide-react'
import {money} from '../lib/urls'
import './forms.css'
import QuotePicker from './QuotePicker'
import {validateFields,totals} from '../lib/checkout.mjs'
import {quoteSelection,submissionAttempt,sendSubmission} from '../lib/submission.mjs'
import {CartItems,CheckoutLink,Empty,Summary,useStore} from './Store'

export function Cart(){
 const {ready,lines}=useStore()
 if(!ready)return <div className="empty">Warenkorb wird geladen …</div>
 if(!lines.length)return <Empty title="Ihr Warenkorb ist leer"/>
 return <div className="checkout">
   <div><CartItems/><a href="/shop/" className="text-link">Weiter einkaufen <ArrowRight/></a></div>
   <aside className="box"><h2>Bestellübersicht</h2><Summary/><CheckoutLink/>
   <a className="btn outline full" href="/angebot/?warenkorb=1">Angebot anfragen</a></aside>
 </div>
}

function Field({name,label,errors,wide,rows,...props}){
 const Tag=rows?'textarea':'input'
 const message=errors[name]
 return <div className={wide?'wide':undefined}>
   <label htmlFor={'field-'+name}>{label}{props.required?' *':''}</label>
   <Tag {...props} id={'field-'+name} rows={rows} name={name}
     aria-invalid={message?true:undefined} aria-describedby={message?'error-'+name:undefined}/>
   {message&&<span id={'error-'+name} className="field-error">{message}</span>}
 </div>
}

function Receipt({type,result}){
 const order=type==='order', quote=type==='quote'
 const heading=order?'Bestellung':quote?'Angebotsanfrage':'Nachricht'
 return <div className="success box" role="status">
   <CircleCheck size={42}/>
   <h2>{heading}{result.preview?' lokal gespeichert':' eingegangen'}</h2>
   <p>Ihre Referenz <strong>{result.reference}</strong></p>
   {result.created&&<p>Eingang am {new Date(result.created).toLocaleString('de-DE',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Berlin'})}</p>}
   {result.items?.length>0&&<div className="receipt-lines">
     {result.items.map(i=><p key={i.id+'-'+i.variantId}>{i.qty} × {i.title}{i.variant&&' · '+i.variant}</p>)}
     {result.totals&&<><p>Lieferung {money(result.totals.shipping)} · enthaltene MwSt. {money(result.totals.vat)}</p><p><strong>Gesamt inkl. Lieferung und MwSt. {money(result.totals.total)}</strong></p></>}
   </div>}
   <p>{result.preview?'Nur ein Test auf diesem Gerät. Es wurde weder eine Nachricht versendet noch eine Zahlung ausgelöst.':order?'Der Eingang ist noch keine Auftragsannahme. Bitte warten Sie vor der Überweisung auf die Auftragsbestätigung mit den Bankdaten.':'Wir melden uns unter den angegebenen Kontaktdaten.'}</p>
   {order&&<>
     <p>Lieferadresse · {[result.details.name,result.details.company].filter(Boolean).join(', ')}, {result.details.street}, {result.details.zip} {result.details.city}, Deutschland</p>
     {result.details.separateBilling&&<p>Rechnungsadresse · {[result.details.billingName,result.details.billingCompany,result.details.billingStreet,result.details.billingZip,result.details.billingCity,result.details.billingRegion,result.details.billingCountry].filter(Boolean).join(', ')}</p>}
     <p>Standardlieferung in Deutschland inklusive · In der Regel 3–10 Werktage nach Zahlungseingang.</p>
     <button type="button" className="btn outline" onClick={()=>window.print()}>Bestellung drucken / als PDF speichern</button>
   </>}
   <a href="/shop/" className="btn">Zum Shop</a>
   {quote&&<a href="/angebot/" className="text-link">Weitere Anfrage erstellen</a>}
 </div>
}

export default function Form({type,preview}){
 const {ready,lines,count,clear,cards}=useStore()
 const order=type==='order', quote=type==='quote'
 const [result,done]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [errors,setErrors]=useState({})
 const [billing,setBilling]=useState(false)
 const [selection,setSelection]=useState({selected:'',qty:1,basket:false})
 const {selected,variant,qty,basket}=selection
 const attempt=useRef(null),form=useRef(null),alert=useRef(null)
 const product=cards.find(p=>p.id===Number(selected))
 const useCart=order||(quote&&basket&&lines.length>0)
 const needMessage=!order&&!product&&!useCart
 const invalid=Object.keys(errors)
 function select(patch){
   setSelection(prev=>({...prev,...patch}))
   warn('')
   if(errors.message)setErrors(({message,...rest})=>rest)
 }
 useEffect(()=>{
   if(quote)setSelection(quoteSelection(location.search,cards))
 },[quote,cards])
 useEffect(()=>{
   if(!ready)return
   const abort=new AbortController()
   fetch('/api/account/',{signal:abort.signal}).then(r=>r.json()).then(({account})=>{
     if(!account||!form.current)return
     for(const field of ['name','email']){
       const el=form.current.elements.namedItem(field)
       if(el&&!el.value){
         el.value=account[field]
         setErrors(prev=>{const next={...prev};delete next[field];return next})
       }
     }
   }).catch(()=>{})
   return ()=>abort.abort()
 },[ready])
 useEffect(()=>{
   if(error)alert.current?.focus()
 },[error])
 if(result)return <Receipt type={type} result={result}/>
 if(order&&!ready)return <p>Warenkorb wird geladen …</p>
 if(order&&!lines.length)return <><Empty title="Ihr Warenkorb ist leer" desc="Legen Sie zuerst einen Container in den Warenkorb, um zur Kasse zu gehen."/>
   <a className="text-link full" href="/angebot/">Unverbindliches Angebot anfragen</a></>
 if(order&&lines.some(line=>line.qty>line.limit))return <Cart/>
 const items=useCart?lines.map(({id,variantId,qty})=>({id,variantId,qty})):product?[{id:product.id,variantId:variant?.id??null,qty}]:[]
 function readFields(node){
   const values=Object.fromEntries(new FormData(node))
   return {...values,type,separateBilling:values.separateBilling==='on',terms:values.terms==='on',items,preview,
     ...(order&&{expectedTotal:totals(lines).total})}
 }
 function edit(event){
   if(error)warn('')
   const name=event.target.name
   if(name==='separateBilling'){
     setBilling(event.target.checked)
     if(!event.target.checked)setErrors(prev=>Object.fromEntries(Object.entries(prev).filter(([key])=>!key.startsWith('billing'))))
     return
   }
   if(!errors[name])return
   const message=validateFields(readFields(event.currentTarget)).errors[name]
   const next={...errors}
   if(message)next[name]=message
   else delete next[name]
   setErrors(next)
 }
 async function submit(event){
   event.preventDefault()
   if(busy||!ready)return
   const node=event.currentTarget
   try{
     warn('')
     const body=readFields(node)
     const validation=validateFields(body)
     setErrors(validation.errors)
     const first=Object.keys(validation.errors)[0]
     if(first){
       const field=node.elements.namedItem(first)
       requestAnimationFrame(()=>{
         field?.focus({preventScroll:true})
         field?.scrollIntoView({block:'center'})
       })
       return
     }
     wait(true)
     attempt.current=submissionAttempt(body,attempt.current)
     const data=await sendSubmission(body,attempt.current)
     if(data.error){warn(data.error);return}
     done({...data,details:validation.values})
     if(order)clear()
     window.scrollTo(0,0)
   }catch{
     warn('Der Eingang konnte nicht bestätigt werden. Ihre Eingaben bleiben erhalten. Bitte versuchen Sie es erneut.')
   }finally{wait(false)}
 }
 const button=preview?order?'Testbestellung speichern':quote?'Testanfrage speichern':'Testnachricht speichern':order?'Zahlungspflichtig bestellen':quote?'Angebot anfragen':'Nachricht senden'
 return <form ref={form} method="post" noValidate onSubmit={submit} onChange={edit} aria-busy={busy}
   className={'form '+(useCart?'checkout':'')}>
   <fieldset className="box form-details" disabled={busy}>
     <h2>{order?'Lieferadresse in Deutschland':quote?'Unverbindliches Angebot':'Nachricht senden'}</h2>
     {preview&&<p className="notice"><strong>Lokale Vorschau.</strong> Eingaben bleiben auf diesem Gerät. Es erfolgt keine Übermittlung an CTF Container.</p>}
     {quote&&lines.length>0&&<div className="quote-mode" role="group" aria-label="Angebot für">
       <button type="button" aria-pressed={!useCart} onClick={()=>select({basket:false})}>Einzelner Container</button>
       <button type="button" aria-pressed={useCart} onClick={()=>select({basket:true})}>Warenkorb ({count})</button>
     </div>}
     {quote&&!useCart&&<QuotePicker cards={cards} selection={selection} onChange={select}/>}
     <div className="fields">
       <Field errors={errors} label="Vor- und Nachname" autoComplete="name" name="name" required minLength={2} maxLength={120}/>
       <Field errors={errors} label="Firma" autoComplete="organization" name="company" maxLength={160}/>
       <Field errors={errors} label="E-Mail" type="email" autoComplete="email" name="email" required maxLength={254}/>
       <Field errors={errors} label="Telefon" type="tel" autoComplete="tel" name="phone" maxLength={40}/>
       {order&&<Field errors={errors} label="Straße und Hausnummer" wide name="street" autoComplete="shipping address-line1" maxLength={180} minLength={2} required/>}
       {(order||quote)&&<>
         <Field errors={errors} label="Postleitzahl" inputMode="numeric" pattern="[0-9]{5}" name="zip" autoComplete="shipping postal-code" maxLength={5} required={order}/>
         <Field errors={errors} label="Ort" name="city" maxLength={100} autoComplete="shipping address-level2" required={order}/>
       </>}
       {order&&<label className="terms wide"><input type="checkbox" name="separateBilling" aria-expanded={billing}/><span>Abweichende Rechnungsadresse im In- oder Ausland</span></label>}
       {order&&billing&&<>
         <h3 className="wide">Rechnungsadresse</h3>
         <Field errors={errors} label="Vor- und Nachname" name="billingName" autoComplete="billing name" maxLength={120} required/>
         <Field errors={errors} label="Firma" name="billingCompany" autoComplete="billing organization" maxLength={160}/>
         <Field errors={errors} label="Straße und Hausnummer" wide name="billingStreet" autoComplete="billing address-line1" maxLength={180} required/>
         <Field errors={errors} label="PLZ (falls vorhanden)" name="billingZip" autoComplete="billing postal-code" maxLength={24}/>
         <Field errors={errors} label="Ort" name="billingCity" autoComplete="billing address-level2" maxLength={100} required/>
         <Field errors={errors} label="Bundesland / Region" name="billingRegion" autoComplete="billing address-level1" maxLength={100}/>
         <Field errors={errors} label="Land" name="billingCountry" autoComplete="billing country-name" maxLength={100} required/>
       </>}
       <Field errors={errors} label={order?'Hinweise zur Lieferung':'Ihre Nachricht'} wide name="message" rows={order?3:5} maxLength={4000} required={needMessage}/>
     </div>
     {order&&<div className="payment"><p>Standardentladung inklusive. Bei eingeschränkter Zufahrt oder besonderem Kranbedarf bitte vorab ein <a href="/angebot/?warenkorb=1">Angebot anfragen</a>.</p><h3><Landmark/> SEPA-Überweisung</h3><p>Vorkasse nach Auftragsbestätigung. Die Bankverbindung erhalten Sie von CTF Container. Lieferung innerhalb Deutschlands in der Regel 3–10 Werktage nach Zahlungseingang.</p><a href="/zahlungsbedingungen/" target="_blank">Zahlungsbedingungen</a></div>}
     <p className="privacy">* Pflichtfelder · <a href="/datenschutzerklaerung/" target="_blank">Datenschutzerklärung</a></p>
   </fieldset>
   <div className={useCart?'box':'send'}>
     {useCart&&<><h2>{order?'Ihre Bestellung':'Ihre Auswahl'}</h2><CartItems readOnly/><Summary/><a className="edit-cart" href="/warenkorb/">Warenkorb bearbeiten</a></>}
     {order&&<>
       <label className="terms"><input name="terms" type="checkbox" required disabled={busy} aria-invalid={errors.terms?true:undefined} aria-describedby={errors.terms?'error-terms':undefined}/><span>Ich akzeptiere die <a href="/agb/" target="_blank">AGB</a> und habe die <a href="/erstattungen-rueckgaben/" target="_blank">Widerrufsbelehrung und Rückgabebedingungen</a> gelesen.</span></label>
       {errors.terms&&<span className="field-error" id="error-terms">{errors.terms}</span>}
     </>}
     {invalid.length>0&&<p role="alert" className="error">{invalid.length===1?'Bitte prüfen Sie das markierte Feld.':'Bitte prüfen Sie die '+invalid.length+' markierten Felder.'}</p>}
     {error&&<p ref={alert} tabIndex={-1} role="alert" className="error">{error}</p>}
     <button type="submit" className="btn full" disabled={busy||!ready}>{busy?'Wird gespeichert …':!ready?'Wird geladen …':button}{!order&&<Send/>}</button>
     <noscript>Bitte aktivieren Sie JavaScript, um dieses Formular zu nutzen.</noscript>
   </div>
 </form>
}
