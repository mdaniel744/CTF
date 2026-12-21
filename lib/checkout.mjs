// Gross prices in EUR. Do all additions in cents and round VAT on the invoice total.
export function totals(items) {
  const goods = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0)
  const freight = goods ? 57000 : 0
  const gross = goods + freight
  return {
    subtotal: goods / 100,
    shipping: freight / 100,
    vat: Math.round(gross * 19 / 119) / 100,
    total: gross / 100,
  }
}

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

function check(valid, message) {
  if (!valid) throw new InputError(message)
}

function text(value, max, label, minimum = 0, multiline = false) {
  const clean = typeof value === 'string' ? value.trim() : ''
  const forbidden = multiline ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/ : /[\x00-\x1F\x7F]/
  check(clean.length >= minimum && clean.length <= max && !forbidden.test(clean),
    `Bitte prüfen Sie das Feld „${label}“ (max. ${max} Zeichen).`)
  return clean
}

function pricedItems(input, products) {
  check(Array.isArray(input) && input.length <= 100, 'Bitte prüfen Sie Ihren Warenkorb.')
  const lines = new Map()
  const counts = new Map()
  for (const entry of input) {
    const product = products.find(p => p.id === entry?.id)
    check(product?.stock, 'Ein Artikel ist nicht mehr verfügbar. Bitte aktualisieren Sie den Warenkorb.')
    const variantId = entry.variantId ?? null
    const variant = product.variants.find(v => v.id === variantId)
    check(product.variants.length ? variant?.stock : variantId === null,
      'Bitte wählen Sie eine verfügbare Variante.')
    const offer = variant || product
    check(Number.isFinite(offer.price) && offer.price > 0, 'Für diesen Artikel liegt kein gültiger Preis vor.')
    check(Number.isInteger(entry.qty) && entry.qty > 0 && entry.qty <= 99,
      'Bitte geben Sie eine Menge zwischen 1 und 99 an.')
    const key = product.id + '/' + variantId
    const qty = (lines.get(key)?.qty || 0) + entry.qty
    const combined = (counts.get(product.id) || 0) + entry.qty
    check(qty <= 99 && (variant?.quantity == null || qty <= variant.quantity)
      && (product.quantity == null || combined <= product.quantity), 'Die gewünschte Menge ist nicht verfügbar.')
    counts.set(product.id, combined)
    lines.set(key, {
      id: product.id, title: product.title, sku: offer.sku || product.sku, variantId,
      variant: variant?.label || null, qty, price: offer.price,
    })
  }
  return [...lines.values()]
}

// Only persist explicit fields. Always reprice from the server catalog.
export function prepareSubmission(body, products) {
  check(['contact', 'quote', 'order'].includes(body?.type), 'Ungültige Anfrage.')
  const { requestId, type } = body
  check(typeof requestId === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId),
    'Ungültige Anfragenummer. Bitte laden Sie die Seite neu.')
  const order = type === 'order'
  const name = text(body.name, 120, 'Name', 2)
  const email = text(body.email, 254, 'E-Mail', 3)
  check(/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/u.test(email), 'Bitte geben Sie eine gültige E-Mail-Adresse ein.')
  const phone = text(body.phone, 40, 'Telefon')
  const company = text(body.company, 160, 'Firma')
  const street = text(body.street, 180, 'Straße und Hausnummer', order ? 2 : 0)
  const zip = text(body.zip, 5, 'PLZ')
  check((!order && !zip) || /^\d{5}$/.test(zip), 'Bitte geben Sie eine fünfstellige deutsche Postleitzahl ein.')
  const city = text(body.city, 100, 'Ort', order ? 1 : 0)
  const message = text(body.message, 4000, 'Nachricht', 0, true)
  const items = type === 'contact' ? [] : pricedItems(body.items ?? [], products)
  if (order) {
    check(items.length, 'Ihr Warenkorb ist leer.')
    check(body.terms === true, 'Bitte akzeptieren Sie die AGB.')
  } else {
    check(message || items.length, 'Bitte geben Sie eine Nachricht ein.')
  }
  return {
    requestId: requestId.toLowerCase(), type, name, email, phone, company, street, zip, city, message, items,
    ...(order && { terms: true, country: 'DE', currency: 'EUR', payment: 'SEPA-Vorkasse',
      paymentStatus: 'unpaid', totals: totals(items) }),
  }
}
