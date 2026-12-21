import {categoryURL,media} from '../lib/urls'

const labels={121:'10 Fuß',104:'20 Fuß',199:'40 Fuß',105:'Open Side',200:'Doppeltür',152:'Gebraucht'}

export default function CategoryTiles({categories}){
  return <div className="type-grid">
    {categories.map(c=><a className="type" href={categoryURL(c)} key={c.id} aria-label={c.title}>
      <img width="440" height="541" alt="" src={media(c.image)} decoding="async"/>
      <span>{labels[c.id]||c.title}</span>
    </a>)}
  </div>
}
