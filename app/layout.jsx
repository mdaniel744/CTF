import './base.css'
import './store.css'
import localFont from 'next/font/local'
import {inventory} from '../lib/inventory'
import {makeCards,live} from '../lib/site'
import {site} from '../lib/urls'
import {Footer} from '../components/Shared'
import {Store} from '../components/Store'
import Header from '../components/Header'
const font=localFont({src:'../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2',display:'swap',weight:'100 900'})
export const metadata={
  metadataBase:new URL(site),title:'CTF Container',description:'Seecontainer aus Einmalfahrt und Gebrauchtbestand in 10, 20 und 40 Fuß. Deutschlandweite Lieferung und persönliche Beratung.',
  robots:{index:live,follow:true},icons:{icon:{url:'/ctf-icon.svg',type:'image/svg+xml',sizes:'any'},apple:'/ctf-apple.png'}
}
export default async function Layout({children}){
  const {products,categories}=await inventory()
  const cards=makeCards(products)
  return <html lang="de"><body className={font.className}>
    <a className="skip" href="#inhalt">Zum Inhalt springen</a>
    <Store cards={cards} categories={categories}>
      <Header/>
      <main id="inhalt">{children}</main>
    </Store>
    <Footer categories={categories}/>
  </body></html>
}
