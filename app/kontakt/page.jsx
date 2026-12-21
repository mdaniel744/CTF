import Form from '../../components/Forms'
import {Address,Crumbs} from '../../components/Shared'
import {meta,article,live} from '../../lib/site'
export const metadata=meta('Kontakt','/kontakt/','Kontaktieren Sie CTF Container für ein kostenloses Angebot und persönliche Beratung.')
export default function Contact(){
 const intro=article('kontakt').html.match(/<p>(.*?)<\/p>/)?.[1]
 return <><Crumbs title="Kontakt"/><div className="wrap page"><h1>Kontakt</h1>
   <div className="contact"><div><h2>CTF Container</h2><p>{intro}</p><Address/>
     <p>Haben Sie Fragen dazu, wie wir Ihrem Unternehmen helfen können? <a href="mailto:info@ctfcontainer.de">Schicken Sie uns eine E-Mail</a>, und wir melden uns in Kürze bei Ihnen.</p></div>
     <Form type="contact" preview={!live}/>
   </div></div></>
}
