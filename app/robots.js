import {site} from '../lib/urls'
import {live} from '../lib/site'
export default function robots(){
  return {rules:{userAgent:'*',disallow:live?['/api/','/kasse/','/mein-konto/','/warenkorb/','/wishlist/','/vergleich/']:['/']},sitemap:site+'/sitemap.xml'}
}
