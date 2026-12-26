import * as catalog from '../lib/catalog.mjs'
import pages from '../data/pages.json' with {type:'json'}
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {productURL,categoryURL,tagURL,site,money} from '../lib/urls.js'
const base=process.argv[2]||'http://127.0.0.1:4561'
const paths=[...pages.filter(p=>p.type==='page').map(p=>p.id===4593?'/':'/'+p.slug+'/'),...catalog.categories.map(categoryURL),...catalog.products.map(productURL),...catalog.tags.map(tagURL),'/angebot/','/vergleich/','/widerruf/',...catalog.products.flatMap(p=>p.variants.slice(1).map(v=>catalog.offerUrl(p,v)))]
const all=new Set(paths), assets=new Set(), errors=[]
async function parallel(queue,fn){
 const todo=[...queue]
 async function worker(){
  while(todo.length){
    const path=todo.shift()
    try{await fn(path)}catch(e){errors.push([path,e.message])}
  }
 }
 await Promise.all(Array.from({length:5},worker))
}
const sitemap=await (await fetch(base+'/sitemap.xml')).text()
await parallel(paths,async path=>{
 const res=await fetch(base+path,{redirect:'manual'})
 assert.equal(res.status,200)
 const html=await res.text()
 assert(html.includes('src="/ctf-container.svg"')&&html.includes('src="/ctf-container-light.svg"'),'missing header or footer identity')
 assert(html.includes('href="/ctf-icon.svg"'),'missing browser icon')
 assert(!/CTF Container(?: |-)Terminal|Fallersleben|Wolfsburg|Bad Kreuznach|Nikolaus-Otto-Straße|HRB 204207|DE290745803|\/media\/(?:23|10487)\.webp|terminal-\d+\.webp/i.test(html),'retired identity')
 if(path==='/ueber-uns/')assert(html.includes('CTF UG (haftungsbeschränkt) wurde 2013 gegründet'),'company founding year')
 assert.equal((html.match(/<h1\b/g)||[]).length,1,'expected one heading')
 assert(html.includes('rel="canonical" href="'+site+path+'"'),'canonical')
 if(path.startsWith('/produkt-schlagwort/')||path==='/widerruf/'){
   assert(!sitemap.includes('<loc>'+site+path+'</loc>'),'unexpected in sitemap')
   assert(html.includes('noindex'),'hidden archive')
 }else if(!['/kasse/','/warenkorb/','/mein-konto/','/vergleich/','/wishlist/'].includes(path))assert(sitemap.includes('<loc>'+site+path+'</loc>'),'sitemap')
 for(const [_,link] of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)){
   const file=link.split('?')[0]
   if(/\.(?:webp|png|svg|js|css|woff2)$/.test(file))assets.add(file)
   else if(!all.has(file))errors.push([path,'unknown link '+file])
 }
 for(const [,json] of html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g))JSON.parse(json)
 if(path.startsWith('/produkt/')){
   const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1])
   assert.equal(schema.offers.url,site+path)
   assert.equal(schema.offers.shippingDetails.shippingRate.value,0)
   assert.equal(schema.offers.itemCondition,'https://schema.org/UsedCondition')
   if(path.includes('variante=10595')){
     assert(Number(schema.offers.price)>0)
     assert.equal(schema.sku,'10405-10595')
     assert(html.includes('src="/media/10632.webp"'))
     assert(html.includes(money(Number(schema.offers.price)).split(/\s/)[0]))
   }
 }
 if(path==='/angebot/'){
   assert(html.includes('class="quote-picker"')&&html.includes('Ohne Modell anfragen'),'missing quote picker')
   for(const size of ['10 Fuß','20 Fuß','40 Fuß'])assert(html.includes('>'+size+'</button>'),'missing quote size '+size)
   assert(!html.includes('Beratung zur Auswahl</option>'),'old quote dropdown still present')
 }
 if(path==='/'){
   const head=html.split(/<body\b/i,1)[0].match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||''
   assert.match(head,/<meta name="google-site-verification" content="uYNSD9s67byixohxYpj3RezrfafYaf2oK5BvAdbR4Wg"\s*\/?>/,'Google verification missing from homepage head')
   assert.equal((html.match(/<meta name="google-site-verification"/g)||[]).length,1,'duplicate verification tags')
   assert(html.includes('"foundingDate":"2013"'),'missing company founding year')
   assert(html.includes('"logo":"'+site+'/ctf-container.svg"'),'wrong organization logo')
   const header=html.match(/<header\b.*?<\/header>/s)?.[0]||''
   const cards=html.match(/<section class="wrap types".*?<\/section>/s)?.[0]||''
   const hero=html.match(/<section class="hero".*?<\/section>/s)?.[0]||''
   assert(hero.includes('src="/media/10871.webp"'),'expected unbranded container photograph')
   assert(!/terminal-|lucide-arrow|lucide-chevron/.test(hero+cards),'unexpected banner art or arrow')
   for(const category of catalog.categories){
     const artwork='src="/media/'+category.image+'.webp"'
     assert(header.includes(artwork)&&cards.includes(artwork),'missing WooCommerce image for '+category.slug)
   }
   assert(header.includes('aria-controls="category-menu"')&&header.includes('id="category-menu"'))
   console.log('Homepage gzip HTML bytes:',gzipSync(html).length)
 }
 if(path==='/produktkategorie/20fuss-container/'||path==='/shop/'){
   const panel=html.match(/<aside class="filter-panel".*?<\/aside>/s)?.[0]||''
   for(const field of ['Größe / Länge','Containertyp','Höhe','Zustand','Farbe','Boden','Preis']){
     assert(panel.includes(field),'missing selection group '+field)
   }
   assert(panel.includes('Garagencontainer')&&panel.includes('Sperrholzboden'),'missing product options')
   if(path!=='/shop/')assert(panel.includes('aria-current="page"')&&panel.includes('/produktkategorie/40fuss-container/'),'missing size switch')
 }
 if(path==='/shop/'){
   const sidebar=html.match(/<aside class="filter-panel".*?<\/aside>/s)?.[0]||''
   assert(sidebar.includes('type="checkbox"')&&sidebar.includes('type="range"'),'missing catalog filter controls')
   assert.equal((html.match(/<article class="card">/g)||[]).length,catalog.products.length,'catalog size')
   assert(html.includes('aria-haspopup="dialog"'),'missing mobile filter button')
 }
})
for(const p of catalog.products)for(const v of [p,...p.variants])for(const id of v.images){
 assets.add('/media/'+id+'.webp')
 assets.add('/thumb/'+id+'.webp')
}
await parallel(assets,async path=>{
 const r=await fetch(base+path,{method:'HEAD'})
 assert.equal(r.status,200)
 assert(!r.headers.get('content-type')?.includes('text/html'))
})
console.log(paths.length,'pages,',assets.size,'assets checked,',errors.length,'issues')
if(errors.length){console.log(errors.slice(0,15));process.exitCode=1}
