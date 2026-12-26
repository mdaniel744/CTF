import {notFound} from 'next/navigation'
import {inventory} from '../../../lib/inventory'
import {productSchema} from '../../../lib/product-schema.mjs'
import {selectOffer,offerUrl} from '../../../lib/catalog.mjs'
import {meta,article} from '../../../lib/site'
import {categoryURL} from '../../../lib/urls'
import {Crumbs,JsonLd,Copy} from '../../../components/Shared'
import {Rail} from '../../../components/Home'
import Product from '../../../components/Product'
async function lookup(params,searchParams){
 const {slug}=await params
 const {products,categories}=await inventory()
 const p=products.find(p=>p.slug===slug)||notFound()
 const id=(await searchParams).variante
 const selected=selectOffer(p,id)||notFound()
 return {p,selected,products,categories}
}
export async function generateMetadata({params,searchParams}){
 const {p,selected}=await lookup(params,searchParams)
 return meta(p.seoTitle+(selected.label?' – '+selected.label:''),offerUrl(p,selected),p.seoDescription,selected.images[0])
}
export default async function Detail({params,searchParams}){
 const {p,selected,products,categories}=await lookup(params,searchParams)
 const attrs={...p.attributes,Farbe:selected.label||p.attributes.Farbe}
 const {description,excerpt,seoTitle,seoDescription,...offer}=p
 const related=products.filter(other=>other.id!==p.id&&other.categories.some(c=>p.categories.includes(c)))
 const similar=[...new Set([...related,...products.filter(q=>q.id!==p.id)])].slice(0,8)
 const schema=productSchema(p,selected)
 return <><JsonLd data={schema}/><Crumbs title={p.title} shop/>
   <div className="wrap"><Product key={selected.id} p={offer} selectedId={selected.id}/>
    <div className="info"><div className="copy info-intro"><h2>Produktdetails</h2><Copy html={excerpt}/></div>
     <dl>{Object.entries(attrs).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></div>
    <div className="deep product-copy">
      <details open><summary>Beschreibung</summary><Copy html={description}/></details>
      <details><summary>Versand und Lieferung</summary><Copy html={article('versand-und-lieferung').html}/></details>
      <details><summary>Zahlung</summary><Copy html={article('zahlungsbedingungen').html}/></details>
      <details><summary>Widerruf und Rückgabe</summary><p>Verbraucher können Standardbestellungen innerhalb von 14 Tagen ab Erhalt widerrufen. Die Rücksendung organisieren Sie selbst. Geschätzte Fracht bis zu 420 € pro Container. Bei berechtigten Mängeln tragen wir die notwendigen Transportkosten.</p><a href="/erstattungen-rueckgaben/">Widerrufsbelehrung und Erstattung</a></details>
      <details><summary>Kategorien</summary><div className="related-links">
        {categories.filter(c=>p.categories.includes(c.slug)).map(c=><a key={c.id} href={categoryURL(c)}>{c.title}</a>)}
      </div></details>
    </div>
   </div>
   <Rail ids={similar.map(p=>p.id)} title="Ähnliche Container"/>
 </>
}
