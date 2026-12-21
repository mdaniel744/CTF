import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { POST, GET } from '../app/api/account/route.js'
import { POST as checkout } from '../app/api/store/route.js'
import { database } from '../lib/storage.mjs'

const directory = mkdtempSync(join(tmpdir(), 'ctf-account-test-'))
process.env.CTF_STORE_DIR = directory
process.env.CTF_STORE_LIVE = '0'
delete process.env.CTF_WEBHOOK_URL
after(() => rmSync(directory, { recursive: true, force: true }))

const origin = 'http://127.0.0.1:4561'
const credentials = { name: 'Test Person', email: 'account@example.invalid', password: 'a temporary password' }
const order = {
  type: 'order', name: credentials.name, email: credentials.email, terms: true, street: 'Teststraße 1',
  city: 'Berlin', zip: '10115', items: [{ id: 10556, qty: 1 }],
}
const post = (body, cookie = '', headers = {}, route = 'account') => new Request(origin + '/api/' + route + '/', {
  method: 'POST', headers: { 'content-type': 'application/json', cookie, origin, ...headers }, body: JSON.stringify(body),
})
const login = (action, fields = {}, cookie = '') => POST(post({ action, ...credentials, ...fields }, cookie))
const current = async cookie => (await GET(new Request(origin + '/api/account/', { headers: { cookie } })).json()).account
const session = result => result.headers.get('set-cookie').split(';')[0]
const place = async (cookie, requestId = randomUUID()) =>
  (await checkout(post({ ...order, requestId }, cookie, {}, 'store'))).json()

test('account mutations require same-origin JSON, a valid email and a long password', async () => {
  for (const badOrigin of ['', 'https://other.invalid']) {
    const denied = await POST(post({ action: 'register', ...credentials }, '', { origin: badOrigin }))
    assert.equal(denied.status, 403)
  }
  assert.equal((await login('register', { password: 'short' })).status, 400)
  assert.equal((await login('register', { email: 'bad' })).status, 400)
  assert.equal(await current('ctf_preview=invalid'), null)
})

test('registration separates guest orders and links only new authenticated purchases', async () => {
  const guestId = randomUUID()
  const guest = await place('', guestId)
  assert.equal(guest.ok, true)
  const registration = await login('register')
  assert.equal(registration.status, 200)
  const cookie = session(registration)
  assert.match(registration.headers.get('set-cookie'), /HttpOnly; SameSite=Lax; Max-Age=604800/)
  assert.match(registration.headers.get('cache-control'), /no-store/)
  const initial = await registration.json()
  assert.equal(initial.preview, true)
  assert.deepEqual(initial.account, { name: credentials.name, email: credentials.email, orders: [] })
  assert.equal((await login('register')).status, 409)
  assert.equal((await login('login', { password: 'incorrect password' })).status, 401)
  assert.deepEqual(await place(cookie, guestId), guest)
  assert.deepEqual((await current(cookie)).orders, [])
  const purchase = await place(cookie)
  const own = await current(cookie)
  assert.equal(own.orders.length, 1)
  assert.equal(own.orders[0].reference, purchase.reference)
  assert.equal(own.orders[0].totals.total, 1970)
  const other = await login('register', { email: 'other@example.invalid' })
  assert.deepEqual((await current(session(other))).orders, [])

  const db = database(true)
  try {
    const rows = db.prepare('SELECT salt,digest FROM accounts').all()
    assert.equal(rows[0].digest.length, 64)
    assert.notDeepEqual(rows[0].salt, rows[1].salt)
    assert.notDeepEqual(rows[0].digest, rows[1].digest)
    assert.ok(db.prepare('SELECT hash FROM sessions').all().every(row => !cookie.includes(row.hash)))
  } finally { db.close() }

  const logout = await POST(post({ action: 'logout' }, cookie))
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
  assert.equal(await current(cookie), null)
  const signedIn = await login('login', { email: credentials.email.toUpperCase() })
  assert.notEqual(session(signedIn), cookie)
  assert.deepEqual(await current(session(signedIn)), own)
  const writer = database(false)
  try {
    writer.exec('UPDATE sessions SET expires = 0')
  } finally { writer.close() }
  assert.equal(await current(session(signedIn)), null)
  assert.equal((await place(session(signedIn))).ok, true)
  const again = await login('login')
  assert.deepEqual(await current(session(again)), own)
})

test('live mode requires separate accounts and issues a secure host-only cookie', async () => {
  process.env.CTF_STORE_LIVE = '1'
  try {
    assert.equal((await login('login')).status, 401)
    const result = await login('register')
    assert.equal((await result.json()).preview, false)
    assert.match(result.headers.get('set-cookie'), /^__Host-ctf_session=[\da-f]{64}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=604800; Secure$/)
    assert.deepEqual((await current(session(result))).orders, [])
  } finally {
    process.env.CTF_STORE_LIVE = '0'
  }
})
