import List from '../../components/List'
import {Crumbs} from '../../components/Shared'
import {meta,live} from '../../lib/site'
export const metadata=meta('Wunschliste','/wishlist/','Wunschliste',null,true)
export default function Page(){
 return <><Crumbs title="Wunschliste"/><div className="wrap page wishlist"><h1>Wunschliste</h1><List mode="wishlist"/></div></>
}
