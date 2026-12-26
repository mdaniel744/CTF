import {Truck,Headset,ShieldCheck,Warehouse} from 'lucide-react'
import {Categories,Hero,Rail} from '../components/Home'
import {article,meta} from '../lib/site'
import {organization} from '../lib/merchant.mjs'
import {JsonLd,Copy} from '../components/Shared'
export const metadata={
  ...meta('Seecontainer in 10, 20 und 40 Fuß kaufen','/','Seecontainer aus Einmalfahrt und Gebrauchtbestand vergleichen. Inklusive Lieferung und Standardentladung in Deutschland.'),
  verification:{google:'uYNSD9s67byixohxYpj3RezrfafYaf2oK5BvAdbR4Wg'}
}
export default function Home(){
  const sections=article('startseite').html.split(/(?=<h2>)/)
  const benefits=[[ShieldCheck,'Preise inkl. MwSt.','Keine Versandpauschale'],[Truck,'Lieferung in Deutschland','3–10 Werktage nach Zahlungseingang'],[Warehouse,'Standardentladung inklusive','Bei geeigneter Zufahrt'],[Headset,'Persönliche Beratung','Mo – Fr, 6:00 – 20:00 Uhr']]
  return <>
    <JsonLd data={{'@context':'https://schema.org',...organization}}/>
    <Hero/><Categories/>
    <div className="benefits"><div className="wrap">{benefits.map(([Icon,title,caption])=><div key={title}><Icon/><div><b>{title}</b><small>{caption}</small></div></div>)}</div></div>
    <Rail title="Container im Sortiment" ids={[10607,10556,10579,10601,10587,10605,10575,10606,10590,10584]}/>
    <div className="wrap">
      <section className="story"><img width="1024" height="768" loading="lazy" alt="Gestapelte blaue Seecontainer" src="/media/10966.webp"/>
        <div><div className="kicker">CTF Container</div><Copy html={sections[0]}/></div>
      </section>
      <section className="story reverse"><img loading="lazy" width="780" height="980" alt="Entladen eines Containers am Zielort" src="/media/10520-sm.webp"/>
        <div><Copy html={sections[1]}/><a href="/versand-und-lieferung/" className="text-link">Versand und Lieferung</a></div>
      </section>
      <section className="deep"><h2>Mehr zum Containerkauf</h2>
        {sections.slice(2,4).map((section,i)=><details key={i}><summary>{section.split('</h2>')[0].slice(4)}</summary><Copy html={section.split('</h2>')[1]}/></details>)}
        <details><summary>Container mit offener Seite</summary><Copy html={article('grocery-slide-1-2').html.replace(/<h2>.*?<\/h2>/,'')}/><a href="/produktkategorie/offener-seiten-container/" className="text-link">Open Side Container</a></details>
        <details><summary>Kategorien von Versandcontainern</summary><p>Finden Sie den passenden Behälter für Ihre Anforderungen</p><p>Unser Sortiment an zum Verkauf stehenden Behältern</p><Copy html={article('grocery-slide-1').html}/><a href="/shop/" className="text-link">Unser Sortiment</a></details>
      </section>
    </div>
  </>
}
