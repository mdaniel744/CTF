'use client'
import {useEffect,useId,useRef,useState} from 'react'
import {ArrowDownUp,Check,ChevronDown,RotateCcw,Search,SlidersHorizontal,X} from 'lucide-react'
import {defaults,fields,filterCards,getFacets,parseFilters,serializeFilters,sizeNavigation} from '../lib/filters.mjs'
import {money} from '../lib/urls'
import {Card,Dialog,useStore} from './Store'
import './catalog.css'

const colors={
  'RAL 3020':['Verkehrsrot','#c1121c'],
  'RAL 5010':['Enzianblau','#064e89'],
  'RAL 5013':['Kobaltblau','#1f3052'],
  'RAL 6007':['Flaschengrün','#2c392e'],
  'RAL 7016':['Anthrazitgrau','#383e42'],
  'RAL 7040':['Fenstergrau','#9da3a6'],
  'RAL 9010':['Reinweiß','#f4f4ef']
}

function labelFor(field,value,categories){
  if(value==='Keine Angabe')return fields[field]+' nicht angegeben'
  if(value==='Container mit offener Seite')return 'Open Side'
  if(value==='Container mit Doppeltür')return 'Doppeltür'
  if(field==='product_cat')return categories.find(c=>c.slug===value)?.title||value
  if(field==='color')return colors[value]?.[0]||value
  if(value==='Gebrauchter Container')return 'Gebraucht'
  return value
}

function Group({label,children,initiallyOpen=true}){
  const [open,setOpen]=useState(initiallyOpen)
  const id=useId()
  return <section className="facet">
    <h3><button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}>
      {label}<ChevronDown size={17}/>
    </button></h3>
    <div id={id} className="facet-body" inert={!open}><div>{children}</div></div>
  </section>
}

function PriceRange({base,options,update}){
  const prices=base.flatMap(p=>p.variants.length?p.variants.map(v=>v.price):[p.price])
  const low=Math.floor(Math.min(...prices)), high=Math.ceil(Math.max(...prices))
  if(low===high&&!options.min&&!options.price)return null
  const within=n=>Math.max(low,Math.min(high,n))
  const start=within(Number(options.min||low)), end=within(Number(options.price||high))
  const invalid=options.min!==''&&options.price!==''&&Number(options.min)>Number(options.price)
  function slide(field,n){
    const value=field==='min'?Math.min(n,end):Math.max(n,start)
    const edge=field==='min'?low:high
    update({[field]:value===edge?'':String(value)},true)
  }
  return <Group label="Preis">
    {high>low&&<div className="price-track" style={{'--from':(start-low)/(high-low)*100+'%','--to':(end-low)/(high-low)*100+'%'}}>
      <input type="range" aria-label="Mindestpreis" min={low} max={high} value={start} step="1"
        style={{zIndex:start===high?2:1}} onChange={e=>slide('min',Number(e.target.value))}/>
      <input type="range" aria-label="Höchstpreis" min={low} max={high} value={end} step="1"
        onChange={e=>slide('price',Number(e.target.value))}/>
    </div>}
    <div className="price-bounds">
      {['min','price'].map((key,i)=><label key={key}>{i?'Bis':'Von'}
        <span><input type="number" min="0" step="1" inputMode="numeric" aria-label={i?'Preis bis in Euro':'Preis von in Euro'}
          placeholder={String(i?high:low)} value={options[key]} aria-invalid={invalid}
          onChange={e=>update({[key]:e.target.value===''?'':String(Math.max(0,Number(e.target.value)))},true)}/>€</span>
      </label>)}
    </div>
    {invalid&&<p className="price-warning" role="alert">Der Mindestpreis ist höher als der Höchstpreis.</p>}
  </Group>
}

function Filters({base,category,options,update,toggle}){
  const {categories,cards}=useStore()
  const facets=getFacets(base,options)
  const sizes=sizeNavigation(cards,categories,category,options)
  function group(key){
    let choices=facets[key]
    if(!choices.length)return null
    if(choices.length===1&&!options[key].length&&!category)return null
    if(key==='product_cat'){
      if(category)return null
      choices=categories.map(c=>choices.find(f=>f.value===c.slug)).filter(Boolean)
    }
    if(key==='type')choices.sort((a,b)=>Number(b.value==='Standardcontainer')-Number(a.value==='Standardcontainer'))
    const title=key==='size'?'Größe / Länge':fields[key]
    if(choices.length===1&&!options[key].length){
      return <div className="fixed-attribute"><b>{title}</b><span>{labelFor(key,choices[0].value,categories)}</span></div>
    }
    return <Group label={title} initiallyOpen={key!=='product_cat'||options.product_cat.length>0}>
      <div className={'choices '+(key==='type'?'container-type':key)}>
        {choices.map(({value,count})=>{
          const checked=options[key].includes(value)
          const color=key==='color'&&colors[value]
          return <label key={value}>
            <input type="checkbox" name={key} value={value} checked={checked} disabled={!checked&&!count} onChange={()=>toggle(key,value)}/>
            {key!=='size'&&<span className="tick" style={color?{'--swatch':color[1]}:undefined}><Check size={13}/></span>}
            <span>{labelFor(key,value,categories)}{color&&<small> {value}</small>}</span>
            <small>{count}</small>
          </label>
        })}
      </div>
    </Group>
  }
  return <>
    {sizes?<Group label="Größe / Länge">
      <nav className="size-switch" aria-label="Containerlänge">
        {sizes.links.map(({label,href,current,count})=>
          <a key={label} href={href} aria-current={current?'page':undefined}>
            {label}<small>{count}</small>
          </a>
        )}
        <a className="all-sizes" href={sizes.all}>Alle Größen</a>
      </nav>
    </Group>:group('size')}
    {group('type')}
    {group('height')}
    {group('condition')}
    {group('color')}
    {group('floor')}
    <PriceRange base={base} options={options} update={update}/>
    {group('product_cat')}
  </>
}

export default function Catalog({base,category}){
  const {categories,compare}=useStore()
  const [options,setOptions]=useState(defaults)
  const [drawer,setDrawer]=useState(false)
  const pending=useRef(null)
  const catalog=useRef(null)
  const filterable=base.length>1||base.some(p=>p.variants.length>1)
  useEffect(()=>{
    const load=()=>{
      clearTimeout(pending.current)
      setOptions(parseFilters(location.search))
    }
    const wide=matchMedia('(min-width: 921px)')
    const exitDrawer=()=>{if(wide.matches)setDrawer(false)}
    load()
    wide.addEventListener('change',exitDrawer)
    window.addEventListener('popstate',load)
    return ()=>{
      clearTimeout(pending.current)
      wide.removeEventListener('change',exitDrawer)
      window.removeEventListener('popstate',load)
    }
  },[])
  function update(change,continuous=false){
    const next={...options,...change}
    setOptions(next)
    if(!drawer&&!continuous&&catalog.current.getBoundingClientRect().top<0){
      catalog.current.scrollIntoView({block:'start'})
    }
    const sync=()=>{
      const query=serializeFilters(next)
      history.replaceState(null,'',location.pathname+(query?'?'+query:'')+location.hash)
    }
    // Dragging the handles and typing can generate more events than the browser's History API allows.
    clearTimeout(pending.current)
    if(continuous)pending.current=setTimeout(sync,100)
    else sync()
  }
  function toggle(key,value){
    const selected=options[key]
    update({[key]:selected.includes(value)?selected.filter(v=>v!==value):[...selected,value]})
  }
  const results=filterCards(base,options)
  const chips=Object.keys(fields).flatMap(key=>options[key].map(value=>({
    label:labelFor(key,value,categories),remove:()=>toggle(key,value)
  })))
  if(options.min||options.price)chips.push({
    label:[options.min&&'ab '+money(options.min),options.price&&'bis '+money(options.price)].filter(Boolean).join(' '),
    remove:()=>update({min:'',price:''})
  })
  if(options.s)chips.unshift({label:'„'+options.s+'“',remove:()=>update({s:''})})
  const reset=()=>update({...defaults,sort:options.sort})
  const controls=<Filters {...{base,category,options,update,toggle}}/>
  const clear=<button type="button" className="reset" onClick={reset} disabled={!chips.length}><RotateCcw size={14}/>Zurücksetzen</button>
  return <div className={'catalog'+(filterable?'':' compact')} ref={catalog}>
    {filterable&&<aside className="filter-panel" aria-label="Produktfilter">
      <div className="filter-title"><h2><SlidersHorizontal size={19}/>Filter</h2>{clear}</div>
      {!drawer&&controls}
    </aside>}
    <div className="catalog-products">
      <div className="catalog-tools">
        <label className="catalog-search"><Search size={19}/>
          <input type="search" aria-label="Suche im Sortiment" placeholder="Container suchen" value={options.s} onChange={e=>update({s:e.target.value},true)}/>
        </label>
        {filterable&&<button type="button" className="show-filters" aria-haspopup="dialog" aria-expanded={drawer} onClick={()=>setDrawer(true)}>
          <SlidersHorizontal size={17}/>Filter{chips.length>0&&<b>{chips.length}</b>}
        </button>}
        <span className="result-count" aria-live="polite" aria-atomic="true">{results.length} Container</span>
        <label className="catalog-sort">
          <ArrowDownUp size={16}/>
          <select aria-label="Sortieren" value={options.sort} onChange={e=>update({sort:e.target.value})}>
            <option value="">Empfohlen</option><option value="asc">Preis aufsteigend</option>
            <option value="desc">Preis absteigend</option><option value="title">Name A–Z</option>
          </select><ChevronDown size={16}/>
        </label>
      </div>
      {(chips.length>0||compare.length>0)&&<div className="applied">
        {chips.map(({label,remove})=><button type="button" key={label} onClick={remove} aria-label={label+' entfernen'}><span>{label}</span><X size={14}/></button>)}
        {chips.length>1&&<button type="button" className="clear-all" onClick={reset}>Alle löschen</button>}
        {compare.length>0&&<a className="text-link" href="/vergleich/">Vergleichen ({compare.length})</a>}
      </div>}
      {results.length?<div className="grid">{results.map(p=><Card key={p.id} p={p}/>)}</div>:
        <div className="empty"><Search size={32}/><h2>Keine passenden Container</h2>
          <p>Ändern Sie Ihre Auswahl oder suchen Sie im gesamten Sortiment.</p>
          {chips.length>0&&<button className="btn" onClick={reset}>Filter zurücksetzen</button>}
          <a className="text-link" href="/shop/">Alle Container</a>
        </div>}
    </div>
    {drawer&&<Dialog title="Filter" side="left" className="filter-drawer" onDismiss={()=>setDrawer(false)}>
      {close=><><div className="filter-scroll">{controls}</div>
        <div className="filter-actions">{clear}<button type="button" className="btn" onClick={close} aria-live="polite">{results.length} Container anzeigen</button></div>
      </>}
    </Dialog>}
  </div>
}
