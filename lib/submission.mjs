export function quoteUrl(product, variant, qty) {
  const params = new URLSearchParams({ produkt: product.id, menge: qty })
  if (variant) params.set('variante', variant.id)
  return '/angebot/?' + params
}

export function quoteSelection(search, products) {
  const params = new URLSearchParams(search)
  const product = products.find(p => p.id === Number(params.get('produkt')) && (p.canQuote ?? p.stock))
  const variant = product?.variants.find(v => v.id === Number(params.get('variante')) && (v.canQuote ?? v.stock))
    || product?.variants.find(v => v.canQuote ?? v.stock)
  const quantity = Number(params.get('menge'))
  return {
    selected: product ? String(product.id) : '',
    variant,
    qty: product && Number.isInteger(quantity) && quantity >= 1 && quantity <= 99 ? quantity : 1,
    basket: params.get('warenkorb') === '1',
  }
}

function requestId(random) {
  if (random.randomUUID) return random.randomUUID()
  const bytes = random.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(bytes, (v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join('')
}

// A lost response may still correspond to a saved order. Reuse that ID only
// for the same request, including quantities, variants and cart contents.
export function submissionAttempt(body, previous, random = globalThis.crypto) {
  const payload = JSON.stringify(body)
  return previous?.payload === payload ? previous : { payload, requestId: requestId(random) }
}

export async function sendSubmission(body, attempt) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch('/api/store/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, requestId: attempt.requestId }), signal: controller.signal,
    })
    const data = await response.json()
    if (!response.ok || !data?.ok || !data.reference) {
      return { error: data?.error || 'Der Eingang konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.' }
    }
    return data
  } finally {
    clearTimeout(timeout)
  }
}
