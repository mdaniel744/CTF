const finishes = {
  'RAL 5010': 'Enzianblau', 'RAL 5013': 'Kobaltblau', 'RAL 7040': 'Fenstergrau',
  'RAL 7016': 'Anthrazitgrau', 'RAL 3020': 'Verkehrsrot', 'RAL 9010': 'Weiß',
  'RAL 6007': 'Grün',
}
const typeOrder = ['Standard', 'Seecontainer', 'High Cube', 'Open Side', 'Doppeltür', 'Garage']

function family(product) {
  const { Containertyp: type, Höhe: height } = product.attributes
  if (type === 'Container mit offener Seite') return 'Open Side'
  if (type === 'Container mit Doppeltür') return 'Doppeltür'
  if (type === 'Garagencontainer') return 'Garage'
  // The source disagrees on the exact height for this 40-foot container.
  if (product.id === 10601) return 'Seecontainer'
  if (type === 'Standardcontainer') return height === 'High Cube' ? 'High Cube' : 'Standard'
  return type || 'Sonstige'
}

// One choice per purchasable finish, always linked to the original offer.
export function quoteModels(cards) {
  return cards.filter(p => p.stock).flatMap(product => {
    const attrs = product.attributes
    const size = attrs.Größe || attrs.Länge?.replace(/\s*ft$/i, ' Fuß') || 'Andere'
    const type = family(product)
    const offers = product.variants.length ? product.variants.filter(v => v.stock) : [undefined]
    return offers.map(variant => {
      const ral = variant?.label || attrs.Farbe
      // Keep disputed attributes out of the short descriptions.
      const color = product.id === 10582 ? 'Blau' : finishes[ral] || ral
      const condition = product.id === 10600 ? '' : attrs.Zustand?.startsWith('Neu') ? 'Neu'
        : attrs.Zustand?.startsWith('Gebraucht') ? 'Gebraucht' : attrs.Zustand
      const height = ['Open Side', 'Doppeltür'].includes(type) ? attrs.Höhe : ''
      const details = [color, height, condition].filter(Boolean).join(' · ')
      const cover = variant && variant.id !== product.variants[0].id ? variant.images[0] : null
      return {
        selected: String(product.id), product, variant, size, type,
        image: cover || product.images[0], price: (variant || product).price,
        details: details || product.title,
      }
    })
  })
}

export function modelOptions(models, size, type) {
  const sizes = [...new Set(models.map(m => m.size))].sort((a,b) => a.localeCompare(b,'de',{numeric:true}))
  const matching = models.filter(m => m.size === size)
  const types = [...new Set(matching.map(m => m.type))].sort((a,b) => typeOrder.indexOf(a) - typeOrder.indexOf(b))
  const activeType = types.length === 1 ? types[0] : type
  return { sizes, types, choices: matching.filter(m => m.type === activeType) }
}
