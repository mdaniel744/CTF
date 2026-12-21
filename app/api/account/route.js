import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { InputError } from '../../../lib/checkout.mjs'
import { database } from '../../../lib/storage.mjs'
import { cookieName, readJson, sessionHash, sha256 } from '../../../lib/request.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const derive = promisify(scrypt)
const lifetime = 7 * 86400
let hashing = 0

function reply(body, status = 200, token) {
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
  if (token !== undefined) {
    const secure = process.env.CTF_STORE_LIVE === '1' ? '; Secure' : ''
    headers['Set-Cookie'] = `${cookieName()}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? lifetime : 0}${secure}`
  }
  return Response.json({ ...body, preview: process.env.CTF_STORE_LIVE !== '1' }, { status, headers })
}

function failure(error) {
  if (error instanceof InputError) return reply({ ok: false, error: error.message }, error.status)
  return reply({ ok: false, error: 'Der Kontobereich ist gerade nicht erreichbar. Bitte versuchen Sie es später erneut.' }, 503)
}

function profile(db, hash) {
  const account = db.prepare(`SELECT a.id, a.name, a.email FROM accounts a
    JOIN sessions s ON a.id = s.account_id WHERE s.hash = ? AND s.expires > ?`).get(hash, Date.now())
  if (!account) return null
  const orders = db.prepare(`SELECT s.reference, s.created, s.data FROM order_owners o
    JOIN submissions s ON s.reference = o.reference WHERE o.account_id = ? ORDER BY s.created DESC`)
    .all(account.id).map(({ reference, created, data }) => {
      const { items, totals } = JSON.parse(data)
      return { reference, created, items, totals }
    })
  return { name: account.name, email: account.email, orders }
}

export function GET(request) {
  const hash = sessionHash(request)
  if (!hash) return reply({ ok: true, account: null })
  let db
  try {
    db = database(false)
    const account = profile(db, hash)
    return reply({ ok: true, account }, 200, account ? undefined : '')
  } catch (error) {
    return failure(error)
  } finally {
    db?.close()
  }
}

async function authenticate(db, body, oldHash) {
  const { action, password } = body
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const register = action === 'register'
  if (!/^[^\s<>@\x00-\x1f]+@[^\s<>@\x00-\x1f]+\.[^\s<>@\x00-\x1f]+$/u.test(email) || email.length > 254) {
    throw new InputError('Bitte geben Sie eine gültige E-Mail-Adresse ein.')
  }
  if (register && (name.length < 2 || name.length > 120 || /[\x00-\x1f\x7f]/.test(name))) {
    throw new InputError('Bitte geben Sie Ihren Namen ein.')
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new InputError('Das Passwort muss 12 bis 128 Zeichen lang sein.')
  }
  // Bound costly hashes and reject rapid repeated attempts on the same login.
  const client = sha256(email)
  const now = Date.now()
  db.prepare('DELETE FROM auth_attempts WHERE time < ?').run(now - 600_000)
  if (hashing >= 3 || !db.prepare(`INSERT INTO auth_attempts SELECT ?, ?
    WHERE (SELECT COUNT(*) FROM auth_attempts WHERE client = ?) < 8`).run(client, now, client).changes) {
    throw new InputError('Bitte warten Sie einige Minuten und versuchen Sie es erneut.', 429)
  }
  const found = db.prepare('SELECT id, salt, digest FROM accounts WHERE email = ?').get(email)
  const salt = found?.salt ?? randomBytes(16)
  let digest
  hashing++
  try {
    digest = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
  } finally {
    hashing--
  }
  if (!register && (!found || !timingSafeEqual(found.digest, digest))) {
    throw new InputError('E-Mail-Adresse oder Passwort stimmt nicht.', 401)
  }
  const id = found?.id || randomUUID()
  const token = randomBytes(32).toString('hex')
  const hash = sha256(token)
  db.exec('BEGIN IMMEDIATE')
  if (register && !db.prepare('INSERT OR IGNORE INTO accounts VALUES (?, ?, ?, ?, ?)')
    .run(id, name, email, salt, digest).changes) {
    throw new InputError('Dieses Konto konnte nicht angelegt werden. Versuchen Sie, sich anzumelden.', 409)
  }
  db.prepare('DELETE FROM auth_attempts WHERE client = ?').run(client)
  db.prepare('DELETE FROM sessions WHERE hash = ? OR expires <= ?').run(oldHash, now)
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash, id, now + lifetime * 1000)
  db.exec('COMMIT')
  return reply({ ok: true, account: profile(db, hash) }, 200, token)
}

export async function POST(request) {
  let db
  try {
    const body = await readJson(request, 4096, true)
    if (!['register', 'login', 'logout'].includes(body?.action)) throw new InputError('Ungültige Anfrage.')
    const hash = sessionHash(request)
    db = database(false)
    if (body.action === 'logout') {
      if (hash) db.prepare('DELETE FROM sessions WHERE hash = ?').run(hash)
      return reply({ ok: true, account: null }, 200, '')
    }
    return await authenticate(db, body, hash)
  } catch (error) {
    return failure(error)
  } finally {
    db?.close()
  }
}
