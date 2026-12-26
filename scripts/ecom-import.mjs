// Generate the one-time CTF catalog seed for review in the ECOM SQL editor.
// A populated tenant is never overwritten. No keys, orders or accounts are exported.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { products, categories, dashboardSlug } from '../lib/catalog.mjs'
import { site, media } from '../lib/urls.js'
import { storeId } from '../lib/ecom.mjs'

const artwork = id => site + media(id)
const groups = categories.map((c,i) => ({slug:c.slug, name:c.title, image:artwork(c.image), position:i+1}))
const items = products.flatMap(p => (p.variants.length ? p.variants : [p]).map(o => {
  const suffix = o.label ? ' - ' + o.label : ''
  const price = Number((o.price / 1.19).toFixed(4))
  assert.equal(Math.round(price * 119), Math.round(o.price * 100))
  assert.ok(o.stock && o.quantity > 0 && o.images.length && p.categories.every(s => groups.some(g=>g.slug===s)))
  return {
    sku:o.sku, slug:dashboardSlug(p,o), name:p.title + suffix, family:o.label ? p.slug : null,
    primary_slug:p.categories.at(-1), attrs:{...p.attributes, ...(o.label && {Farbe:o.label}), Kategorien:p.categories.join(', ')},
    price, gross:o.price, units:o.quantity, images:o.images.map(artwork),
    body:p.description, summary:p.excerpt, seo:p.seoTitle + suffix, snippet:p.seoDescription
  }
}))
const families = products.filter(p=>p.variants.length).map(p=>({
  slug:p.slug, name:p.title, primary_slug:p.categories.at(-1), body:p.description,
  summary:p.excerpt, images:p.variants.flatMap(o=>o.images.map(artwork))
}))
assert.equal(items.length,22)
for(const key of ['sku','slug']) assert.equal(new Set(items.map(o=>o[key])).size,items.length)
assert.equal(groups.length,6)
assert.equal(families.length,1)
const literal = rows => {
  const value = '[\n' + rows.map(r=>JSON.stringify(r)).join(',\n') + '\n]'
  assert.ok(!/\$(?:ctf|data)\$/i.test(value))
  return '$data$'+value+'$data$::jsonb'
}
const sql = `do $ctf$
declare
  tenant constant uuid := '${storeId}';
  groups_in constant jsonb := ${literal(groups)};
  families_in constant jsonb := ${literal(families)};
  catalog_in constant jsonb := ${literal(items)};
begin
  perform 1 from public.stores where id=tenant and domain='ctfcontainer.de' and slug='store-994cd34a' for update;
  if not found then raise exception 'Wrong store'; end if;
  if exists(select 1 from public.products where store_id=tenant)
     or exists(select 1 from public.categories where store_id=tenant)
     or exists(select 1 from public.product_families where store_id=tenant)
     or exists(select 1 from public.attributes where store_id=tenant)
  then raise exception 'CTF already populated, no changes made'; end if;

  update public.stores set google_content_language='de', google_feed_label='DE',
    google_feed_labels=array['DE'], product_url_path='produkt', source_locale_has_prefix=false,
    market_currencies='{"DE":"EUR"}'::jsonb, vat_rates='{"DE":19}'::jsonb
  where id=tenant;
  insert into public.categories(store_id,slug,name,image_url,display_order)
  select tenant,g.slug,g.name,g.image,g.pos from
    (select x->>'slug' slug,x->>'name' name,x->>'image' image,(x->>'position')::int pos from jsonb_array_elements(groups_in) x) g;
  insert into public.product_families(store_id,category_id,name,slug,description,short_description,images)
  select tenant,c.id,f.name,f.slug,f.body,f.summary,f.images
  from jsonb_to_recordset(families_in) as f(name text,slug text,body text,summary text,images jsonb,primary_slug text)
    join public.categories c on c.store_id=tenant and c.slug=f.primary_slug;

  insert into public.products(store_id,category_id,family_id,sku,slug,name,description,short_description,meta_title,
    meta_description,price,currency,stock_quantity,status,condition,attributes,images,image_alts,google_product_category)
  select tenant,c.id,f.id,p.sku,p.slug,p.name,p.body,p.summary,p.seo,p.snippet,p.price,'EUR',p.units,'active',
    'used',p.attrs,p.images,array(select p.name||' - Ansicht '||n from generate_series(1,jsonb_array_length(p.images)) n),
    'Business & Industrial > Material Handling > Shipping Containers'
  from jsonb_to_recordset(catalog_in) as p(sku text,slug text,name text,body text,summary text,seo text,snippet text,
    price numeric,units int,attrs jsonb,images jsonb,primary_slug text,family text)
    join public.categories c on c.store_id=tenant and c.slug=p.primary_slug
    left join public.product_families f on f.store_id=tenant and f.slug=p.family;

  insert into public.attributes(store_id,name)
  select distinct tenant, k from public.products p cross join lateral jsonb_object_keys(p.attributes) k
  where p.store_id=tenant and k <> 'Kategorien';
  insert into public.attribute_values(attribute_id,value,label)
  select distinct a.id, p.attributes->>a.name, p.attributes->>a.name
  from public.products p join public.attributes a on a.store_id=p.store_id
  where p.store_id=tenant and p.attributes ? a.name;

  if (select count(*) from public.products p join public.categories c on p.category_id=c.id and c.store_id=tenant
      join jsonb_array_elements(catalog_in) e on p.sku=e->>'sku' and p.slug=e->>'slug'
      where p.store_id=tenant and c.slug=e->>'primary_slug' and p.attributes=e->'attrs' and p.images=e->'images'
      and round(p.price*1.19,2)=(e->>'gross')::numeric and p.stock_quantity=(e->>'units')::int
      and p.status='active' and p.currency='EUR' and p.condition='used') <> 22
     or (select count(distinct category_id) from public.products where store_id=tenant) <> 6
     or (select count(*) from public.products where store_id=tenant and family_id is not null) <> 2
  then raise exception 'CTF catalog validation failed'; end if;
end $ctf$;
select count(*) as ctf_options, count(distinct sku) as skus, count(distinct category_id) as categories,
  sum(stock_quantity) as units, sum(jsonb_array_length(images)) as photos
from public.products where store_id='${storeId}';`
writeFileSync(process.argv[2], sql, {flag:'wx'})
