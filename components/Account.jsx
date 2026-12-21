'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, LogOut, Package, UserRound } from 'lucide-react'
import styles from './Account.module.css'

const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const date = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'Europe/Berlin' })

async function request(body, signal) {
  const response = await fetch('/api/account/', {
    method: body ? 'POST' : 'GET', signal, cache: 'no-store',
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const result = await response.json()
  return result
}

function Order({ order }) {
  return <details className={styles.order}>
    <summary>
      <span><strong>{order.reference}</strong><small>{date.format(new Date(order.created))}</small></span>
      <strong>{euro.format(order.totals.total)}</strong>
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div>
      {order.items.map(item => <p key={item.id + '-' + item.variantId}>
        <span>{item.qty} × {item.title}{item.variant && ' · ' + item.variant}</span>
        <span>{euro.format(item.price * item.qty)}</span>
      </p>)}
      <p><span>Versand</span><span>{euro.format(order.totals.shipping)}</span></p>
      <p><strong>Gesamtbetrag</strong><strong>{euro.format(order.totals.total)}</strong></p>
      <p><span>Enthaltene MwSt.</span><span>{euro.format(order.totals.vat)}</span></p>
    </div>
  </details>
}

export default function Account({ preview = false }) {
  const [account, setAccount] = useState(null)
  const [isPreview, setIsPreview] = useState(preview)
  const [register, setRegister] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const refresh = async () => {
      setLoading(true)
      try {
        const result = await request(null, controller.signal)
        setAccount(result.account || null)
        setIsPreview(result.preview)
        setError(result.error || '')
      } catch {
        if (!controller.signal.aborted) setError('Ihr Konto konnte nicht geladen werden. Bitte laden Sie die Seite neu.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    refresh()
    const restore = event => { if (event.persisted) refresh() }
    window.addEventListener('pageshow', restore)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', restore)
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const action = account ? 'logout' : register ? 'register' : 'login'
    setBusy(true)
    setError('')
    try {
      const result = await request({ action, ...fields })
      setIsPreview(result.preview)
      if (result.error) setError(result.error)
      else {
        form.reset()
        setAccount(result.account)
        setRegister(false)
      }
    } catch {
      setError('Die Verbindung ist fehlgeschlagen. Bitte versuchen Sie es erneut.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className={styles.loading} role="status">Konto wird geladen …</p>

  return <div className={styles.wrap}>
    {isPreview && <p className={styles.preview}>Lokale Vorschau · Bitte verwenden Sie nur Testdaten. Ihr Testkonto bleibt von späteren Kundenkonten getrennt.</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {account ? <>
      <div className={styles.head}>
        <UserRound size={26} aria-hidden="true" />
        <div><strong>{account.name}</strong><small>{account.email}</small></div>
        <form method="post" onSubmit={submit}>
          <button className="btn outline" disabled={busy}><LogOut size={17} aria-hidden="true" /> Abmelden</button>
        </form>
      </div>
      <h2>Meine Bestellungen</h2>
      {account.orders.length ? account.orders.map(order => <Order key={order.reference} order={order} />) :
        <div className={styles.empty}>
          <Package size={40} strokeWidth={1.5} aria-hidden="true" />
          <p>Sie haben mit diesem Konto noch keine Bestellung aufgegeben.</p>
          <a href="/shop/" className="btn">Zum Shop</a>
        </div>}
      <p className={styles.note}>Hier sehen Sie alle Bestellungen, die Sie in diesem Shop angemeldet aufgegeben haben.
        Bei Fragen zu früheren Bestellungen <a href="/kontakt/">kontaktieren Sie uns</a>.</p>
    </> : <section className={styles.panel}>
      <div className={styles.switch}>
        {['Anmelden', 'Konto erstellen'].map((label, index) => <button key={label} type="button"
          aria-pressed={register === Boolean(index)} disabled={busy}
          onClick={() => { setRegister(Boolean(index)); setError('') }}>{label}</button>)}
      </div>
      <p className={styles.note}>Für den neuen Shop benötigen Sie ein neues Kundenkonto. Ihre bisherigen WordPress-Zugangsdaten gelten hier nicht.</p>
      <form key={String(register)} className={styles.fields} method="post" onSubmit={submit}>
        {register && <label>Vor- und Nachname<input name="name" autoComplete="name" required minLength={2} maxLength={120} /></label>}
        <label>E-Mail-Adresse<input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
        <label>Passwort<input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'}
          required minLength={12} maxLength={128} aria-describedby={register ? 'password-length' : undefined} />
          {register && <small id="password-length">Mindestens 12 Zeichen</small>}
        </label>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Bitte warten …' : register ? 'Konto erstellen' : 'Anmelden'}</button>
      </form>
      <p className={styles.note}>{register ? <>Informationen zur Datenverarbeitung finden Sie in unserer <a href="/datenschutzerklaerung/">Datenschutzerklärung</a>.</> :
        <>Passwort vergessen? <a href="/kontakt/">Kundenservice kontaktieren</a></>}</p>
    </section>}
  </div>
}
