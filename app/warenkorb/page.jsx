import { Cart } from '../../components/Forms'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Warenkorb','/warenkorb/','Warenkorb',null,true)
export default function Page(){
 return <><Crumbs title="Warenkorb"/><div className="wrap page warenkorb"><h1>Warenkorb</h1><Cart/></div></>
}
