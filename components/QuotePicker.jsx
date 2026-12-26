'use client'

import {useRef, useState} from 'react'
import {Check, Pencil} from 'lucide-react'
import {media, money} from '../lib/urls'
import {modelOptions, quoteModels} from '../lib/quote-picker.mjs'
import {Quantity, Variants} from './Store'
import './quote-picker.css'

function Choices({label, options, value, onSelect}) {
  return <fieldset className="qp-options">
    <legend>{label}</legend>
    <div>{options.map(option =>
      <button key={option} type="button" aria-pressed={value===option}
        onClick={()=>onSelect(option)}>{option}</button>
    )}</div>
  </fieldset>
}

export default function QuotePicker({cards,selection,onChange}) {
  const {selected,variant,qty,basket} = selection
  const models = quoteModels(cards)
  const current = models.find(m=>m.selected===selected && m.variant?.id===variant?.id)
  const [filters,setFilters] = useState({size:'',type:''})
  const [editing,setEditing] = useState(false)
  const size = current?.size || filters.size
  const type = current?.type || filters.type
  const {sizes,types,choices} = modelOptions(models,size,type)
  const container = useRef(null)

  function chooseFilters(size,type='') {
    setFilters({size,type})
    onChange({selected:'',variant:undefined,basket:false})
  }
  function chooseModel(model) {
    onChange({selected:model.selected,variant:model.variant,basket:false})
    setEditing(false)
    requestAnimationFrame(()=>container.current?.querySelector('.qp-edit')?.focus())
  }
  function changeModel() {
    setEditing(true)
    requestAnimationFrame(()=>container.current?.querySelector('.qp-options [aria-pressed="true"]')?.focus())
  }
  function requestAdvice() {
    const form = container.current.closest('form')
    chooseFilters('')
    setEditing(false)
    requestAnimationFrame(()=>form?.elements.namedItem('message')?.focus())
  }

  return <section className="quote-picker" ref={container} aria-label="Containerauswahl">
    {basket && !current && <p className="notice">Ihr Warenkorb ist leer. Wählen Sie einen Container aus oder fragen Sie uns nach einer Empfehlung.</p>}
    {current && !editing ? <>
      <div className="qp-selected">
        <img src={media(current.image,true)} width="120" height="90" alt=""/>
        <div>
          <strong>{current.size} · {current.type}</strong>
          <span>{current.details}</span>
          <button type="button" className="qp-edit" onClick={changeModel}><Pencil size={14}/>Modell ändern</button>
        </div>
      </div>
      <Variants p={current.product} selected={variant} onSelect={v=>onChange({variant:v})}/>
      <div className="qp-order">
        <div className="qp-count"><span>Menge</span><Quantity qty={qty} set={q=>onChange({qty:q})}/></div>
        <div aria-live="polite"><strong>{money(current.price*qty)}</strong>
          <small>inkl. MwSt. und <a href="/versand-und-lieferung/" target="_blank" rel="noopener">Lieferung in DE</a></small>
        </div>
      </div>
    </> : <>
      <Choices label="Größe" options={sizes} value={size} onSelect={s=>{if(s!==size)chooseFilters(s)}}/>
      {types.length>1 && <Choices label="Containertyp" options={types} value={type}
        onSelect={t=>{if(t!==type)chooseFilters(size,t)}}/>}
      {choices.length>0 && <fieldset className="qp-models">
        <legend>Modell auswählen</legend>
        <div>{choices.map(m=>
          <button type="button" key={m.variant?.id || m.product.id} aria-pressed={current===m} onClick={()=>chooseModel(m)}>
            <img width="84" height="63" src={media(m.image,true)} alt=""/>
            <span><strong>{m.details}</strong><small>{money(m.price)}</small></span>
            {current===m && <Check size={17}/>}
          </button>
        )}</div>
        <small>Alle Preise inkl. MwSt. und <a href="/versand-und-lieferung/" target="_blank" rel="noopener">Lieferung in DE</a></small>
      </fieldset>}
      <p className="qp-help">Noch unsicher? <button type="button" onClick={requestAdvice}>Ohne Modell anfragen</button></p>
    </>}
  </section>
}
