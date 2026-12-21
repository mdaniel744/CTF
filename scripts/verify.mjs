// Exercise the built server against an isolated test database only.
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {randomUUID} from 'node:crypto'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const host='127.0.0.1'
const probe=createServer().listen(0,host)
await once(probe,'listening')
const port=probe.address().port
probe.close()
const origin='http://'+host+':'+port
const directory=await mkdtemp(join(tmpdir(),'ctf-verify-'))
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H',host,'-p',String(port)],{
  env:{...process.env,CTF_STORE_DIR:directory,CTF_STORE_LIVE:'0',CTF_WEBHOOK_URL:'',NEXT_TELEMETRY_DISABLED:'1'},
  windowsHide:true,stdio:'inherit'
})
const exited=once(server,'exit')
try{
  let response
  for(let attempt=0;attempt<70&&server.exitCode===null;attempt++){
    try{response=await fetch(origin+'/api/account/');break}catch{await pause(250)}
  }
  assert(response&&response.ok,'Server unavailable')
  assert.equal((await response.json()).preview,true)
  process.argv[2]=origin
  await import('./crawl.mjs')
  const aliases={
    '/erstattungen_rueckgaben/':'/erstattungen-rueckgaben/',
    '/produkt/20ft-high-cube-container-rot/':'/produkt/20-fuss-high-cube-container-rot/',
    '/shop/page/2/':'/shop/'
  }
  for(const [path,expected] of Object.entries(aliases)){
    const res=await fetch(origin+path,{redirect:'manual'})
    assert.equal(res.status,308,path)
    assert.equal(new URL(res.headers.get('location'),origin).pathname,expected)
  }
  const missing=await fetch(origin+'/produkt/kein-container/')
  assert.equal(missing.status,404)
  const person={name:'Test Shop',email:'qa@example.invalid'}
  const post=async (route,body,cookie='')=>fetch(origin+'/api/'+route+'/',{
    method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',cookie},body:JSON.stringify(body)})
  const account=await post('account',{...person,action:'register',password:randomUUID()})
  assert.equal(account.status,200)
  const cookie=account.headers.get('set-cookie').split(';')[0]
  const body={...person,preview:true,type:'order',street:'Testweg 1',city:'Berlin',zip:'10115',terms:true,
    requestId:randomUUID(),items:[{id:10575,variantId:10595,qty:2,price:1}]}
  const order=await (await post('store',body,cookie)).json()
  assert(order.preview&&order.reference)
  const again=await (await post('store',body,cookie)).json()
  assert.deepEqual(order,again)
  const guest={...body,requestId:randomUUID()}
  const purchase=await (await post('store',guest)).json()
  assert(purchase.preview&&purchase.reference!==order.reference)
  assert.equal(purchase.totals.total,4250)
  assert.equal(purchase.items[0].variant,'RAL 7040')
  assert.deepEqual(await (await post('store',guest)).json(),purchase)
  const quote={...person,type:'quote',preview:true,requestId:randomUUID(),items:guest.items}
  const productQuote=await (await post('store',quote)).json()
  assert(productQuote.preview&&productQuote.reference)
  assert.equal(productQuote.items[0].qty,2)
  assert.equal(productQuote.items[0].variant,'RAL 7040')
  const cart={...quote,requestId:randomUUID(),items:[...quote.items,{id:10556,qty:3}]}
  const cartQuote=await (await post('store',cart)).json()
  assert.deepEqual(cartQuote.items.map(i=>i.qty),[2,3])
  assert.deepEqual(await (await post('store',cart)).json(),cartQuote)
  assert.equal((await post('store',{...guest,requestId:randomUUID(),terms:false})).status,400)
  assert.equal((await post('store',{...quote,requestId:randomUUID(),items:[]})).status,400)
  assert.equal((await post('store',{...quote,requestId:randomUUID(),preview:false})).status,409)
  const history=await (await fetch(origin+'/api/account/',{headers:{cookie}})).json()
  assert.equal(history.account.orders.length,1)
  assert.equal(history.account.orders[0].totals.total,4250)
  for(const type of ['contact','quote']){
    const reply=await (await post('store',{...person,type,requestId:randomUUID(),message:'Vorschau'})).json()
    assert(reply.preview&&reply.reference)
  }
  console.log('Verified redirects, 404, account, guest checkout, variant, totals, retry, invalid inputs, contact and quotes.')
}finally{
  if(server.exitCode===null)server.kill()
  await exited
  await rm(directory,{recursive:true,force:true})
}
