# CTF Container

German Next.js storefront for ctfcontainer.de. The live catalog reads ECOM on the server. The preview catalog, page content and photos are local. WordPress, WooCommerce and their page builders are not needed at runtime.

## Local preview

Use Node.js 24 or newer. On Windows, extract the project first and double-click **Start-CTF.cmd**. The launcher installs missing packages, prepares thumbnails, builds the preview, and opens the first available loopback port from 4561 to 4580. Keep that window open while using the shop. The first install needs access to npm or a complete local npm cache.

For a terminal preview, run the following commands from the project root.

```sh
npm ci
npm run build
npm start
```

Visit [the local store](http://127.0.0.1:4561/). For development, use `npm run dev`.

## What was imported

The WordPress snapshot includes 14 pages, 21 products, 2 color variations, 6 categories, 128 tags and 273 original gallery photos. Corrected product paths redirect from the original slugs. Tag archives remain reachable for bookmarks and are excluded from the sitemap and indexing.

The two home banners use unbranded photographs from the WordPress media library (attachments 10871 and 10968). The navigation and homepage share the original blue WooCommerce category images. Individual listings retain the original store photography. Shared controls replace decorative theme icons. The old theme's generic signature image, sample projects, administrative data, nonpublished workshops, drafts and import placeholders are excluded. No WordPress accounts, password hashes, customer records or historical orders are included.

The storefront uses curated German content in data/pages.json and data/catalog.json. lib/catalog.mjs maps identifiers, redirects and selected galleries. Page imports are staged in `.private/pages-import.json` for manual review. Preserve the shop’s legal details, business history and current images. Product imports replace editorial corrections. Compare changes in a separate checkout and retain the reviewed content and tests.

## Performance and checks

Next renders the current inventory on the server. Images use local WebP files, separate thumbnails and deferred gallery loads. No runtime WordPress requests, tracking scripts or remote font requests are required. The prebuild, predev and pretest scripts generate disposable image sizes from the tracked full-size WebP files.

```sh
npm test
npm run build
npm run verify
```

Verification starts the built app on a free loopback port, crawls pages and referenced assets, checks canonical links, sitemap entries, redirects and the missing-product response, and exercises an isolated preview account and order. It uses a disposable database and sends no customer notifications. The three WXR comparison tests skip automatically when private exports are unavailable. Run `npm run crawl` to check an already running local preview.

## CTF catalog in ECOM

Production uses the existing ctfcontainer.de tenant. The service reads CTF_ECOM_PUBLIC_KEY from /etc/ctfcontainer-ecom.env (a publishable key only). CTF_ECOM=1 and CTF_STORE_LIVE=1 enable it. Local previews never use the dashboard. Run `node --env-file=/etc/ctfcontainer-ecom.env scripts/ecom-check.mjs` to reconcile published rows. Add `--seed` for an exact initial comparison or a storefront origin to compare rendered pages. For live availability checks set CTF_STORE_DIR and CTF_STORE_LIVE to the service values.

Keep existing slugs and SKUs stable. 21 models map to 22 active rows. The two finishes share a family. The second finish redirects to its color-specific URL. New models, category paths and photos require a storefront release. Preserve each category slug in the comma-separated Kategorien attribute. The specific type or used condition is primary for multi-category products. The catalog also reads the primary category, title, basic formatted copy, attributes, photo order within each gallery, quantity and net EUR price. Enter net prices with up to four decimals. German VAT is added once at 19 percent. Only current advertised prices were imported.

The dashboard quantity is the stock allocation before local reservations. Add new stock to that allocation. Do not manually subtract web orders twice. SQLite on the CTF host remains authoritative for reservations, orders, contacts and quotes. The CTF integration sends no customer data to Supabase. Pages cache reads for 30 seconds and checkout rechecks the current catalog. If ECOM is down, new orders are blocked and quote requests stay available. The import generator in scripts/ecom-import.mjs targets an empty CTF store only and never runs at deployment.

## Orders, quotes and accounts

Preview mode is the default. Use test data only. Prices include standard delivery and unloading in Germany and 19% VAT. The delivery line is zero. The server validates quantities and recomputes all totals. SEPA prepayment is arranged after the seller issues payment instructions. The app never charges a payment method or displays unverified bank details.

The database stores orders, withdrawals and inquiries. Run `npm run inbox` on the host for recent submissions or `npm run inbox -- CTF-REFERENCE` to inspect one. If using an environment file, use `node --env-file=.env.local scripts/inbox.mjs`. New accounts show only orders submitted while signed in. Guests can check out. Automated email verification, password recovery and synchronization with WooCommerce are outside the local workflow.

## Before switching traffic

- Section 19 retains willingness to participate in dispute resolution. The returns page covers customer-arranged withdrawal transport estimated at up to €420 per container. The online form provides a downloadable receipt with the original submission time. Before relying on email, connect and test a transactional receipt sender with the authorized webhook.
- Check the seller against the register, payment beneficiary, invoice and Merchant Center. Verify real product identifiers with suppliers. Do not generate GTINs or manufacturer part numbers.
- The initial sellable quantity is four per model or color. Only the first successful order reserves units. The server reads persistent reservations for each page and checks the balance again inside the SQLite write transaction. Quotes and withdrawals do not adjust inventory. Reconcile cancellations, inspected returns and new deliveries before making stock available again.
- Provide a persistent, backed-up directory through `CTF_STORE_DIR` outside the public assets. The default is `.private/`. Preview and live SQLite databases are separate. Run on one persistent Node host. Use HTTPS, forward the original Host header and apply request limits at the proxy.
- Configure a monitored inbox. An optional `CTF_WEBHOOK_URL` receives new live submissions via HTTPS with an optional server-side `CTF_WEBHOOK_TOKEN`. Use only an authorized recipient. Failed notifications remain visible for follow-up. Arrange invoicing and reconciliation separately.
- For a reviewed release, set `CTF_STORE_LIVE=1` consistently for tests, build and server runtime. Preview builds disable indexing. Keep secrets in the host environment. Never commit the database, exports, credentials or backup archives.

## Namecheap service

The production release uses a separate systemd service on loopback port 4568. From the verified checkout on the target VPS, run `bash deploy/release.sh FULL_COMMIT_SHA`. It builds as an unprivileged user and checks every page on loopback. An existing release can be restored by switching the current symlink to the previously tested release and restarting only ctfcontainer.service.

Use `ctf-inbox` as the server administrator for recent orders and inquiries. Use `ctf-inbox CTF-REFERENCE` for an individual submission. Keep regular SQLite backups of the persistent state under /var/lib/ctfcontainer. Any optional webhook settings belong in /etc/ctfcontainer.env on the host.

The CTF certificate timer checks DNS before requesting HTTPS for the apex and www. Check its status with `journalctl -u ctfcontainer-tls.service`. It never edits DNS. Website traffic should point only to this host with no stale IPv6 targets.

## Refreshing the source snapshot

Use the WordPress Tools export for published pages, products and variations. Keep the three private XML files outside this repository. The optional import tools require Python 3.11+ and the original WPvivid parts for CTF. Use an empty temporary directory for extracted images. Review changes to published IDs, attribute mapping, slugs, counts and new attachments before releasing.

```sh
python scripts/pages.py BACKUP_DIR ../work/pages.xml
python scripts/catalog.py BACKUP_DIR ../work/products.xml ../work/variants.xml
python scripts/extract.py BACKUP_DIR ../work/images
node scripts/images.mjs ../work/images
npm test
npm run build
npm run verify
```

The importers parse data without executing backup PHP or SQL. Images referenced by new products must be present in the supplied uploads. Treat any missing image or unmatched taxonomy as an import issue.
