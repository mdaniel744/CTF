import {products,categories,tags} from './catalog.mjs'
import articles from '../data/pages.json'
import {site,media} from './urls'
export {products,categories,tags}
export const pages=articles.filter(p=>p.type==='page')
export const article=slug=>articles.find(p=>p.slug===slug)
export const live=process.env.CTF_STORE_LIVE==='1'
export const makeCards=products=>products.map(({id,slug,title,images,categories,sku,attributes,variants,price,stock,quantity,canQuote})=>({
  id,slug,title,images:images.slice(0,2),categories,sku,attributes,price,stock,quantity,canQuote,
  variants:variants.map(v=>({...v,images:v.images.slice(0,2)}))
}))
export function meta(title,url,description,image,hidden=false){
  const caption=title+' | CTF Container'
  return {title:caption,description,alternates:{canonical:url},robots:hidden||!live?{index:false,follow:!hidden}:undefined,
    openGraph:{title:caption,description,url:site+url,locale:'de_DE',siteName:'CTF Container',images:[site+media(image||10871)]}}
}
export function plain(html){return html.replace(/<[^>]+>/g,' ').replaceAll('&amp;','&').replace(/\s+/g,' ').trim()}
