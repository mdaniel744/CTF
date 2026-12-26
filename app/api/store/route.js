import { products } from '../../../lib/catalog.mjs'
import { prepareSubmission, InputError } from '../../../lib/checkout.mjs'
import { store } from '../../../lib/storage.mjs'
import { readJson, sessionHash } from '../../../lib/request.mjs'

export const runtime = 'nodejs'

function response(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request) {
  try {
    const body = await readJson(request)
    if (body?.preview !== undefined && body.preview !== (process.env.CTF_STORE_LIVE !== '1')) {
      throw new InputError('Der Shop-Modus hat sich geändert. Bitte laden Sie die Seite neu.', 409)
    }
    const submission = prepareSubmission(body, products)
    const receipt = await store(submission, sessionHash(request))
    return response({ ...receipt, items: submission.items, totals: submission.totals,
      ...(submission.type==='withdrawal' && {withdrawal:{name:submission.name,email:submission.email,message:submission.message}}) })
  } catch (error) {
    if (error instanceof InputError) return response({ ok: false, error: error.message }, error.status)
    console.error('CTF submission could not be saved.')
    return response({ ok: false, error: 'Speichern fehlgeschlagen. Bitte versuchen Sie es später erneut.' }, 503)
  }
}
