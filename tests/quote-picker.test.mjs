import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import catalog from '../data/catalog.json' with {type:'json'}
import {quoteModels, modelOptions} from '../lib/quote-picker.mjs'
import {quoteSelection, quoteUrl} from '../lib/submission.mjs'
import {prepareSubmission} from '../lib/checkout.mjs'

const products = catalog.products
const models = quoteModels(products)

test('quote choices include each available finish exactly once under its size and type', () => {
  const {sizes,choices} = modelOptions(models)
  assert.deepEqual(sizes,['10 Fuß','20 Fuß','40 Fuß'])
  assert.deepEqual(choices,[])
  const seen = []
  for (const size of sizes) {
    const groups = modelOptions(models,size)
    for (const type of groups.types) {
      const options = modelOptions(models,size,type).choices
      assert.ok(options.length)
      assert.equal(new Set(options.map(m=>m.details)).size, options.length)
      for (const m of options) {
        assert.equal(m.product.attributes.Größe,size)
        assert.ok(existsSync(new URL('../public/media/'+m.image+'.webp',import.meta.url)))
        seen.push(m.variant?.id || m.product.id)
      }
    }
  }
  const expected = products.filter(p=>p.stock).flatMap(p=>p.variants.length
    ? p.variants.filter(v=>v.stock).map(v=>v.id) : [p.id])
  assert.deepEqual(seen.sort(),expected.sort())
})

test('model preselection preserves each exact offer, quantity and server price', () => {
  for (const m of models) {
    const {search} = new URL(quoteUrl(m.product,m.variant,4),'http://localhost')
    const {selected,variant,qty} = quoteSelection(search,products)
    assert.equal(selected,m.selected)
    assert.equal(variant,m.variant)
    const {items} = prepareSubmission({
      requestId:'00000000-0000-4000-8000-000000000001', type:'quote', name:'Test Shop', email:'qa@example.invalid',
      items:[{id:Number(selected),variantId:variant?.id??null,qty}],
    },products)
    assert.equal(items[0].qty,4)
    assert.equal(items[0].price,m.price)
  }
})

test('out-of-stock products and finishes stay out of quote choices', () => {
  const variable = products.find(p=>p.variants.length===2)
  const [one,two] = variable.variants
  const available = quoteModels([{...variable,variants:[{...one,stock:false},two]}])
  assert.deepEqual(available.map(m=>m.variant.id),[two.id])
  assert.deepEqual(quoteModels([{...variable,stock:false}]),[])
})
