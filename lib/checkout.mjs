// Gross prices in EUR. Do all additions in cents and round VAT on the invoice total.
export function totals(items) {
  const goods = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0)
  const gross = goods // Standard delivery throughout Germany is included.
  return {
    subtotal: goods / 100,
    shipping: 0,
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

const fields = {
  name: ['Vor- und Nachname', 120], email: ['E-Mail', 254],
  phone: ['Telefon', 40], company: ['Firma', 160],
  street: ['Straße und Hausnummer', 180], zip: ['Postleitzahl', 5],
  city: ['Ort', 100], message: ['Nachricht', 4000],
}

const billingFields = {
  billingName: ['Rechnungsname', 120], billingCompany: ['Firma', 160],
  billingStreet: ['Rechnungsanschrift', 180], billingCity: ['Ort', 100],
  billingZip: ['Postleitzahl', 24], billingRegion: ['Region', 100], billingCountry: ['Land', 100],
}

// Use the same rules for inline feedback and for direct API submissions.
export function validateFields(body) {
  const values = {}, errors = {}
  const order = body.type === 'order'
  for (const [key, [label, max]] of Object.entries(order && body.separateBilling === true ? {...fields,...billingFields} : fields)) {
    const value = typeof body[key] === 'string' ? body[key].trim() : ''
    const forbidden = key === 'message' ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/ : /[\x00-\x1F\x7F]/
    values[key] = value
    if (value.length > max || forbidden.test(value)) {
      errors[key] = 'Bitte prüfen Sie das Feld „' + label + '“ (max. ' + max + ' Zeichen).'
    }
  }
  if (values.name.length < 2) errors.name = 'Bitte geben Sie Ihren Vor- und Nachnamen ein.'
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/u.test(values.email)) errors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.'
  if (body.type === 'withdrawal') {
    if (!values.message) errors.message = 'Bitte geben Sie die Bestellung oder den betroffenen Vertrag an.'
    return { values: {name:values.name, email:values.email, message:values.message}, errors }
  }
  if (order && values.street.length < 2) errors.street = 'Bitte geben Sie Straße und Hausnummer ein.'
  if ((order || values.zip) && !/^\d{5}$/.test(values.zip)) errors.zip = 'Bitte geben Sie eine fünfstellige deutsche Postleitzahl ein.'
  if (order && !values.city) errors.city = 'Bitte geben Sie den Lieferort ein.'
  if (!order && !values.message && (body.type !== 'quote' || !body.items?.length)) {
    errors.message = body.type === 'quote' ? 'Bitte wählen Sie einen Container aus oder beschreiben Sie Ihren Bedarf.' : 'Bitte geben Sie eine Nachricht ein.'
  }
  if (order && body.separateBilling === true) {
    for (const key of ['billingName','billingStreet','billingCity','billingCountry']) {
      if (!values[key]) errors[key] = 'Bitte ausfüllen: ' + billingFields[key][0] + '.'
    }
    if (/^(de|deu|deutschland|germany)$/i.test(values.billingCountry) && !/^\d{5}$/.test(values.billingZip)) {
      errors.billingZip = 'Für Deutschland ist eine fünfstellige Postleitzahl erforderlich.'
    }
    values.separateBilling = true
  }
  if (order && body.terms !== true) errors.terms = 'Bitte bestätigen Sie die AGB und Rückgabebedingungen.'
  return { values, errors }
}

function pricedItems(input, products, order) {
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
    check(qty <= 99 && (!order || (variant?.quantity == null || qty <= variant.quantity)
      && (product.quantity == null || combined <= product.quantity)), 'Die gewünschte Menge ist nicht verfügbar.')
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
  check(['contact', 'quote', 'order', 'withdrawal'].includes(body?.type), 'Ungültige Anfrage.')
  const { requestId, type } = body
  check(typeof requestId === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId),
    'Ungültige Anfragenummer. Bitte laden Sie die Seite neu.')
  const order = type === 'order'
  const { values, errors } = validateFields(body)
  const first = Object.values(errors)[0]
  if (first) throw new InputError(first)
  const items = type === 'contact' || type === 'withdrawal' ? [] : pricedItems(body.items ?? [], products, order)
  if (order) check(items.length, 'Ihr Warenkorb ist leer.')
  return {
    requestId: requestId.toLowerCase(), type, ...values, items,
    ...(order && { terms: true, country: 'DE', currency: 'EUR', payment: 'SEPA-Vorkasse',
      paymentStatus: 'unpaid', totals: totals(items) }),
  }
}
