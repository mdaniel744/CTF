import catalog from '../data/catalog.json'
import articles from '../data/pages.json'
import {site,media} from './urls'
export const {products,categories,tags}=catalog
export const pages=articles.filter(p=>p.type==='page')
export const article=slug=>articles.find(p=>p.slug===slug)
export const live=process.env.CTF_STORE_LIVE==='1'
export const cards=products.map(({id,slug,title,images,categories,sku,attributes,variants,price,regular,stock})=>({
  id,slug,title,images:images.slice(0,2),categories,sku,attributes,price,regular,stock,
  variants:variants.map(v=>({...v,images:v.images.slice(0,2)}))
}))
export function meta(title,url,description,image,hidden=false){
  const caption=title+' | CTF Container'
  return {title:caption,description,alternates:{canonical:url},robots:hidden||!live?{index:false,follow:!hidden}:undefined,
    openGraph:{title:caption,description,url:site+url,locale:'de_DE',siteName:'CTF Container',images:[site+(image?media(image):'/terminal-1560.webp')]}}
}
export function plain(html){return html.replace(/<[^>]+>/g,' ').replaceAll('&amp;','&').replace(/\s+/g,' ').trim()}
