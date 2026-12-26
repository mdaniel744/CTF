// Read-only reconciliation. Run from the checkout with the CTF publishable key.
import assert from 'node:assert/strict'
import {fetchCatalog} from '../lib/ecom.mjs'
import {products,categories,dashboardSlug,offerUrl,withInventory} from '../lib/catalog.mjs'
import {site,categoryURL,media} from '../lib/urls.js'
import {reservations} from '../lib/storage.mjs'
const initial=process.argv.includes('--seed')
const origin=process.argv.find(a=>/^https?:/.test(a))
const raw={}
const data=await fetchCatalog(process.env.CTF_ECOM_PUBLIC_KEY,async(url,options)=>{
  const result=await fetch(url,options)
  if(result.ok)raw[url.pathname.split('/').at(-1)]=await result.clone().json()
  return result
})
const offers=p=>p.variants.length?p.variants:[p]
const count=data.products.flatMap(offers).length
assert.equal(raw.products.length,count,'Unmatched active ECOM offer')
assert.equal(raw.categories.length,data.categories.length,'Unmatched ECOM category')
assert.ok(count>0,'Empty catalog')
if(initial){
  assert.deepEqual(data.categories,categories)
  assert.equal(data.products.length,products.length)
  for(const [i,p] of products.entries()){
    const actual=data.products[i]
    for(const key of ['title','description','excerpt','attributes','categories','seoTitle','seoDescription'])
      assert.deepEqual(actual[key],p[key],p.sku+' '+key)
    assert.equal(offers(actual).length,offers(p).length)
    for(const [j,o] of offers(p).entries()){
      const row=raw.products.find(r=>r.sku===o.sku)
      assert.deepEqual(row.images,o.images.map(id=>site+media(id)))
      for(const key of ['sku','price','quantity','label','images'])
        assert.deepEqual(offers(actual)[j][key],o[key],o.sku+' '+key)
    }
  }
}
console.log('ECOM:',data.products.length,'models,',count,'SKUs,',data.categories.length,'categories,',
  raw.products.reduce((n,p)=>n+p.images.length,0),'photos,',raw.products.reduce((n,p)=>n+p.stock_quantity,0),'units')
if(origin){
  const read=async path=>{
    const response=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(12000)})
    assert.equal(response.status,200,path)
    return response.text()
  }
  for(const c of data.categories){
    const html=await read(categoryURL(c))
    assert.ok(html.includes('<h1>'+c.title+'</h1>'),c.slug)
    for(const p of data.products.filter(p=>p.categories.includes(c.slug))){
      assert.ok(html.includes('href="/produkt/'+p.slug+'/"'),c.slug+' / '+p.sku)
    }
  }
  for(const p of withInventory(reservations(),data.products))for(const o of offers(p)){
    const html=await read('/produkt/'+dashboardSlug(p,o)+'/')
    const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1])
    assert.equal(schema.sku,o.sku)
    assert.equal(schema.url,site+offerUrl(p,o))
    assert.equal(schema.offers.price,o.price.toFixed(2))
    assert.equal(schema.offers.availability,'https://schema.org/'+(o.stock?'InStock':'OutOfStock'))
    assert.deepEqual(schema.image,o.images.map(id=>site+media(id)))
  }
  console.log('Matched all storefront links, categories, prices, availability and images on',origin)
}
