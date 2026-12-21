import { createHash } from 'node:crypto'
import { InputError } from './checkout.mjs'

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function cookieName() {
  return process.env.CTF_STORE_LIVE === '1' ? '__Host-ctf_session' : 'ctf_preview'
}

export function sessionHash(request) {
  const prefix = cookieName() + '='
  const token = request.headers.get('cookie')?.split(/;\s*/).find(s => s.startsWith(prefix))?.slice(prefix.length)
  return token && /^[a-f0-9]{64}$/.test(token) ? sha256(token) : null
}

export async function readJson(request, maxBytes = 65536, requireOrigin = false) {
  const { headers } = request
  const site = headers.get('sec-fetch-site')
  const origin = headers.get('origin')
  const host = headers.get('host') ?? new URL(request.url).host
  const local = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
  const sameHost = origin === 'https://' + host || (local && origin === 'http://' + host)
  if ((site && site !== 'same-origin') || ((origin || requireOrigin) && !sameHost)) {
    throw new InputError('Diese Anfrage ist nicht zulässig.', 403)
  }
  if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new InputError('Ungültiges Datenformat.', 415)
  }
  const chunks = []
  let received = 0
  for await (const chunk of request.body || []) {
    received += chunk.byteLength
    if (received > maxBytes) throw new InputError('Die Nachricht ist zu lang.', 413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new InputError('Bitte überprüfen Sie Ihre Eingaben.')
  }
}
