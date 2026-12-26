import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {products,selectOffer,withInventory} from '../lib/catalog.mjs'
import pages from '../data/pages.json' with {type:'json'}
import {merchant} from '../lib/merchant.mjs'
import {productSchema} from '../lib/product-schema.mjs'
import {prepareSubmission} from '../lib/checkout.mjs'
import {reservations,store,inbox} from '../lib/storage.mjs'
import {quoteModels} from '../lib/quote-picker.mjs'

const directory=mkdtempSync(join(tmpdir(),'ctf-stock-'))
process.env.CTF_STORE_DIR=directory
process.env.CTF_STORE_LIVE='0'
after(()=>rmSync(directory,{recursive:true,force:true}))
const buyer={name:'Test Bestellung',email:'test@example.invalid',street:'Testweg 1',city:'Berlin',zip:'10115',terms:true}
const order=(items,other={})=>prepareSubmission({...buyer,type:'order',requestId:randomUUID(),items,...other},products)
const line=(qty,id=10595)=>({id:10575,variantId:id,qty})

test('one consistent legal seller, costs and consumer information',()=>{
  const page=slug=>pages.find(p=>p.slug===slug).html
  for(const [key,value] of Object.entries(merchant))assert.ok(page(key==='foundingDate'?'ueber-uns':'impressum').includes(value),value)
  for(const name of ['agb','datenschutzerklaerung','kontakt','ueber-uns','erstattungen-rueckgaben'])
    for(const key of ['legalName','street','postalCode','city','email','telephone'])assert.ok(page(name).includes(merchant[key]),name+' '+key)
  assert.doesNotMatch(JSON.stringify(pages),/Kreuznach|204207|Wolfsburg|570 EUR|Fallersleben|CTF Container GmbH|Cookie-Richtlinie/)
  assert.match(page('erstattungen-rueckgaben'),/bis zu 420 € pro Container/)
  assert.match(page('erstattungen-rueckgaben'),/14 Tagen/)
  assert.match(page('versand-und-lieferung'),/Standardentladung/)
})
test('22 distinct used offers with stable URLs, German delivery, color-specific photos and SKUs',()=>{
  const all=withInventory(new Map())
  const offers=all.flatMap(p=>(p.variants.length?p.variants:[p]).map(o=>productSchema(p,o)))
  assert.equal(offers.length,22)
  for(const key of ['sku','url'])assert.equal(new Set(offers.map(o=>o[key])).size,22)
  for(const {offers:o,url} of offers){
    assert.equal(o.url,url)
    assert.equal(o.itemCondition,'https://schema.org/UsedCondition')
    assert.equal(o.shippingDetails.shippingRate.value,0)
    assert.equal(o.seller.legalName,merchant.legalName)
    assert.equal(o.availability,'https://schema.org/InStock')
  }
  assert.doesNotMatch(JSON.stringify(all),/Typische Suchanfragen|Neu \(Einmalfahrt\)|neu oder gebraucht/)
  for(const id of [10584,10585,10605,10606])assert.equal(all.find(p=>p.id===id).attributes.Höhe,'Standardhöhe')
  const variable=all.find(p=>p.id===10575)
  const blue=selectOffer(variable),grey=selectOffer(variable,'10595')
  assert.equal(selectOffer(variable,'invalid'),null)
  assert.equal(blue.price,1800)
  assert.equal(grey.price,1840)
  assert(!blue.images.some(i=>grey.images.includes(i)))
  assert.equal(grey.images[0],10632)
  assert.equal(all.find(p=>p.id===10587).images[0],10996)
})
test('German shipping and international billing remain separate, including nonnumeric postal codes',()=>{
  const billing={separateBilling:true,billingName:'Test Invoice',billingStreet:'1 King Street',billingZip:'W1A 1AA',billingCity:'London',billingCountry:'United Kingdom'}
  const result=order([line(1)],billing)
  assert.equal(result.billingZip,'W1A 1AA')
  assert.equal(result.zip,'10115')
  assert.equal(result.country,'DE')
  assert.equal(result.totals.total,1840)
  assert.equal(result.totals.shipping,0)
  assert.throws(()=>order([line(1)],{...billing,zip:'W1A 1AA'}))
  assert.throws(()=>order([line(1)],{...billing,billingCountry:''}))
  assert.throws(()=>order([line(1)],{...billing,billingCountry:'Deutschland'}))
  assert(!('billingName' in order([line(1)],{...billing,separateBilling:false})))
})
test('orders reserve atomically per color, retries and quote requests do not oversell',async()=>{
  assert.throws(()=>order([line(2),line(3)]))
  const original=order([line(3)])
  const race=await Promise.allSettled([store(original),store(order([line(3)]))])
  assert.deepEqual(race.map(r=>r.status),['fulfilled','rejected'])
  assert.equal(race[1].reason.status,409)
  assert.deepEqual(await store(original),race[0].value)
  await assert.rejects(store(order([line(1,10591),line(2)])),{status:409})
  assert.equal(reservations().get(10591),undefined)
  await store(order([line(1)]))
  await store(order([line(7)],{type:'quote'}))
  assert.equal(inbox().length,3)
  const latest=withInventory(reservations())
  const p=latest.find(p=>p.id===10575)
  assert.equal(p.variants[0].quantity,4)
  assert.equal(p.variants[1].quantity,0)
  assert.equal(productSchema(p,p.variants[1]).offers.availability,'https://schema.org/OutOfStock')
  assert.equal(quoteModels(latest).length,22)
})
test('a withdrawal preserves the original statement and timestamp on retries, without touching stock',async()=>{
  const body={...buyer,type:'withdrawal',requestId:randomUUID(),message:'Artikel A aus Auftrag 123'}
  const first=await store(prepareSubmission(body,products))
  assert.equal(first.created,inbox(first.reference).created)
  assert.equal(inbox(first.reference).message,body.message)
  assert.deepEqual(first,await store(prepareSubmission(body,products)))
  assert.throws(()=>prepareSubmission({...body,message:' '},products))
})
