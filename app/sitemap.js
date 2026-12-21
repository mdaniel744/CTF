import {categories,pages,products,tags} from '../lib/site'
import {site,productURL,categoryURL,tagURL,media} from '../lib/urls'
export default function sitemap(){
  return [
    ...pages.filter(p=>!['mein-konto','wishlist','kasse','warenkorb'].includes(p.slug)).map(p=>({url:site+(p.id===4593?'/':'/'+p.slug+'/')})),
    {url:site+'/angebot/'},
    ...categories.map(c=>({url:site+categoryURL(c)})),
    ...products.map(p=>({url:site+productURL(p),images:p.images.map(i=>site+media(i))})),
    ...tags.map(t=>({url:site+tagURL(t)}))
  ]
}
