import {categories,pages,products} from '../lib/site'
import {offerUrl} from '../lib/catalog.mjs'
import {site,categoryURL,media} from '../lib/urls'
export default function sitemap(){
  return [
    ...pages.filter(p=>!['mein-konto','wishlist','kasse','warenkorb'].includes(p.slug)).map(p=>({url:site+(p.id===4593?'/':'/'+p.slug+'/')})),
    {url:site+'/angebot/'},
    ...categories.map(c=>({url:site+categoryURL(c)})),
    ...products.flatMap(p=>(p.variants.length?p.variants:[p]).map(v=>({
      url:site+offerUrl(p,v),images:v.images.map(i=>site+media(i))
    })))
  ]
}
