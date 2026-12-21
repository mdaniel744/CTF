import { Resolver } from 'node:dns/promises'
import { networkInterfaces } from 'node:os'

const ip = '209.74.72.36'
if (!Object.values(networkInterfaces()).flat().some(a=>a.address===ip)) throw Error('Incorrect deployment host')

async function ready(host,server) {
  const dns = new Resolver({ timeout: 3500, tries: 2 })
  if (server) dns.setServers([server])
  const query = async type => {
    try { return await dns.resolve(host,type) }
    catch(e){ if(e.code==='ENODATA'||e.code==='ENOTFOUND')return []; throw e }
  }
  const [a,aaaa] = await Promise.all([query('A'),query('AAAA')])
  console.error(host,server||'system',a,aaaa)
  return a.length>0 && a.every(x=>x===ip) && !aaaa.length
}

for (const host of ['ctfcontainer.de','www.ctfcontainer.de']) {
  const checks = await Promise.all([ready(host),ready(host,'1.1.1.1').catch(()=>false),ready(host,'8.8.8.8').catch(()=>false)])
  if (checks[0] && (checks[1]||checks[2])) console.log(host)
}
