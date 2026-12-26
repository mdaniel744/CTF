import {site} from '../lib/urls'
import {live} from '../lib/site'
export default function robots(){
  return {rules:{userAgent:'*',disallow:live?['/api/','/mein-konto/','/wishlist/','/vergleich/']:['/']},sitemap:site+'/sitemap.xml'}
}
