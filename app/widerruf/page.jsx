import {Crumbs} from '../../components/Shared'
import Withdrawal from '../../components/Withdrawal'
import {live,meta} from '../../lib/site'
import {merchant,mailLink,address} from '../../lib/merchant.mjs'

export const metadata=meta('Vertrag widerrufen','/widerruf/','Hier können Sie Ihren Vertrag vollständig oder teilweise widerrufen.',null,true)
export default function Page(){
  return <><Crumbs title="Vertrag widerrufen"/><div className="wrap page">
    <div className="withdrawal">
      <h1>Vertrag widerrufen</h1>
      <p>Hier können Sie einen Vertrag ganz oder teilweise widerrufen. Ein Konto oder eine Begründung ist nicht erforderlich.</p>
      <Withdrawal preview={!live}/>
      <p>Alternativ erreichen Sie uns unter <a href={mailLink}>{merchant.email}</a> oder per Post an {merchant.legalName}, {address}.</p>
      <a href="/erstattungen-rueckgaben/">Widerrufsbelehrung und Musterformular</a>
    </div>
  </div></>
}
