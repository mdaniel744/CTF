// Build responsive local WebP versions without a request-time image server.
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('../', import.meta.url))
const catalog=JSON.parse(await fs.readFile(path.join(root,'data/catalog.json')))
const dir=path.join(root,'public/media')
await fs.mkdir(dir,{recursive:true})
const previews=new Set(catalog.products.flatMap(p=>[p,...p.variants].flatMap(v=>v.images.slice(0,2))))
const keys=new Set([23,41,10478,10480,10487,10514,10516,10517,10518,10520,10554,...catalog.categories.map(c=>c.image)])
for(const p of catalog.products) for(const v of [p,...p.variants]) for(const n of v.images) keys.add(n)
const queue=[...keys]
async function processImages(){
  while(queue.length) {
    const n=queue.shift()
    const source=path.join(process.argv[2], String(n))
    const resize=async (width,q,suffix='')=>sharp(source).rotate().resize({width,withoutEnlargement:true})
       .webp({quality:q,effort:4}).toFile(path.join(dir,n+suffix+'.webp'))
    await resize(n===23?540:n>11090?440:n<10555?1680:1280,n===23?98:83)
    if(previews.has(n)||n<10555&&n!==23) await resize(n<10555?780:540,80,'-sm')
  }
}
await Promise.all(Array.from({length:4},processImages))
console.log('Generated WebP for',keys.size,'attachments')
