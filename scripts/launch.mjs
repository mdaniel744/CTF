import {spawn,spawnSync} from 'node:child_process'
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs'
import {createServer} from 'node:net'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
process.env.CTF_STORE_LIVE='0'
process.env.NEXT_TELEMETRY_DISABLED='1'
const next='node_modules/next/dist/bin/next'
function run(...args){
  const result=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true})
  if(result.status!==0)process.exit(1)
}
function newerThan(file,time){
  const st=statSync(file)
  if(st.mtimeMs>time)return true
  return st.isDirectory()&&readdirSync(file).some(f=>newerThan(file+'/'+f,time))
}
const host='127.0.0.1'
function available(port){
  return new Promise(resolve=>{
    const check=createServer()
    check.once('error',()=>resolve(false))
    check.listen(port,host,()=>check.close(()=>resolve(true)))
  })
}
let port=4561
while(!await available(port))if(++port>4580)throw new Error('Ports 4561–4580 are busy')
// Each running preview must keep its own static assets and route manifests.
process.env.CTF_PREVIEW_PORT=String(port)
const dir='.next-preview-'+port
const build=dir+'/BUILD_ID', robots=dir+'/server/app/robots.txt.body'
const stamp=existsSync(build)?statSync(build).mtimeMs:0
run('scripts/previews.mjs')
const stale=!stamp||['app','lib','components','data','package-lock.json','next.config.mjs'].some(name=>newerThan(name,stamp))
if(stale||!existsSync(robots)||!readFileSync(robots,'utf8').includes('Disallow: /\n'))run(next,'build','--webpack')
const origin='http://'+host+':'+port+'/'
const child=spawn(process.execPath,[next,'start','-H',host,'-p',String(port)],{stdio:'inherit',windowsHide:true})
child.on('exit',code=>process.exit(code??1))
process.on('SIGINT',()=>child.kill())
process.on('SIGTERM',()=>child.kill())
for(let i=0;i<70;i++){
  try{
    const response=await fetch(origin,{signal:AbortSignal.timeout(1000)})
    if(response.ok&&(await response.text()).includes('CTF Container')){
      console.log('CTF preview ready at '+origin+' — keep this window open.')
      if(process.platform==='win32'&&!process.argv.includes('--no-open'))spawn('explorer.exe',[origin],{windowsHide:true,stdio:'ignore'}).unref()
      break
    }
  }catch{}
  if(i===69){child.kill();throw new Error('CTF did not respond at '+origin)}
  await sleep(300)
}
