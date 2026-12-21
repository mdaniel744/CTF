import List from '../../components/List'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Produktvergleich','/vergleich/','Produktvergleich',null,true)
export default function Page(){
 return <><Crumbs title="Produktvergleich"/><div className="wrap page vergleich"><h1>Produktvergleich</h1><List mode="vergleich"/></div></>
}
