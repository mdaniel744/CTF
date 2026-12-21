import {notFound} from 'next/navigation'
import {pages,meta,plain} from '../../lib/site'
import {media} from '../../lib/urls'
import {Crumbs,Copy,legal} from '../../components/Shared'
const content=pages.filter(p=>p.html&&![14,4593].includes(p.id))
export const generateStaticParams=()=>content.map(p=>({archive:p.slug}))
export const dynamicParams=false
async function get(params){const {archive}=await params;return content.find(p=>p.slug===archive)||notFound()}
export async function generateMetadata({params}){
 const p=await get(params)
 return meta(p.seoTitle||p.title,'/'+p.slug+'/',p.seoDescription||plain(p.html).slice(0,152),p.images[0])
}
export default async function Article({params}){
 const p=await get(params)
 return <><Crumbs title={p.title}/><div className="wrap page">
    <h1>{p.title}</h1>
    <div className="document">
      <article>
        {p.images.length>0&&<img className="article-photo" width="840" height="320" src={media(p.images[0])} alt={p.title+' – CTF Container'}/>}
        <Copy html={p.html}/>
      </article>
      <aside className="box"><h3>Informationen</h3>
        {legal.map(([slug,label])=><a key={slug} aria-current={p.slug===slug?'page':undefined} href={'/'+slug+'/'}>{label}</a>)}
        <a className="btn full" href="/kontakt/">Kontakt aufnehmen</a>
      </aside>
    </div></div></>
}
