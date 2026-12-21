import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import catalog from '../data/catalog.json' with { type: 'json' }
import records from '../data/pages.json' with { type: 'json' }

const { products, categories, tags } = catalog
const pages = records.filter(p => p.type === 'page')
const slides = records.filter(p => p.type === 'woodmart_slide')
const variants = products.flatMap(p => p.variants.map(v => ({ ...v, parent: p.id })))
const offers = [...products, ...variants]

function unique(values, label) {
  assert.equal(new Set(values).size, values.length, 'Duplicate ' + label)
}

test('published CTF inventory and distinct WordPress identities', () => {
  assert.equal(pages.length, 14)
  assert.equal(slides.length, 2)
  assert.equal(records.length, pages.length + slides.length)
  assert.equal(products.length, 21)
  assert.equal(variants.length, 2)
  assert.equal(categories.length, 6)
  assert.equal(tags.length, 128)
  unique([...records, ...offers].map(item => item.id), 'post ID')
  unique(categories.map(c => c.id), 'category ID')
  for (const group of [records, products, categories, tags]) {
    unique(group.map(item => item.slug), 'slug')
    for (const item of group) {
      assert.match(item.slug, /^[a-z0-9-]+$/)
      assert.ok(item.title.trim(), item.slug)
    }
  }
})

test('active terms, variant relationships and purchasable offers', () => {
  const productIds = new Set(products.map(p => p.id))
  assert.deepEqual(new Set(products.flatMap(p => p.categories)), new Set(categories.map(c => c.slug)))
  for (const tag of tags) {
    unique(tag.products, tag.slug)
    assert.ok(tag.products.length && tag.products.every(id => productIds.has(id)), tag.slug)
  }
  for (const product of products) {
    assert.ok(product.categories.length, product.slug)
    unique(product.categories, product.slug)
    if (!product.variants.length) continue
    unique(product.variants.map(v => v.label), product.slug + ' variant')
    assert.equal(product.price, Math.min(...product.variants.map(v => v.price)))
    assert.equal(product.stock, product.variants.some(v => v.stock))
    for (const variant of product.variants) {
      assert.ok(variant.label && product.attributes.Farbe.includes(variant.label), product.slug)
    }
  }
  for (const offer of offers) {
    assert.ok(Number.isFinite(offer.price) && offer.price > 0, String(offer.id))
    assert.ok(Number.isFinite(offer.regular) && offer.regular >= offer.price, String(offer.id))
    assert.equal(typeof offer.stock, 'boolean')
    assert.ok(offer.images.length, 'Gallery ' + offer.id)
    unique(offer.images, 'gallery image ' + offer.id)
  }
})

test('imported content has text, approved HTML and no unresolved live placeholders', t => {
  const dynamic = new Set(['shop', 'warenkorb', 'kasse', 'mein-konto', 'wishlist'])
  for (const page of records) {
    if (!dynamic.has(page.slug)) assert.ok(page.html.replace(/<[^>]+>/g, '').trim(), page.slug)
  }
  for (const product of products) {
    for (const key of ['description', 'excerpt', 'seoTitle', 'seoDescription']) {
      assert.ok(product[key].replace(/<[^>]+>/g, '').trim(), product.slug + ' ' + key)
    }
  }
  const paths = new Set(['/', ...pages.map(p => '/' + p.slug + '/'),
    ...categories.map(c => '/produktkategorie/' + c.slug + '/'),
    ...products.map(p => '/produkt/' + p.slug + '/')])
  const pendingAGB = new Set([
    '[Vor Veröffentlichung bitte entsprechend der tatsächlichen Unternehmensentscheidung ergänzen:]',
    '[bereit / nicht bereit]', '[verpflichtet / nicht verpflichtet]',
  ])
  for (const item of [...records, ...products, ...variants, ...categories, ...tags]) {
    const label = item.slug || String(item.id)
    for (const value of Object.values({ ...item, ...item.attributes }).filter(v => typeof v === 'string')) {
      const tokens = value.match(/\[[^\]]+\]|\{\{|\ufffd|lorem ipsum|placeholder|platzhalter|\bTODO\b/gi) ?? []
      if (label === 'agb' && tokens.length && tokens.every(token => pendingAGB.has(token))) {
        const warning = 'AGB §19 requires a merchant decision on dispute resolution before live checkout.'
        if (process.env.CTF_STORE_LIVE === '1') assert.fail(warning)
        t.diagnostic(warning)
      } else assert.deepEqual(tokens, [], label)
      for (const [tag] of value.matchAll(/<[^>]*>/g)) {
        const link = tag.match(/^<a href="([^"]+)">$/)
        if (link) {
          assert.ok(paths.has(link[1]) || /^(?:tel:\+?\d+|mailto:info@ctfcontainer\.de)$/.test(link[1]), label + ' ' + tag)
        } else {
          assert.match(tag, /^<(?:\/?(?:p|strong|b|em|i|h[2-6]|ul|ol|li|table|thead|tbody|tr|td|th)|\/a|br\/?|hr\/?)>$/, label + ' ' + tag)
        }
      }
    }
  }
})

test('local galleries, category images, page media and responsive previews are intact WebP files', () => {
  const originals = new Set([...offers, ...records].flatMap(item => item.images))
  for (const category of categories) originals.add(category.image)
  const previews = new Set(offers.flatMap(offer => offer.images.slice(0, 2)))
  for (const id of originals) {
    assert.ok(Number.isInteger(id) && id > 0)
    for (const suffix of previews.has(id) ? ['', '-sm'] : ['']) {
      const filename = id + suffix + '.webp'
      const bytes = readFileSync(new URL('../public/media/' + filename, import.meta.url))
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', filename)
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, filename)
      assert.match(bytes.toString('ascii', 8, 16), /^WEBPVP8[ LX]$/, filename)
    }
  }
})

// Compare the fixed WXR item format in the optional, private CTF exports.
// The repository and CI need neither an XML dependency nor copies of these files.
function field(record, name) {
  const text = record.split('<' + name + '>')[1]?.split('</' + name + '>')[0] ?? ''
  return text.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
}

for (const [file, type, items] of [
  ['pages', 'page', pages], ['products', 'product', products], ['variants', 'product_variation', variants],
]) {
  const path = new URL('../../work/' + file + '.xml', import.meta.url)
  test('public export parity for ' + file, { skip: existsSync(path) ? false : file + '.xml unavailable' }, () => {
    const xml = readFileSync(path, 'utf8')
    const rows = (xml.match(/<item>[\s\S]*?<\/item>/g) ?? []).filter(row =>
      field(row, 'wp:post_type') === type && field(row, 'wp:status') === 'publish' && !field(row, 'wp:post_password'))
    assert.equal(rows.length, items.length)
    const byId = new Map(rows.map(row => [Number(field(row, 'wp:post_id')), row]))
    for (const item of items) {
      const row = byId.get(item.id)
      const label = file + ' ID ' + item.id
      assert.ok(row, label)
      if (type === 'product_variation') assert.equal(item.parent, Number(field(row, 'wp:post_parent')), label)
      else assert.equal(item.slug, field(row, 'wp:post_name'), label)
      if (type === 'page') {
        assert.equal(item.title, field(row, 'title'), label)
        continue
      }
      const fields = (row.match(/<wp:postmeta>[\s\S]*?<\/wp:postmeta>/g) ?? [])
        .map(meta => [field(meta, 'wp:meta_key'), field(meta, 'wp:meta_value')])
      const meta = Object.fromEntries(fields)
      const prices = fields.filter(([key]) => key === '_price').map(([, price]) => Number(price))
      assert.equal(item.price, Math.min(...prices), label)
      assert.equal(item.regular, Number(meta._regular_price || item.price), label)
      assert.equal(item.stock, meta._stock_status === 'instock', label)
      const media = ['_thumbnail_id', '_product_image_gallery', 'wd_additional_variation_images_data']
        .flatMap(key => (meta[key] || '').split(',').map(Number).filter(Boolean))
      assert.deepEqual(item.images, [...new Set(media)], label)
      if (type === 'product') {
        const terms = [...row.matchAll(/<category domain="(product_tag|product_cat)" nicename="([^"]+)"/g)]
        const slugs = tax => terms.filter(m => m[1] === tax).map(m => m[2])
        const assigned = tags.filter(t => t.products.includes(item.id)).map(t => t.slug)
        assert.deepEqual(assigned.sort(), slugs('product_tag').sort(), label)
        // Reconcile the two documented WordPress misclassifications in catalog.py.
        const corrected = { 10556: ['10-fuss-container'], 10575: ['20fuss-container'] }
        assert.deepEqual([...item.categories].sort(), corrected[item.id] ?? slugs('product_cat').sort(), label)
      }
    }
  })
}
