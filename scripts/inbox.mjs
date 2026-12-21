import { inbox } from '../lib/storage.mjs'

// Run on the application host, with its live or preview environment:
// node scripts/inbox.mjs [CTF-0123456789ABCDEF]
const reference = process.argv[2]?.toUpperCase()
console.log(process.env.CTF_STORE_LIVE === '1' ? 'CTF · Live' : 'CTF · Lokale Vorschau')
try {
  const rows = inbox(reference)
  if (!rows) {
    console.error('Vorgang nicht gefunden.')
    process.exitCode = 1
  } else if (reference) {
    console.log(JSON.stringify(rows, null, 2))
  } else {
    console.table(rows)
    console.log('Letzte 100 Einträge. Details mit node scripts/inbox.mjs CTF-… anzeigen.')
  }
} catch {
  console.error('Keine Datenbank lesbar. Prüfen Sie CTF_STORE_DIR und die Betriebsart. Die Datei entsteht beim ersten Eingang.')
  process.exitCode = 1
}
