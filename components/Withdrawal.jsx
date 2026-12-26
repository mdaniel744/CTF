'use client'
import {useRef,useState} from 'react'
import {merchant,address} from '../lib/merchant.mjs'
import {submissionAttempt,sendSubmission} from '../lib/submission.mjs'
import './forms.css'

export default function Withdrawal({preview}){
  const previous=useRef(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [receipt,setReceipt]=useState(null)
  async function send(e){
    e.preventDefault()
    if(busy)return
    const body={...Object.fromEntries(new FormData(e.currentTarget)),type:'withdrawal',preview}
    setBusy(true)
    setError('')
    try{
      previous.current=submissionAttempt(body,previous.current)
      const response=await sendSubmission(body,previous.current)
      if(response.error){setError(response.error);return}
      const {reference,withdrawal,created}=response
      const timestamp=new Date(created).toLocaleString('de-DE',{dateStyle:'long',timeStyle:'long',timeZone:'Europe/Berlin'})
      const text=[
        preview?'VORSCHAU · Kein wirksamer Widerruf':'Eingangsbestätigung Ihres Widerrufs',
        merchant.legalName+', '+address,merchant.email,
        'Eingang am '+timestamp,'Referenz '+reference,
        withdrawal.name,withdrawal.email,'',
        'Hiermit widerrufe ich den folgenden Vertrag oder Vertragsteil:',withdrawal.message
      ].join('\n')
      setReceipt({text,reference})
      // Deliver a portable copy immediately and leave the manual link available.
      const copy=document.createElement('a')
      copy.href='data:text/plain;charset=utf-8,'+encodeURIComponent(text)
      copy.download=reference+'-Widerruf.txt'
      copy.click()
      window.scrollTo(0,0)
    }catch{
      setError('Der Eingang konnte nicht bestätigt werden. Bitte erneut versuchen oder per E-Mail widerrufen.')
    }finally{setBusy(false)}
  }
  if(receipt)return <section role="status" className="box">
    <pre>{receipt.text}</pre>
    <a className="btn" download={receipt.reference+'-Widerruf.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(receipt.text)}>Bestätigung speichern</a>
    <button type="button" className="btn outline" onClick={()=>window.print()}>Drucken</button>
  </section>
  return <form className="form" method="post" onSubmit={send}>
    <fieldset className="box form-details" disabled={busy}>
      {preview&&<p className="notice">Lokale Vorschau. Der Widerruf wird nur als Test gespeichert.</p>}
      <div className="fields">
        <label className="wide">Vor- und Nachname<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
        <label className="wide">E-Mail-Adresse für die Bestätigung<input name="email" autoComplete="email" type="email" required maxLength={254}/></label>
        <label className="wide">Hiermit widerrufe ich den folgenden Vertrag oder Vertragsteil
          <textarea name="message" rows={4} required maxLength={4000} placeholder="Bestellnummer oder Beschreibung des Kaufs, ggf. betroffene Artikel und Stückzahl"/>
        </label>
      </div>
      <p>Bitte prüfen Sie Ihre Angaben. Nach dem Absenden können Sie eine Bestätigung mit Datum und Uhrzeit speichern. <a href="/datenschutzerklaerung/">Datenschutz</a></p>
      {error&&<p role="alert" className="error">{error}</p>}
      <button type="submit" className="btn full">{busy?'Wird gespeichert …':'Widerruf bestätigen'}</button>
    </fieldset>
  </form>
}
