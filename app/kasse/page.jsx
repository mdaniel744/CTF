import Form from '../../components/Forms'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Kasse','/kasse/','Kasse',null,true)
export default function Page(){
 return <><Crumbs title="Kasse"/><div className="wrap page kasse"><h1>Kasse</h1><Form type="order" preview={!live}/></div></>
}
