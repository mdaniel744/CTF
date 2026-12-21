// Derivatives are disposable. Generate them once per checkout, before serving HTML.
import sharp from 'sharp'
import fs from 'node:fs/promises'
import catalog from '../data/catalog.json' with { type: 'json' }

const media=new URL('../public/media/',import.meta.url)
const thumbs=new URL('../public/thumb/',import.meta.url)
await fs.mkdir(thumbs,{recursive:true})
const offers=catalog.products.flatMap(p=>[p,...p.variants])
const gallery=new Set(offers.flatMap(offer=>offer.images))
const sizes=new Set([...offers.flatMap(offer=>offer.images.slice(0,2)),41,10478,10480,10487,10514,10516,10517,10518,10520,10554])
const queue=[...new Set([...gallery,...sizes])]
async function update(){
  while(queue.length){
    const n=queue.shift()
    const original=new URL(n+'.webp',media)
    const stat=await fs.stat(original)
    async function make(target,options,quality){
      const old=await fs.stat(target).catch(()=>null)
      if(old?.size&&old.mtimeMs>=stat.mtimeMs)return
      const img=await sharp(await fs.readFile(original)).resize(options).webp({quality}).toBuffer()
      await fs.writeFile(target,img)
    }
    if(gallery.has(n))await make(new URL(n+'.webp',thumbs),{width:174,height:132,fit:'cover'},73)
    if(sizes.has(n))await make(new URL(n+'-sm.webp',media),{width:n<10555?780:540,withoutEnlargement:true},80)
  }
}
await Promise.all(Array.from({length:4},update))
console.log('CTF •',gallery.size,'gallery thumbnails and',sizes.size,'previews ready')
