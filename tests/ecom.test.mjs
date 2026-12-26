import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {categories,products,withInventory,dashboardSlug,redirects,offerUrl} from '../lib/catalog.mjs'
import {storeId,fetchCatalog,matchCatalog,catalogSnapshot} from '../lib/ecom.mjs'
import {site,media} from '../lib/urls.js'
import {POST} from '../app/api/store/route.js'

const groups=categories.map(c=>({...c,name:c.title,store_id:storeId}))
const rows=products.flatMap(p=>(p.variants.length?p.variants:[p]).map(o=>({
  sku:o.sku,slug:dashboardSlug(p,o),store_id:storeId,category_id:groups.find(g=>g.slug===p.categories.at(-1)).id,
  attributes:{...p.attributes,Farbe:o.label||p.attributes.Farbe,Kategorien:p.categories.join(', ')},
  price:Number((o.price/1.19).toFixed(4)),stock_quantity:o.quantity,images:o.images.map(i=>site+media(i)),
  status:'active',condition:'used',currency:'EUR',name:p.title,description:p.description,short_description:p.excerpt
})))
function mockRead(url,options){
  assert.equal(url.searchParams.get('store_id'),'eq.'+storeId)
  assert.equal(options.headers.apikey,'sb_publishable_test')
  assert.equal(options.redirect,'error')
  if(url.pathname.endsWith('/categories'))return Response.json(groups)
  assert.equal(url.searchParams.get('status'),'eq.active')
  return Response.json(rows)
}
test('the ECOM catalog round-trips every price, category, SKU, color, link and photograph',async()=>{
  const mapped=await fetchCatalog('sb_publishable_test',mockRead)
  assert.deepEqual(mapped.categories,categories)
  assert.equal(mapped.products.length,21)
  assert.equal(new Set(rows.map(r=>r.slug)).size,22)
  for(const [i,p] of mapped.products.entries()){
    const expected=products[i]
    for(const key of ['sku','price','title','images','categories','attributes','description','excerpt'])assert.deepEqual(p[key],expected[key])
    for(const [j,o] of p.variants.entries()){
      for(const key of ['sku','price','quantity','label','images'])assert.deepEqual(o[key],expected.variants[j][key])
      const url='/produkt/'+dashboardSlug(p,o)+'/'
      assert.equal(redirects[url]||url,offerUrl(p,o))
    }
  }
})
test('an archived SKU cannot return via local defaults and foreign or duplicate rows are rejected',async()=>{
  const copy=structuredClone(rows)
  copy[0].description='<p onclick="bad">Text</p><img src=x onerror="bad"><script>bad()</script>'
  copy[0].sale_price=1000
  copy[0].stock_quantity=1
  const data=matchCatalog(copy.slice(0,-1),groups)
  assert.equal(data.products.length,20)
  assert.equal(data.products[0].price,1190)
  assert.doesNotMatch(data.products[0].description,/onclick|script|img/)
  assert.equal(withInventory(new Map([[10556,1]]),data.products)[0].stock,false)
  assert.throws(()=>matchCatalog([...rows,rows[0]],groups))
  assert.throws(()=>matchCatalog([{...rows[0],store_id:'elsewhere'}],groups))
  await assert.rejects(fetchCatalog('sb_secret_disabled',mockRead))
})
test('connected orders recheck prices and reserve exactly once against dashboard stock',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'ctf-ecom-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  Object.assign(process.env,{CTF_STORE_DIR:folder,CTF_STORE_LIVE:'1',CTF_ECOM:'1',CTF_ECOM_PUBLIC_KEY:'sb_publishable_test',CTF_WEBHOOK_URL:''})
  const http=t.mock.method(globalThis,'fetch',mockRead)
  const body={name:'Test',email:'test@example.invalid',type:'order',street:'Testweg 1',zip:'10115',city:'Berlin',
    terms:true,expectedTotal:5950,items:[{id:10556,qty:5}],requestId:randomUUID()}
  const send=data=>POST(new Request('https://ctfcontainer.de/api/store/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}))
  rows[0].price=1000
  rows[0].stock_quantity=5
  assert.equal((await send({...body,expectedTotal:7000})).status,409)
  const first=await (await send(body)).json()
  assert.equal(first.totals.total,5950)
  assert.equal((await (await send(body)).json()).reference,first.reference)
  assert.equal((await send({...body,requestId:randomUUID()})).status,409)
  http.mock.mockImplementation(()=>Response.json({},{status:503}))
  assert.equal((await send({...body,requestId:randomUUID()})).status,503)
  process.env.CTF_STORE_LIVE='0'
  assert.equal((await catalogSnapshot()).products,products)
})
