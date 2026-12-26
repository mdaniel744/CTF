import {cache} from 'react'
import {connection} from 'next/server'
import {withInventory} from './catalog.mjs'
import {reservations} from './storage.mjs'
import {catalogSnapshot} from './ecom.mjs'

// One stock snapshot for the page, its structured offer and the cart.
export const inventory=cache(async()=>{
  await connection()
  const {products,categories}=await catalogSnapshot()
  return {products:withInventory(reservations(),products),categories}
})
