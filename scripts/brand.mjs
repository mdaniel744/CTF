// Shared source for the full-color header, the dark footer and touch icon.
import {readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
const asset=name=>new URL('../public/'+name,import.meta.url)
const source=await readFile(asset('ctf-container.svg'),'utf8')
const light=source.replace('#0b203a','#ffffff')
  .replace(/(<g id="wordmark"[^>]*?)#0055b7/,'$1#ffffff')
  .replace('#0055b7','#4099ff').replace('#063f91','#0055b7')
await writeFile(asset('ctf-container-light.svg'),light)
const icon=await sharp(await readFile(asset('ctf-icon.svg')),{density:200})
  .resize(152,152).extend({top:14,bottom:14,left:14,right:14,background:'#fff'})
  .flatten({background:'#fff'}).png().toBuffer()
await writeFile(asset('ctf-apple.png'),icon)
