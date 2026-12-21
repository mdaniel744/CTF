import {Truck,Headset,ShieldCheck,Warehouse,ArrowRight} from 'lucide-react'
import {Categories,Hero,Rail} from '../components/Home'
import {article,meta} from '../lib/site'
import {site} from '../lib/urls'
import {JsonLd,Copy} from '../components/Shared'
export const metadata=meta('Seecontainer kaufen – neu und gebraucht','/','Neue und gebrauchte Seecontainer in 10, 20 und 40 Fuß kaufen. Lieferung in ganz Deutschland, persönliche Beratung und Abholung nach Absprache.')
export default function Home(){
  const sections=article('startseite').html.split(/(?=<h2>)/)
  const benefits=[[ShieldCheck,'Geprüfte Qualität','Neue und gebrauchte Container'],[Truck,'Deutschlandweite Lieferung','In der Regel 3–10 Werktage'],[Warehouse,'Abholung am Depot','Nach persönlicher Absprache'],[Headset,'Persönliche Beratung','Mo – Fr, 6:00 – 20:00 Uhr']]
  return <>
    <JsonLd data={{'@context':'https://schema.org','@type':'Organization',name:'CTF Container',url:site,logo:site+'/media/23.webp',telephone:'+4915907925032',email:'info@ctfcontainer.de',address:{'@type':'PostalAddress',streetAddress:'Nikolaus-Otto-Straße 5',postalCode:'55543',addressLocality:'Bad Kreuznach',addressCountry:'DE'}}}/>
    <Hero/><Categories/>
    <div className="benefits"><div className="wrap">{benefits.map(([Icon,title,caption])=><div key={title}><Icon/><div><b>{title}</b><small>{caption}</small></div></div>)}</div></div>
    <Rail title="Die beliebtesten Container" ids={[10607,10556,10579,10601,10587,10605,10575,10606,10590,10584]}/>
    <div className="wrap">
      <section className="story"><img width="566" height="580" loading="lazy" alt="CTF Containerterminal" src="/media/10487.webp"/>
        <div><div className="kicker">CTF Container</div><Copy html={sections[0]}/></div>
      </section>
      <section className="story reverse"><img loading="lazy" width="780" height="980" alt="Entladen eines Containers am Zielort" src="/media/10520-sm.webp"/>
        <div><Copy html={sections[1]}/><a href="/versand-und-lieferung/" className="text-link">Versand und Lieferung <ArrowRight/></a></div>
      </section>
      <section className="deep"><h2>Mehr zum Containerkauf</h2>
        {sections.slice(2,4).map((section,i)=><details key={i}><summary>{section.split('</h2>')[0].slice(4)}</summary><Copy html={section.split('</h2>')[1]}/></details>)}
        <details><summary>Container mit offener Seite</summary><Copy html={article('grocery-slide-1-2').html.replace(/<h2>.*?<\/h2>/,'')}/><a href="/produktkategorie/offener-seiten-container/" className="text-link">Open Side Container <ArrowRight/></a></details>
        <details><summary>Kategorien von Versandcontainern</summary><p>Finden Sie den passenden Behälter für Ihre Anforderungen</p><p>Unser Sortiment an zum Verkauf stehenden Behältern</p><Copy html={article('grocery-slide-1').html}/><a href="/shop/" className="text-link">Unser Sortiment <ArrowRight/></a></details>
      </section>
    </div>
  </>
}
