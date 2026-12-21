import {categoryURL, matches} from './urls.js'

export const fields = {
  size: 'Größe', type: 'Containertyp', height: 'Höhe', condition: 'Zustand',
  color: 'Farbe', floor: 'Boden', product_cat: 'Kategorie'
}
const groups = Object.keys(fields)
export const defaults = {
  s: '', ...Object.fromEntries(groups.map(key => [key, []])), min: '', price: '', sort: ''
}

function amount(raw) {
  const text = raw?.trim().replace(',', '.') || ''
  return /^\d+(?:\.\d{1,2})?$/.test(text) && Number.isFinite(Number(text)) ? text : ''
}

export function parseFilters(search) {
  const params = new URLSearchParams(search)
  const sort = params.get('sort')
  const options = {
    ...defaults, s: params.get('s') || '', min: amount(params.get('min')),
    price: amount(params.get('price')), sort: ['asc', 'desc', 'title'].includes(sort) ? sort : ''
  }
  for (const key of groups) {
    options[key] = [...new Set(params.getAll(key).map(v => v.trim()).filter(Boolean))]
  }
  return options
}

export function serializeFilters(options) {
  const params = new URLSearchParams()
  for (const key of Object.keys(defaults)) {
    const value = options[key]
    if (Array.isArray(value)) {
      for (const selection of new Set(value)) if (selection) params.append(key, selection)
    } else if (value != null && value !== '') params.set(key, value)
  }
  return params.toString()
}

function values(p, key, offers = p.variants) {
  if (key === 'product_cat') return p.categories
  if (key === 'color' && p.variants.length) return offers.map(v => v.label)
  const attribute = p.attributes[fields[key]]
  // WooCommerce's Länge uses 20FT for the same dimension as Größe = 20 Fuß.
  if (key === 'size' && !attribute && p.attributes.Länge) {
    return [p.attributes.Länge.replace(/\s*ft$/i,' Fuß')]
  }
  if (!attribute && (key === 'height' || key === 'floor')) return ['Keine Angabe']
  return attribute?.split(/,\s*/) || []
}

// Color, search and price must all match the same offer on a variable product.
function matchingOffers(p, options, ignore) {
  for (const key of groups) {
    if (key === ignore || key === 'color' || !options[key]?.length) continue
    if (!values(p, key).some(value => options[key].includes(value))) return []
  }
  return (p.variants.length ? p.variants : [p]).filter(offer => {
    if (ignore !== 'min' && options.min && offer.price < Number(options.min)) return false
    if (ignore !== 'price' && options.price !== '' && offer.price > Number(options.price)) return false
    if (ignore !== 'color' && options.color?.length &&
        !values(p, 'color', [offer]).some(value => options.color.includes(value))) return false
    if (!options.s || ignore === 's') return true
    return matches(offer === p ? p : {...p, attributes: {...p.attributes, Farbe: offer.label}}, options.s)
  })
}

export function filterCards(base, options = defaults, ignoreField) {
  const results = []
  for (const p of base) {
    const offers = matchingOffers(p, options, ignoreField)
    if (!offers.length) continue
    const best = offers.reduce((a, b) => a.price <= b.price ? a : b)
    if (best === p || offers.length === p.variants.length) results.push(p)
    else {
      // Quick view starts on the matching finish, but still offers the other colors.
      results.push({
        ...p, price: best.price, regular: best.regular, images: best===p.variants[0]?p.images:best.images,
        matchedVariant: best.id,
        variants: [best, ...p.variants.filter(v => v !== best)]
      })
    }
  }
  if (options.sort === 'asc') results.sort((a, b) => a.price - b.price)
  if (options.sort === 'desc') results.sort((a, b) => b.price - a.price)
  if (options.sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'de'))
  return results
}

export function getFacets(base, options = defaults) {
  const facets = {}
  for (const key of groups) {
    const counts = new Map(base.flatMap(p => values(p, key).map(value => [value, 0])))
    for (const p of base) {
      const offers = matchingOffers(p, options, key)
      if (!offers.length) continue
      for (const value of new Set(values(p, key, offers))) counts.set(value, counts.get(value) + 1)
    }
    facets[key] = Array.from(counts, ([value, count]) => ({value, count}))
      .sort((a, b) => a.value.localeCompare(b.value, 'de', {numeric: true}))
  }
  return facets
}

// A size archive fixes the length in the URL. Switching it navigates to the
// corresponding WordPress route, carrying the other filters and sort order.
export function sizeNavigation(cards, categories, category, options = defaults) {
  const sizes = {121:'10 Fuß',104:'20 Fuß',199:'40 Fuß'}
  if (!sizes[category?.id]) return null
  const remaining = {...options, size: []}
  const query = serializeFilters(remaining)
  const suffix = query ? '?' + query : ''
  const matches = filterCards(cards, remaining)
  const links = categories.filter(c => sizes[c.id]).map(c => ({
    label: sizes[c.id], href: categoryURL(c) + suffix, current: c.id === category.id,
    count: matches.filter(p => p.categories.includes(c.slug)).length
  }))
  return {links, all: '/shop/' + suffix}
}
