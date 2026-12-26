import assert from 'node:assert/strict'
import {test} from 'node:test'
import catalog from '../data/catalog.json' with {type: 'json'}
import {defaults, fields, filterCards, getFacets, parseFilters, serializeFilters, sizeNavigation} from '../lib/filters.mjs'

const {products} = catalog
const ids = results => results.map(p => p.id)
const twenty = catalog.categories.find(c=>c.slug==='20fuss-container')
const twentyFt = products.filter(p=>p.categories.includes(twenty.slug))

test('the 20-foot archive includes all model types and floor finishes', () => {
  const facets=getFacets(twentyFt)
  const counts=field=>Object.fromEntries(facets[field].map(f=>[f.value,f.count]))
  assert.deepEqual(counts('type'),{
    Standardcontainer:8, 'Container mit offener Seite':3, Garagencontainer:3
  })
  assert.deepEqual(counts('floor'),{Sperrholzboden:5,'Rutschfester Boden':9})
  assert.deepEqual(counts('height'),{'High Cube':4,Standardhöhe:9,'Keine Angabe':1})
  const options=parseFilters('?type=Container+mit+offener+Seite&height=High+Cube&floor=Sperrholzboden')
  assert.deepEqual(ids(filterCards(twentyFt,options)),[10581])
  assert.deepEqual(parseFilters(serializeFilters(options)),options)
  assert.deepEqual(ids(filterCards(twentyFt,{...options,floor:['Rutschfester Boden']})),[10607])
})

test('size archives point to the correct alternatives with their remaining filters and counts',()=>{
  const options=parseFilters('?size=20+Fuß&type=Container+mit+offener+Seite&height=High+Cube&sort=asc')
  const {links,all}=sizeNavigation(products,catalog.categories,twenty,options)
  assert.deepEqual(links.map(l=>[l.label,l.count,l.current]),[['10 Fuß',0,false],['20 Fuß',2,true],['40 Fuß',1,false]])
  assert.match(links[2].href,/^\/produktkategorie\/40fuss-container\/\?/)
  for(const url of [all,...links.map(l=>l.href)]){
    assert.deepEqual(parseFilters(url.slice(url.indexOf('?'))),{...options,size:[]})
  }
  assert.equal(sizeNavigation(products,catalog.categories,undefined),null)
})

test('the 10-foot model without height and floor data is never assigned specifications by inference',()=>{
  const unspecified=products.find(p=>p.id===10556)
  for(const key of ['floor','height']){
    assert.deepEqual(ids(filterCards(products,{...defaults,[key]:['Keine Angabe']})),key==='height'?[unspecified.id,10603]:[unspecified.id])
    assert.equal(getFacets(products)[key].reduce((sum,f)=>sum+f.count,0),products.length)
  }
  assert.deepEqual(filterCards([unspecified],{...defaults,height:['Standardhöhe']}),[])
})

test('existing shop links, repeated filters and empty selections round-trip', () => {
  assert.deepEqual(parseFilters('?product_cat=&s='), defaults)
  assert.equal(serializeFilters(defaults), '')
  const filters = parseFilters('?s=Tor&product_cat=20fuss-container&price=3000&sort=asc')
  assert.deepEqual(ids(filterCards(products, filters)), [10590, 10603])
  const multiple = parseFilters('?size=10+Fu%C3%9F&size=20+Fuß&size=10+Fuß&color=RAL+5010&min=10,50')
  assert.deepEqual(multiple.size, ['10 Fuß', '20 Fuß'])
  assert.equal(multiple.min, '10.50')
  assert.deepEqual(parseFilters(serializeFilters(multiple)), multiple)
  assert.deepEqual(parseFilters('?min=-10&price=NaN&sort=invalid'), defaults)
})

test('selections combine within fields and intersect across fields, with one card per product', () => {
  const sizes = parseFilters('?size=10+Fuß&size=20+Fuß&color=RAL+5010')
  assert.deepEqual(ids(filterCards(products, sizes)), [10556, 10575, 10576, 10590, 10599])
  const overlapping = parseFilters('?product_cat=20fuss-container&product_cat=offener-seiten-container')
  assert.equal(filterCards(products, overlapping).length, 15)
  assert.deepEqual(filterCards(products, overlapping, 'product_cat'), products)
  assert.deepEqual(filterCards(products, {...defaults, price: '0'}), [])
})

test('a variant must satisfy the selected color, price and query at once', () => {
  const gray = parseFilters('?color=RAL+7040&s=20ft+cube')
  const [card] = filterCards(products, gray)
  assert.equal(card.id, 10575)
  assert.equal(card.matchedVariant, 10595)
  assert.equal(card.price, 1840)
  assert.equal(card.variants[0].label, 'RAL 7040')
  assert.deepEqual(card.images, card.variants[0].images)
  assert.equal(card.variants.length, 2)
  assert.equal(products.find(p => p.id === card.id).price, 1800)
  assert.deepEqual(filterCards(products, {...gray, price: '1800'}), [])
  assert.deepEqual(filterCards(products, {...gray, s: 'RAL 5010'}), [])
  assert.deepEqual(ids(filterCards(products, {...defaults, min: '1801', price: '1840'})), [10575])
})

test('facet counts reflect the other filters, include zeros, and respect matched variant prices', () => {
  const filters = parseFilters('?size=20+Fuß&price=1800&color=RAL+5010')
  const facets = getFacets(products, filters)
  assert.deepEqual(facets.size, [
    {value: '10 Fuß', count: 1}, {value: '20 Fuß', count: 2}, {value: '40 Fuß', count: 0}
  ])
  assert.equal(facets.color.find(v => v.value === 'RAL 7040').count, 1)
  for (const key of Object.keys(fields)) {
    for (const {value, count} of facets[key]) {
      assert.equal(count, filterCards(products, {...filters, [key]: [value]}).length)
    }
  }
})

test('sorting preserves the original catalog and default order', () => {
  const original = ids(products)
  for (const sort of ['asc', 'desc', 'title']) {
    const cards = filterCards(products, {...defaults, sort})
    const byTitle = (a, b) => a.title.localeCompare(b.title, 'de')
    const byPrice = (a, b) => sort === 'desc' ? b.price - a.price : a.price - b.price
    assert.deepEqual(cards, [...products].sort(sort === 'title' ? byTitle : byPrice))
  }
  assert.deepEqual(ids(filterCards(products)), original)
})
