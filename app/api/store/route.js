import catalog from '../../../data/catalog.json' with { type: 'json' }
import { prepareSubmission, InputError } from '../../../lib/checkout.mjs'
import { store } from '../../../lib/storage.mjs'
import { readJson, sessionHash } from '../../../lib/request.mjs'

export const runtime = 'nodejs'

function response(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request) {
  try {
    const submission = prepareSubmission(await readJson(request), catalog.products)
    return response(await store(submission, sessionHash(request)))
  } catch (error) {
    if (error instanceof InputError) return response({ ok: false, error: error.message }, error.status)
    console.error('CTF submission could not be saved.')
    return response({ ok: false, error: 'Speichern fehlgeschlagen. Bitte versuchen Sie es später erneut.' }, 503)
  }
}
