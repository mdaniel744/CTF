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
import {inbox} from '../lib/storage.mjs'
const host='127.0.0.1'
const probe=createServer().listen(0,host)
await once(probe,'listening')
const port=probe.address().port
probe.close()
const origin='http://'+host+':'+port
const directory=await mkdtemp(join(tmpdir(),'ctf-verify-'))
// The read-only inbox and the spawned server must both use the disposable database.
Object.assign(process.env,{CTF_STORE_DIR:directory,CTF_STORE_LIVE:'0',CTF_WEBHOOK_URL:'',NEXT_TELEMETRY_DISABLED:'1'})
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H',host,'-p',String(port)],{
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
    '/produkt/20ft-high-cube-container-rot/':'/produkt/20-fuss-container-verkehrsrot/',
    '/shop/page/2/':'/shop/',
    '/media/23.webp':'/ctf-container.svg',
    '/favicon.png':'/ctf-apple.png'
  }
  for(const [path,expected] of Object.entries(aliases)){
    const res=await fetch(origin+path,{redirect:'manual'})
    assert.equal(res.status,308,path)
    assert.equal(new URL(res.headers.get('location'),origin).pathname,expected)
  }
  for(const asset of ['/media/10487.webp','/media/10487-sm.webp','/terminal-960.webp','/terminal-1560.webp','/terminal-2160.webp']){
    const response=await fetch(origin+asset,{method:'HEAD',redirect:'manual'})
    assert.equal(response.status,404,asset)
  }
  const missing=await fetch(origin+'/produkt/kein-container/')
  assert.equal(missing.status,404)
  const person={name:'Test Shop',email:'qa@example.invalid'}
  const post=async (route,body,cookie='')=>fetch(origin+'/api/'+route+'/',{
    method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',cookie},body:JSON.stringify(body)})
  const account=await post('account',{...person,action:'register',password:randomUUID()})
  assert.equal(account.status,200)
  const cookie=account.headers.get('set-cookie').split(';')[0]
  let count=0
  async function submitAndRetry(body,session=''){
    const payload={...person,preview:true,requestId:randomUUID(),...body}
    const first=await post('store',payload,session)
    assert.equal(first.status,200,body.type)
    const reply=await first.json()
    assert(reply.ok&&reply.preview&&reply.reference)
    const retry=await post('store',payload,session)
    assert.equal(retry.status,200)
    assert.deepEqual(await retry.json(),reply)
    count++
    assert.equal(inbox().length,count,'each original and retry should produce just one record')
    const saved=inbox(reply.reference)
    assert.equal(saved.requestId,payload.requestId)
    assert.equal(saved.type,payload.type)
    assert.equal(saved.notification,'local')
    return saved
  }
  async function reject(body,status=400){
    const res=await post('store',{...person,preview:true,requestId:randomUUID(),...body})
    assert.equal(res.status,status,body.type)
    const reply=await res.json()
    assert(reply.ok===false&&reply.error)
    assert.equal(inbox().length,count,'rejected submissions must not be saved')
  }
  const grey={id:10575,variantId:10595,qty:2}
  const blue={id:10575,variantId:10591,qty:3}
  const standard={id:10556,variantId:null,qty:1}
  const cart=[grey,standard]
  const checkout={type:'order',street:'Testweg 1',city:'Berlin',zip:'10115',terms:true,items:cart}
  const quote={type:'quote',message:'',items:[blue]}
  const selection=record=>record.items.map(({id,variantId,qty,variant})=>({id,variantId,qty,variant}))
  const expectedCart=[{...grey,variant:'RAL 7040'},{...standard,variant:null}]
  // Guests can order or request a quote without a session, even with an existing account email.
  const guest=await submitAndRetry(checkout)
  assert.deepEqual(selection(guest),expectedCart)
  assert.equal(guest.totals.total,5080)
  assert.equal(guest.paymentStatus,'unpaid')
  const productQuote=await submitAndRetry(quote)
  assert.deepEqual(selection(productQuote),[{...blue,variant:'RAL 5010'}])
  const cartQuote=await submitAndRetry({...quote,items:cart})
  assert.deepEqual(selection(cartQuote),expectedCart)
  await reject({...checkout,items:[]})
  await reject({...checkout,terms:false})
  await reject({...checkout,zip:'1234'})
  await reject({...quote,items:[],message:'  '})
  await reject({...quote,email:'test@invalid'})
  await reject({...quote,items:[{...blue,variantId:null}]})
  await reject({...quote,items:[{...blue,qty:0}]})
  await reject({...quote,requestId:productQuote.requestId,items:[grey]},409)
  const order=await submitAndRetry({...checkout,items:[{...grey,price:1}]},cookie)
  const history=await (await fetch(origin+'/api/account/',{headers:{cookie}})).json()
  assert.equal(history.account.orders.length,1)
  assert.equal(history.account.orders[0].reference,order.reference)
  assert.equal(history.account.orders[0].totals.total,3680)
  const withdrawal=await submitAndRetry({type:'withdrawal',message:'Testauftrag 123'})
  assert.equal(withdrawal.message,'Testauftrag 123')
  await reject({type:'withdrawal',message:'  '})
  await reject({...checkout,items:[{...grey,qty:1}]},409)
  const greyPage=await fetch(origin+'/produkt/20-fuss-high-cube-seecontainer/?variante=10595')
  assert((await greyPage.text()).includes('https://schema.org/OutOfStock'))
  const intl=await submitAndRetry({...checkout,items:[standard],separateBilling:true,billingCountry:'France',billingName:'Test',billingStreet:'1 rue du Test',billingCity:'Paris',billingZip:'75001'})
  assert.equal(intl.billingCountry,'France')
  assert.equal(intl.totals.shipping,0)
  for(const type of ['contact','quote']){
    await submitAndRetry({type,message:'Vorschau'})
  }
  await reject({...checkout,preview:false},409)
  console.log('Verified redirects, 404, guest and account checkout, quote selections, totals, validation, billing, stock, withdrawals, preview mode, retries and contact.')
}finally{
  if(server.exitCode===null)server.kill()
  await exited
  await rm(directory,{recursive:true,force:true})
}
