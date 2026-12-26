import {pages} from '../lib/site'
import {catalogSnapshot} from '../lib/ecom.mjs'
import {offerUrl} from '../lib/catalog.mjs'
import {site,categoryURL,media} from '../lib/urls'
export const dynamic='force-dynamic'
export default async function sitemap(){
  const {categories,products}=await catalogSnapshot()
  return [
    ...pages.filter(p=>!['mein-konto','wishlist','kasse','warenkorb'].includes(p.slug)).map(p=>({url:site+(p.id===4593?'/':'/'+p.slug+'/')})),
    {url:site+'/angebot/'},
    ...categories.map(c=>({url:site+categoryURL(c)})),
    ...products.flatMap(p=>(p.variants.length?p.variants:[p]).map(v=>({
      url:site+offerUrl(p,v),images:v.images.map(i=>site+media(i))
    })))
  ]
}
