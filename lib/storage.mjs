import { randomUUID } from 'node:crypto'
import { existsSync, closeSync, mkdirSync, openSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { products, selectOffer } from './catalog.mjs'
import { InputError } from './checkout.mjs'

export function database(readOnly, preview = process.env.CTF_STORE_LIVE !== '1') {
  const folder = resolve(process.env.CTF_STORE_DIR || '.private')
  const file = resolve(folder, preview ? 'preview.sqlite' : 'live.sqlite')
  if (!readOnly) {
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    closeSync(openSync(file, 'a', 0o600))
  }
  const db = new DatabaseSync(file, { readOnly, timeout: 3000 })
  if (!readOnly) {
    db.exec(`CREATE TABLE IF NOT EXISTS submissions (
      request_id TEXT PRIMARY KEY,
      reference TEXT UNIQUE NOT NULL,
      created TEXT NOT NULL,
      data TEXT NOT NULL,
      notification TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_reservations (
      reference TEXT NOT NULL REFERENCES submissions(reference),
      offer_id INTEGER NOT NULL, units INTEGER NOT NULL CHECK(units > 0),
      PRIMARY KEY (reference,offer_id)
    );
    CREATE INDEX IF NOT EXISTS reserved_offer ON stock_reservations(offer_id);
    CREATE INDEX IF NOT EXISTS submission_dates ON submissions (created);
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      salt BLOB NOT NULL, digest BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id),
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_owners (
      reference TEXT PRIMARY KEY REFERENCES submissions(reference),
      account_id TEXT NOT NULL REFERENCES accounts(id)
    );
    CREATE INDEX IF NOT EXISTS owner_index ON order_owners (account_id);
    CREATE TABLE IF NOT EXISTS auth_attempts (client TEXT NOT NULL, time INTEGER NOT NULL);`)
  }
  return db
}

// Initial balances refer to sellable units on the cutover date. Earlier orders
// are already reflected in them. Do not recount legacy submissions on deploy.
export function reservations() {
  const file = process.env.CTF_STORE_LIVE === '1' ? 'live.sqlite' : 'preview.sqlite'
  if (!existsSync(resolve(process.env.CTF_STORE_DIR || '.private', file))) return new Map()
  const db = database(true)
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stock_reservations'").get()) return new Map()
    const rows = db.prepare('SELECT offer_id, sum(units) AS units FROM stock_reservations GROUP BY offer_id').all()
    return new Map(rows.map(r => [r.offer_id, r.units]))
  } finally { db.close() }
}

function reserve(db, reference, items, catalog) {
  const reserved = db.prepare('SELECT coalesce(sum(units),0) AS units FROM stock_reservations WHERE offer_id = ?')
  const insert = db.prepare('INSERT INTO stock_reservations(reference,offer_id,units) VALUES (?,?,?)')
  for (const item of items) {
    const product = catalog.find(p => p.id === item.id)
    const offer = selectOffer(product,item.variantId)
    if (reserved.get(offer.id).units + item.qty > offer.quantity) {
      throw new InputError('Die gewünschte Menge ist nicht mehr verfügbar. Bitte aktualisieren Sie den Warenkorb oder fordern Sie ein Angebot an.',409)
    }
    insert.run(reference,offer.id,item.qty)
  }
}

export function inbox(reference) {
  const db = database(true, process.env.CTF_STORE_LIVE !== '1')
  try {
    if (reference) {
      const row = db.prepare('SELECT * FROM submissions WHERE reference = ?').get(reference)
      return row && { reference, created: row.created, notification: row.notification, ...JSON.parse(row.data) }
    }
    return db.prepare(`SELECT created, reference, json_extract(data, '$.type') AS type,
      json_extract(data, '$.totals.total') AS gross_eur, notification
      FROM submissions ORDER BY created DESC LIMIT 100`).all()
  } finally {
    db.close()
  }
}

function record(submission, preview, notify, sessionHash, catalog) {
  const db = database(false, preview)
  try {
    db.exec('BEGIN IMMEDIATE')
    const json = JSON.stringify(submission)
    const prior = db.prepare('SELECT data, reference, created FROM submissions WHERE request_id = ?').get(submission.requestId)
    if (prior) {
      if (prior.data !== json) {
        throw new InputError('Diese Anfragenummer wurde bereits verwendet. Bitte laden Sie die Seite neu.', 409)
      }
      return { reference: prior.reference, created: prior.created, fresh: false }
    }
    // Bound repeated sends from a single address without collecting visitor IP addresses.
    const since = new Date(Date.now() - 60_000).toISOString()
    const { count } = db.prepare(`SELECT COUNT(*) AS count FROM submissions
      WHERE created >= ? AND json_extract(data, '$.email') = ? COLLATE NOCASE`).get(since, submission.email)
    if (count >= 10) throw new InputError('Bitte warten Sie kurz, bevor Sie eine weitere Anfrage senden.', 429)
    const reference = 'CTF-' + randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()
    const created = new Date().toISOString()
    db.prepare('INSERT INTO submissions VALUES (?, ?, ?, ?, ?)').run(
      submission.requestId, reference, created, json, notify ? 'pending' : 'local')
    if (submission.type === 'order') reserve(db,reference,submission.items,catalog)
    // Link only at initial checkout, using a valid session. Guest orders cannot be claimed later.
    if (sessionHash && submission.type === 'order') {
      db.prepare(`INSERT INTO order_owners(reference, account_id)
        SELECT ?, account_id FROM sessions WHERE hash = ? AND expires > ?`)
        .run(reference, sessionHash, Date.now())
    }
    db.exec('COMMIT')
    return { reference, created, fresh: true }
  } finally {
    // Closing rolls back any still-open transaction on a failed or repeated submission.
    db.close()
  }
}

async function sendNotification(endpoint, payload) {
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.username || url.password) return false
  const headers = { 'Content-Type': 'application/json', 'Idempotency-Key': payload.requestId }
  const token = process.env.CTF_WEBHOOK_TOKEN
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(url, {
    method: 'POST', headers, body: JSON.stringify(payload), cache: 'no-store',
    signal: AbortSignal.timeout(5000), redirect: 'error',
  })
  await response.body?.cancel()
  return response.ok
}

export async function store(submission, sessionHash = null, catalog = products) {
  const preview = process.env.CTF_STORE_LIVE !== '1'
  const endpoint = !preview && process.env.CTF_WEBHOOK_URL
  const { reference, created, fresh } = record(submission, preview, Boolean(endpoint), sessionHash, catalog)
  // Commit first. Notification failures cannot lose an order or trigger a duplicate on retry.
  if (fresh && endpoint) {
    const sent = await sendNotification(endpoint, { reference, created, ...submission }).catch(() => false)
    try {
      const db = database(false, preview)
      try {
        db.prepare('UPDATE submissions SET notification = ? WHERE reference = ?')
          .run(sent ? 'sent' : 'failed', reference)
      } finally {
        db.close()
      }
    } catch {
      console.error('CTF notification status pending for', reference)
    }
    if (!sent) console.error('CTF notification failed for', reference)
  }
  return { ok: true, reference, created, preview }
}
