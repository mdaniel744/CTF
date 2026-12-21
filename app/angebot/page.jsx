import Form from '../../components/Forms'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Angebot anfragen','/angebot/','Kostenloses und unverbindliches Angebot mit Ihrem Container und Lieferort anfragen.',null,false)
export default function Page(){
 return <><Crumbs title="Angebot anfragen"/><div className="wrap page angebot"><h1>Angebot anfragen</h1><Form type="quote" preview={!live}/></div></>
}
