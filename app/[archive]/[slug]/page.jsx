import {notFound} from 'next/navigation'
import {tags,categories,meta} from '../../../lib/site'
import {inventory} from '../../../lib/inventory'
import {categoryURL,tagURL} from '../../../lib/urls'
import {Crumbs,Copy} from '../../../components/Shared'
import List from '../../../components/List'
export const dynamicParams=false
export const generateStaticParams=()=>[
 ...categories.map(c=>({archive:'produktkategorie',slug:c.slug})),
 ...tags.map(t=>({archive:'produkt-schlagwort',slug:t.slug}))
]
async function find(params){
 const {archive,slug}=await params
 if(archive==='produktkategorie')return {category:(await inventory()).categories.find(c=>c.slug===slug)||notFound()}
 if(archive==='produkt-schlagwort')return {tag:tags.find(t=>t.slug===slug)||notFound()}
 notFound()
}
export async function generateMetadata({params}){
 const {category,tag}=await find(params)
 const title=(category||tag).title
 return meta(title,category?categoryURL(category):tagURL(tag),title+' im CTF Container Shop. Vergleichen Sie verfügbare Modelle, technische Daten und Preise.',category?.image,Boolean(tag))
}
export default async function Listing({params}){
 const result=await find(params), item=result.category||result.tag
 return <><Crumbs title={item.title} shop/><div className="wrap page"><h1>{item.title}</h1><List {...result}/>{item.description&&<Copy html={item.description}/>}</div></>
}
