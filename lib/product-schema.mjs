import {site,media} from './urls.js'
import {merchant} from './merchant.mjs'
import {offerUrl} from './catalog.mjs'

export function productSchema(p,offer){
  const variable=p.variants.length>0
  const url=site+offerUrl(p,offer)
  const color=variable?offer.label:p.attributes.Farbe
  return {
    '@context':'https://schema.org','@type':'Product',
    name:p.title+(variable?' – '+color:''),description:p.seoDescription,url,sku:offer.sku,
    image:offer.images.map(i=>site+media(i)),color,size:p.attributes.Größe,
    ...(variable&&{isVariantOf:{'@type':'ProductGroup',name:p.title,productGroupID:p.sku,variesBy:['https://schema.org/color']}}),
    offers:{
      '@type':'Offer',url,priceCurrency:'EUR',price:offer.price.toFixed(2),
      availability:'https://schema.org/'+(offer.stock?'InStock':'OutOfStock'),
      itemCondition:'https://schema.org/UsedCondition',
      seller:{'@type':'Organization',name:merchant.brand,legalName:merchant.legalName,url:site+'/'},
      shippingDetails:{
        '@type':'OfferShippingDetails',shippingDestination:{'@type':'DefinedRegion',addressCountry:'DE'},
        shippingRate:{'@type':'MonetaryAmount',value:0,currency:'EUR'}
      }
    }
  }
}
