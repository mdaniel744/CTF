import test from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../data/catalog.json' with { type: 'json' }
import { validateFields, prepareSubmission } from '../lib/checkout.mjs'
import { quoteSelection, quoteUrl, submissionAttempt, sendSubmission } from '../lib/submission.mjs'

const person = { name: 'Test Shop', email: 'qa@example.invalid', preview: true }
const request = { ...person, type: 'quote', items: [{ id: 10575, variantId: 10595, qty: 3 }] }

test('all missing fields appear together and quote messages are optional with an item', () => {
  assert.deepEqual(Object.keys(validateFields({ type: 'order' }).errors),
    ['name', 'email', 'street', 'zip', 'city', 'terms'])
  assert.deepEqual(Object.keys(validateFields({ type: 'quote' }).errors), ['name', 'email', 'message'])
  assert.deepEqual(validateFields(request).errors, {})
  assert.ok(validateFields({ ...request, zip: '123' }).errors.zip)
  assert.ok(validateFields({ ...request, items: [], message: '  ' }).errors.message)
  assert.ok(validateFields({ ...request, type: 'contact' }).errors.message)
  assert.deepEqual(validateFields({ ...person, type: 'quote', message: 'Beratung' }).errors, {})
})

test('every offer retains the selected product, color and quantity from product to quote', () => {
  for (const product of catalog.products.filter(p => p.stock)) {
    for (const variant of product.variants.length ? product.variants.filter(v => v.stock) : [null]) {
      for (const qty of [1, 3, 99]) {
        const url = new URL(quoteUrl(product, variant, qty), 'http://localhost')
        const selection = quoteSelection(url.search, catalog.products)
        assert.equal(selection.selected, String(product.id))
        assert.equal(selection.variant?.id, variant?.id)
        assert.equal(selection.qty, qty)
        const items = [{ id: Number(selection.selected), variantId: selection.variant?.id, qty: selection.qty }]
        const body = { ...request, items }
        const { requestId } = submissionAttempt(body)
        const quote = prepareSubmission({ ...body, requestId }, catalog.products)
        assert.equal(quote.items[0].qty, qty)
        assert.equal(quote.items[0].variantId, variant?.id ?? null)
      }
    }
  }
  assert.equal(quoteSelection('?warenkorb=1', catalog.products).basket, true)
  assert.equal(quoteSelection('?produkt=10575&menge=100', catalog.products).qty, 1)
})

test('only unchanged retry payloads share an ID, including after a lost response', async t => {
  const attempt = submissionAttempt(request)
  const submitted = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/store/')
    submitted.push(JSON.parse(options.body))
    if (submitted.length === 1) throw new Error('offline')
    return Response.json({ ok: true, reference: 'CTF-TEST', preview: true })
  })
  await assert.rejects(sendSubmission(request, attempt), /offline/)
  const again = submissionAttempt(structuredClone(request), attempt)
  const result = await sendSubmission(request, again)
  assert.equal(result.reference, 'CTF-TEST')
  assert.deepEqual(submitted[0], submitted[1])
  for (const patch of [{ qty: 4 }, { variantId: 10591 }]) {
    const changed = { ...request, items: [{ ...request.items[0], ...patch }] }
    assert.notEqual(submissionAttempt(changed, attempt).requestId, attempt.requestId)
  }
})

test('browsers without randomUUID can prepare a valid request', () => {
  const { requestId } = submissionAttempt(request, null, { getRandomValues: bytes => bytes.fill(2) })
  assert.equal(requestId, '02020202-0202-4202-8202-020202020202')
  assert.equal(prepareSubmission({ ...request, requestId }, catalog.products).items[0].qty, 3)
})
