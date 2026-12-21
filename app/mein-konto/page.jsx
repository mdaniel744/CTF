import Account from '../../components/Account'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Mein Konto','/mein-konto/','Mein Konto',null,true)
export default function Page(){
 return <><Crumbs title="Mein Konto"/><div className="wrap page mein-konto"><h1>Mein Konto</h1><Account preview={!live}/></div></>
}
