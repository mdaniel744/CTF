import {redirects} from './lib/catalog.mjs'
const aliases = {
  ...redirects,
  '/favicon.png':'/ctf-apple.png',
  '/favicon.ico':'/ctf-icon.svg',
  '/media/23.webp':'/ctf-container.svg',
  '/startseite/':'/',
  '/erstattungen_rueckgaben/':'/erstattungen-rueckgaben/',
  '/ruecktrittsbedingungen/':'/erstattungen-rueckgaben/',
  '/produkt/20ft-high-cube-container-rot/':'/produkt/20-fuss-container-verkehrsrot/',
  '/produkt/20-fuss-hc-container-gruen-6m/':'/produkt/20-fuss-container-gruen-6m/',
  '/produkt/20-fuss-werkstattcontainer/':'/produktkategorie/20fuss-container/',
  '/shop/page/2/':'/shop/',
  '/produktkategorie/20fuss-container/page/2/':'/produktkategorie/20fuss-container/',
  '/mein-konto/lost-password/':'/kontakt/',
  '/produkt-schlagwort/:tag(werkstattcontainer-kaufen|worskshop-container-kaufen|20-fuss-werkstattcontainer|lager-container-kaufen)/':'/shop/',
  '/compare/':'/vergleich/',
  '/sitemap_index.xml':'/sitemap.xml',
  '/wp-sitemap.xml':'/sitemap.xml',
}
const previewPort=process.env.CTF_PREVIEW_PORT
export default {
  distDir:/^\d{4}$/.test(previewPort)?'.next-preview-'+previewPort:'.next',
  trailingSlash:true,
  poweredByHeader:false,
  outputFileTracingRoot:process.cwd(),
  devIndicators:false,
  experimental:{cpus:3},
  async redirects() {
    return Object.entries(aliases).map(([source,destination])=>({source,destination,permanent:true}))
  },
  async headers(){
    return [
      {source:'/:path*',headers:[
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
        {key:'X-Frame-Options',value:'SAMEORIGIN'}
      ]},
      {source:'/:path*.webp',headers:[{key:'Cache-Control',value:'public, max-age=604800, stale-while-revalidate=86400'}]}
    ]
  }
}
