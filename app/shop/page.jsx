import List from '../../components/List'
import {Crumbs} from '../../components/Shared'
import {meta} from '../../lib/site'
export const metadata=meta('Alle Container','/shop/','Seecontainer in 10, 20 oder 40 Fuß nach Typ, Höhe, Zustand, Farbe, Boden und Preis filtern.',null,false)
export default function Page(){
 return <><Crumbs title="Alle Container"/><div className="wrap page shop"><h1>Alle Container</h1><List/></div></>
}
