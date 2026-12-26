import {products, categories, dashboardSlug} from './catalog.mjs'
import {site,media} from './urls.js'
import {InputError} from './checkout.mjs'

export const storeId='5b7a55d4-edb3-4900-b95f-b960adad145e'
const base='https://wizrktgdocaemfkzlkxp.supabase.co/rest/v1/'
const local={products,categories}
const images=new Map(products.flatMap(p=>(p.variants.length?p.variants:[p]).flatMap(o=>o.images.map(i=>[site+media(i),i]))))
const text=(s,fallback)=>typeof s==='string'&&s.trim()?s.trim():fallback
// Only allow the text formatting used on the storefront. Never render an
// arbitrary HTML fragment, link or event handler from an external editor.
function copy(value,fallback){
  if(typeof value!=='string'||!value.trim())return fallback
  return value.replace(/<[^>]*>|</g,t=>/^<\/?(p|h[2-4]|strong|em|ul|ol|li|br)>$/i.test(t)?t:'')
}
export function matchCatalog(rows,groups){
  const bySku=new Map(rows.map(r=>[r.sku,r]))
  const byId=new Map(groups.map(c=>[c.id,c.slug]))
  if(rows.some(r=>r.store_id!==storeId||r.status!=='active')||groups.some(c=>c.store_id!==storeId)||
     bySku.size!==rows.length||byId.size!==groups.length)throw Error('Unexpected ECOM catalog scope')
  const known=new Set(categories.map(c=>c.slug))
  const updated=categories.map(c=>{
    const g=groups.find(g=>g.slug===c.slug)
    if(!g)throw Error('Missing CTF category '+c.slug)
    return {...c,title:text(g.name,c.title),description:copy(g.description,c.description)}
  })
  function match(p,o){
    const r=bySku.get(o.sku)
    if(!r||r.slug!==dashboardSlug(p,o))return null
    const net=r.sale_price??r.price
    if(r.currency!=='EUR'||r.condition!=='used'||!Number.isFinite(r.price)||!(Number.isFinite(net)&&net>0&&net<=r.price)||
       !Number.isSafeInteger(r.stock_quantity)||r.stock_quantity<0||!known.has(byId.get(r.category_id)))return null
    const price=Math.round((net*1.19+Number.EPSILON)*100)/100
    const photos=Array.isArray(r.images)?r.images.map(url=>images.get(url)).filter(id=>o.images.includes(id)):[]
    const quantity=r.stock_quantity
    const offer={...o,price,regular:Math.round(r.price*119)/100,quantity,stock:true,images:photos.length?photos:o.images}
    if(o.label)offer.label=text(r.attributes?.Farbe,o.label)
    return {offer,row:r}
  }
  const mapped=products.flatMap(p=>{
    const matches=(p.variants.length?p.variants:[p]).map(o=>match(p,o)).filter(Boolean)
    if(!matches.length)return []
    const {row:r,offer}=matches[0]
    const attrs=Object.fromEntries(Object.entries(r.attributes??{}).filter(([k,v])=>k!=='Kategorien'&&typeof v==='string'&&v))
    const variants=p.variants.length?matches.map(m=>m.offer):[]
    const links=new Set()
    for(const {row} of matches){
      const extra=String(row.attributes?.Kategorien||'').split(',').map(s=>s.trim()).filter(s=>known.has(s))
      for(const slug of [...extra,byId.get(row.category_id)])links.add(slug)
    }
    if(variants.length)attrs.Farbe=variants.map(v=>v.label).join(', ')
    const mapped=variants.length?{...p,variants,images:offer.images,price:Math.min(...variants.map(v=>v.price))}:offer
    return [{...mapped,title:variants.length?p.title:text(r.name,p.title),categories:[...links],
      attributes:{...p.attributes,...attrs},description:copy(r.description,p.description),excerpt:copy(r.short_description,p.excerpt),
      seoTitle:variants.length?p.seoTitle:text(r.meta_title,p.seoTitle),seoDescription:text(r.meta_description,p.seoDescription)}]
  })
  return {products:mapped,categories:updated}
}

export async function fetchCatalog(key,request=fetch){
  if(!/^sb_publishable_[\w-]+$/.test(key||''))throw Error('Missing ECOM publishable key')
  async function read(table,select,where={}){
    const url=new URL(table,base)
    url.search=new URLSearchParams({select,store_id:'eq.'+storeId,...where})
    const res=await request(url,{headers:{apikey:key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500)})
    if(!res.ok)throw Error('ECOM '+table+' returned '+res.status)
    return res.json()
  }
  return matchCatalog(...await Promise.all([
    read('products','store_id,category_id,sku,slug,status,condition,name,attributes,description,short_description,meta_title,meta_description,price,sale_price,currency,stock_quantity,images',{status:'eq.active'}),
    read('categories','id,store_id,slug,name,description')
  ]))
}

// Share one read between concurrent page renders. Checkout always rechecks
// the current dashboard snapshot before the SQLite reservation transaction.
let snapshot,expires=0,pending
export async function catalogSnapshot({checkout=false}={}){
  if(process.env.CTF_STORE_LIVE!=='1'||process.env.CTF_ECOM!=='1')return local
  if(!checkout&&snapshot&&Date.now()<expires)return snapshot
  try{
    pending??=fetchCatalog(process.env.CTF_ECOM_PUBLIC_KEY).then(result=>{
      snapshot=result
      expires=Date.now()+30000
      return result
    }).finally(()=>{pending=undefined})
    return await pending
  }catch(error){
    console.error('CTF catalog unavailable:',error.message)
    if(checkout)throw new InputError('Bestand und Preis können gerade nicht geprüft werden. Bitte versuchen Sie es erneut.',503)
    // Allow inquiries while the dashboard is offline, without offering stale stock.
    const fallback=snapshot??local
    const unavailable=o=>({...o,quantity:0})
    return {...fallback,products:fallback.products.map(p=>({...unavailable(p),variants:p.variants.map(unavailable)}))}
  }
}
