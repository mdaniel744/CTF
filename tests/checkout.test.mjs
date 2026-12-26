import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { POST } from '../app/api/store/route.js'
import { totals, prepareSubmission } from '../lib/checkout.mjs'
import { inbox } from '../lib/storage.mjs'
import catalog from '../data/catalog.json' with { type: 'json' }

const directory = mkdtempSync(join(tmpdir(), 'ctf-order-test-'))
const origin = 'http://127.0.0.1:4561'
const order = {
  type: 'order', name: 'Test GmbH', email: 'test@example.invalid', terms: true,
  street: 'Teststraße 1', city: 'Berlin', zip: '10115', requestId: randomUUID(),
  items: [{ id: 10575, variantId: 10595, qty: 1, price: 0 }, { id: 10556, variantId: null, qty: 2 }],
}
process.env.CTF_STORE_DIR = directory
process.env.CTF_STORE_LIVE = '0'
process.env.CTF_WEBHOOK_URL = 'https://example.invalid/'
delete process.env.CTF_WEBHOOK_TOKEN
const originalFetch = globalThis.fetch
let notifications = 0
globalThis.fetch = async () => { notifications++; throw new Error('offline') }
after(() => {
  globalThis.fetch = originalFetch
  rmSync(directory, { recursive: true, force: true })
})

function submit(value, headers = {}) {
  return POST(new Request(origin + '/api/store/', {
    method: 'POST', headers: { 'content-type': 'application/json', origin, ...headers },
    body: typeof value === 'string' ? value : JSON.stringify(value),
  }))
}

test('includes delivery in Germany, rounds included VAT and ignores client prices', () => {
  const prepared = prepareSubmission(order, catalog.products)
  assert.equal(prepared.items[0].price, 1840)
  assert.equal(prepared.items[0].variant, 'RAL 7040')
  assert.deepEqual(prepared.totals, { subtotal: 4640, shipping: 0, vat: 740.84, total: 4640 })
  assert.deepEqual(totals([]), { subtotal: 0, shipping: 0, vat: 0, total: 0 })
})

test('rejects invalid delivery, missing consent, invalid stock, variant and quantity', async () => {
  for (const fields of [
    { zip: '123' }, { terms: 'yes' }, { email: 'bad' }, { items: [] },
    { items: [{ id: 10575, qty: 1 }] }, { items: [{ id: 10556, variantId: 10595, qty: 1 }] },
    { items: [{ id: 10556, qty: -1 }] }, { items: [{ id: 10556, qty: 1.5 }] },
    { items: [{ id: 10556, qty: 99 }, { id: 10556, qty: 1 }] }, { items: [{ id: -1, qty: 1 }] },
  ]) assert.equal((await submit({ ...order, ...fields })).status, 400)
  const soldOut = catalog.products.map(p => ({ ...p, stock: false }))
  assert.throws(() => prepareSubmission(order, soldOut), /verfügbar/)
})

test('rejects cross-site writes, oversized, malformed and non-JSON input', async () => {
  assert.equal((await submit(order, { origin: 'https://other.invalid' })).status, 403)
  assert.equal((await submit(order, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await submit('x'.repeat(65537))).status, 413)
  assert.equal((await submit('{')).status, 400)
})

test('persists once per id, reports mismatches, and keeps preview traffic local', async () => {
  const initial = await submit(order)
  assert.equal(initial.status, 200)
  const receipt = await initial.json()
  assert.equal(receipt.preview, true)
  assert.match(receipt.reference, /^CTF-[A-F0-9]{16}$/)
  assert.deepEqual(await (await submit(order)).json(), receipt)
  assert.equal((await submit({ ...order, name: 'Other' })).status, 409)
  assert.equal(inbox().length, 1)
  assert.equal(inbox(receipt.reference).totals.total, 4640)
  assert.equal(inbox(receipt.reference).paymentStatus, 'unpaid')
  assert.equal(notifications, 0)
})

test('accepts a quote with items and a contact message without a delivery address', async () => {
  const customer = { name: 'Max', email: 'max@example.invalid' }
  for (const fields of [{ type: 'quote', items: order.items }, { type: 'contact', message: 'Hallo' }]) {
    const result = await submit({ ...customer, requestId: randomUUID(), ...fields })
    assert.equal(result.status, 200)
    assert.equal(inbox((await result.json()).reference).type, fields.type)
    assert.equal((await submit({ ...customer, requestId: randomUUID(), type: fields.type })).status, 400)
  }
})

test('rejects excessive requests for one address while honoring retries', async () => {
  const inquiry = { type: 'contact', name: 'Max', email: 'many@example.invalid', message: 'Anfrage' }
  const first = { ...inquiry, requestId: randomUUID() }
  const result = await (await submit(first)).json()
  for (let count = 1; count < 10; count++) {
    assert.equal((await submit({ ...inquiry, requestId: randomUUID() })).status, 200)
  }
  assert.equal((await submit({ ...inquiry, requestId: randomUUID() })).status, 429)
  assert.deepEqual(await (await submit(first)).json(), result)
})

test('failed webhook leaves a durable, visible order and retry does not resend', async t => {
  const log = t.mock.method(console, 'error', () => {})
  process.env.CTF_STORE_LIVE = '1'
  try {
    const receipt = await (await submit(order)).json()
    assert.equal(receipt.preview, false)
    assert.equal(inbox(receipt.reference).notification, 'failed')
    assert.deepEqual(await (await submit(order)).json(), receipt)
    assert.equal(notifications, 1)
    assert.equal(inbox().length, 1)
    assert.equal(log.mock.callCount(), 1)
  } finally {
    process.env.CTF_STORE_LIVE = '0'
  }
})

test('only a configured HTTPS receiver gets the live notification and server totals', async t => {
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  t.mock.method(console, 'error', () => {})
  process.env.CTF_STORE_LIVE = '1'
  process.env.CTF_WEBHOOK_TOKEN = 'dummy-test'
  try {
    process.env.CTF_WEBHOOK_URL = 'http://example.invalid/'
    const blocked = await (await submit({ ...order, items:[{id:10576,qty:1}], requestId: randomUUID() })).json()
    assert.equal(send.mock.callCount(), 0)
    assert.equal(inbox(blocked.reference).notification, 'failed')
    process.env.CTF_WEBHOOK_URL = 'https://example.invalid/'
    const requestId = randomUUID()
    const receipt = await (await submit({ ...order, requestId })).json()
    assert.equal(send.mock.callCount(), 1)
    const [url, options] = send.mock.calls[0].arguments
    assert.equal(url.href, process.env.CTF_WEBHOOK_URL)
    assert.equal(options.headers.Authorization, 'Bearer dummy-test')
    assert.equal(options.headers['Idempotency-Key'], requestId)
    assert.equal(options.redirect, 'error')
    assert.equal(JSON.parse(options.body).totals.total, 4640)
    assert.equal(inbox(receipt.reference).notification, 'sent')
  } finally {
    process.env.CTF_STORE_LIVE = '0'
    delete process.env.CTF_WEBHOOK_TOKEN
  }
})
