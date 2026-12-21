export const site='https://ctfcontainer.de'
export const productURL=p=>'/produkt/'+p.slug+'/'
export const categoryURL=c=>'/produktkategorie/'+c.slug+'/'
export const tagURL=t=>'/produkt-schlagwort/'+t.slug+'/'
export const media=(id,small=false)=>'/media/'+id+(small?'-sm':'')+'.webp'
const euro=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'})
export const money=amount=>euro.format(amount)
export function fold(s){
  return (s||'').toLowerCase().replaceAll('ß','ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/(\d+)\s*(ft|fuss)/g,'$1 fuss').replace(/[^a-z0-9]+/g,' ').trim()
}
export function matches(p,query) {
  const value=fold([p.title,p.sku,...Object.values(p.attributes),p.slug].join(' '))
  return fold(query).split(' ').every(term=>value.includes(term))
}
