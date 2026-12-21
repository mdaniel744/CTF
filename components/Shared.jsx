import {ChevronRight,Mail,Phone,MapPin,Clock3} from 'lucide-react'
import {categoryURL} from '../lib/urls'
export function JsonLd({data}){
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replaceAll('<','\\u003c')}} />
}
export function Crumbs({title,shop=false}){
  return <nav className="crumbs wrap" aria-label="Brotkrumennavigation"><a href="/">Startseite</a><ChevronRight size={14}/>{shop&&<><a href="/shop/">Shop</a><ChevronRight size={14}/></>}<span aria-current="page">{title}</span></nav>
}
export function Copy({html,className=''}){
  return <div className={'copy '+className} dangerouslySetInnerHTML={{__html:html}}/>
}
export const legal=[
  ['versand-und-lieferung','Versand und Lieferung'],['zahlungsbedingungen','Zahlungsbedingungen'],
  ['erstattungen-rueckgaben','Rückgabe und Erstattung'],['agb','AGB'],
  ['datenschutzerklaerung','Datenschutzerklärung'],['impressum','Impressum']
]
export function Address(){
  return <address>
    <a href="tel:+4915907925032"><Phone/>+49 1590 7925032</a>
    <a href="mailto:info@ctfcontainer.de"><Mail/>info@ctfcontainer.de</a>
    <span><MapPin/>Nikolaus-Otto-Straße 5<br/>55543 Bad Kreuznach</span>
    <span><Clock3/>Mo – Fr, 6:00 – 20:00 Uhr</span>
  </address>
}
export function Footer({categories}){
  return <footer><div className="wrap foot">
    <div><a href="/"><img src="/media/23.webp" className="brand" width="130" height="65" loading="lazy" alt="CTF Container"/></a><Address/></div>
    <div><h3>Container kaufen</h3>{categories.map(c=><a href={categoryURL(c)} key={c.id}>{c.title}</a>)}</div>
    <div><h3>Service</h3><a href="/ueber-uns/">Über uns</a><a href="/kontakt/">Kontakt</a><a href="/angebot/">Angebot anfragen</a><a href="/mein-konto/">Mein Konto</a><a href="/wishlist/">Wunschliste</a><a href="/vergleich/">Produktvergleich</a></div>
    <div><h3>Informationen</h3>{legal.map(([slug,label])=><a href={'/'+slug+'/'} key={slug}>{label}</a>)}</div>
  </div><div className="wrap end"><span>© {new Date().getFullYear()} CTF Container GmbH · Alle Rechte vorbehalten</span><span>Alle Preise inkl. 19 % MwSt. zzgl. <a href="/versand-und-lieferung/">Versandkosten</a></span></div></footer>
}
