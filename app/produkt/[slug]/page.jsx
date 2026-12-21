import {notFound} from 'next/navigation'
import {products,meta,tags,article,categories} from '../../../lib/site'
import {productURL,tagURL,categoryURL,site,media} from '../../../lib/urls'
import {Crumbs,JsonLd,Copy} from '../../../components/Shared'
import {Rail} from '../../../components/Home'
import Product from '../../../components/Product'
export const generateStaticParams=()=>products.map(({slug})=>({slug}))
export const dynamicParams=false
async function lookup(params){
 const {slug}=await params
 return products.find(p=>p.slug===slug)||notFound()
}
export async function generateMetadata({params}){
 const p=await lookup(params)
 return meta(p.seoTitle,productURL(p),p.seoDescription,p.images[0])
}
export default async function Detail({params}){
 const p=await lookup(params)
 const {description,excerpt,seoTitle,seoDescription,...offer}=p
 const related=products.filter(other=>other.id!==p.id&&other.categories.some(c=>p.categories.includes(c)))
 const similar=[...new Set([...related,...products.filter(q=>q.id!==p.id)])].slice(0,8)
 const url=site+productURL(p)
 const schema={'@context':'https://schema.org','@type':'Product',name:p.title,description:seoDescription,url,sku:p.sku||undefined,
  image:p.images.map(i=>site+media(i)),offers:(p.variants.length?p.variants:[p]).map(v=>({
    '@type':'Offer',priceCurrency:'EUR',price:v.price.toFixed(2),url,availability:'https://schema.org/'+(v.stock?'InStock':'OutOfStock'),
    itemCondition:'https://schema.org/'+(p.attributes.Zustand?.startsWith('Neu')?'NewCondition':'UsedCondition'),
    seller:{'@type':'Organization',name:'CTF Container'},shippingDetails:{'@type':'OfferShippingDetails',shippingDestination:{'@type':'DefinedRegion',addressCountry:'DE'},shippingRate:{'@type':'MonetaryAmount',value:570,currency:'EUR'}}
  }))}
 return <><JsonLd data={schema}/><Crumbs title={p.title} shop/>
   <div className="wrap"><Product p={offer}/>
    <div className="info"><div className="copy info-intro"><h2>Produktdetails</h2><Copy html={excerpt}/></div>
     <dl>{Object.entries(p.attributes).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></div>
    <div className="deep product-copy">
      <details open><summary>Beschreibung</summary><Copy html={description}/></details>
      <details><summary>Versand und Lieferung</summary><Copy html={article('versand-und-lieferung').html}/></details>
      <details><summary>Zahlung</summary><Copy html={article('zahlungsbedingungen').html}/></details>
      <details><summary>Kategorien und Schlagwörter</summary><div className="related-links">
        {categories.filter(c=>p.categories.includes(c.slug)).map(c=><a key={c.id} href={categoryURL(c)}>{c.title}</a>)}
        {tags.filter(t=>t.products.includes(p.id)).map(t=><a key={t.slug} href={tagURL(t)}>{t.title}</a>)}
      </div></details>
    </div>
   </div>
   <Rail ids={similar.map(p=>p.id)} title="Ähnliche Container"/>
 </>
}
