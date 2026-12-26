import imported from '../data/catalog.json' with {type:'json'}

// Original WordPress post IDs stay stable for existing links and order history.
export const aliases = {
  10556:'10-fuss-schiffscontainer-enzianblau',
  10575:'20-fuss-high-cube-seecontainer',
  10584:'10-fuss-lagercontainer-anthrazitgrau',
  10585:'10-fuss-lagercontainer-verkehrsrot',
  10587:'gebrauchter-20-fuss-container-weiss',
  10589:'20-fuss-containergarage-fenstergrau',
  10599:'gebrauchter-20-fuss-seecontainer-blau',
  10603:'20-fuss-containergarage-anthrazitgrau',
  10605:'20-fuss-container-gruen-6m',
  10606:'20-fuss-container-verkehrsrot',
}
export const redirects=Object.fromEntries(imported.products.filter(p=>aliases[p.id]).map(p=>[
  '/produkt/'+p.slug+'/', '/produkt/'+aliases[p.id]+'/'
]))
// Four units is the confirmed lower bound per sellable finish at cutover.
// Restocks are separate adjustments so outstanding orders survive releases.
export const opening=4
export const products=imported.products.map(source=>{
  const p={...source,slug:aliases[source.id]||source.slug,sku:source.sku||'CTF-'+source.id}
  if(p.id===10600)p.categories=[...p.categories,'gebraucht-seecontainer']
  if(p.id===10587)p.images=[10996,...p.images.filter(i=>i!==10996)]
  if(p.variants.length){
    p.variants=p.variants.map(v=>({...v,sku:v.sku||p.sku+'-'+v.id,quantity:opening,
      images:v.id===10591?[p.images[0],...v.images]:v.images}))
    p.images=p.variants[0].images
  }else p.quantity=opening
  return p
})
export const categories=imported.categories
// Retain old archive URLs for bookmarks, but remove misleading keyword headings.
export const tags=imported.tags.map(t=>({...t,
  title:/neu|sofort|zertifiz|iicl|garantie|wwt|wasserdicht|weib|10fuss-high-cube|dimensions/i.test(t.slug)?'Passende Container':t.title,
  products:/gebraucht/.test(t.slug)?t.products.filter(id=>id!==10588):t.products
}))
export function withInventory(reserved,source=products){
  function adjust(p){
    const quantity=Math.max(0,p.quantity-(reserved.get(p.id)||0))
    return {...p,quantity,stock:p.stock&&quantity>0,canQuote:p.stock}
  }
  return source.map(p=>{
    if(!p.variants.length)return adjust(p)
    const variants=p.variants.map(adjust)
    return {...p,variants,canQuote:p.stock,stock:variants.some(v=>v.stock)}
  })
}
export function selectOffer(product,id){
  if(!product.variants.length)return id==null?product:null
  if(id==null)return product.variants[0]
  return product.variants.find(v=>String(v.id)===String(id))||null
}
export function offerUrl(p,offer){
  const base='/produkt/'+p.slug+'/'
  return p.variants.length && products.find(item=>item.id===p.id)?.variants[0]?.id!==offer.id?base+'?variante='+offer.id:base
}
// ECOM requires one distinct path segment for each sellable row.
export function dashboardSlug(p,offer){
  return offer.id===10595 ? p.slug+'-ral-7040' : p.slug
}
for(const p of products)for(const offer of p.variants){
  const slug=dashboardSlug(p,offer)
  if(slug!==p.slug)redirects['/produkt/'+slug+'/']=offerUrl(p,offer)
}
