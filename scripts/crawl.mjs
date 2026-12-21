import catalog from '../data/catalog.json' with {type:'json'}
import pages from '../data/pages.json' with {type:'json'}
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {productURL,categoryURL,tagURL,site} from '../lib/urls.js'
const base=process.argv[2]||'http://127.0.0.1:4561'
const paths=[...pages.filter(p=>p.type==='page').map(p=>p.id===4593?'/':'/'+p.slug+'/'),...catalog.categories.map(categoryURL),...catalog.products.map(productURL),...catalog.tags.map(tagURL),'/angebot/','/vergleich/']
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
 assert.equal((html.match(/<h1\b/g)||[]).length,1,'expected one heading')
 assert(html.includes('rel="canonical" href="'+site+path+'"'),'canonical')
 if(!['/kasse/','/warenkorb/','/mein-konto/','/vergleich/','/wishlist/'].includes(path))assert(sitemap.includes('<loc>'+site+path+'</loc>'),'sitemap')
 for(const [_,link] of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)){
   const file=link.split('?')[0]
   if(/\.(?:webp|png|js|css|woff2)$/.test(file))assets.add(file)
   else if(!all.has(file))errors.push([path,'unknown link '+file])
 }
 for(const [,json] of html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g))JSON.parse(json)
 if(path==='/')console.log('Homepage gzip HTML bytes:',gzipSync(html).length)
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
