#!/bin/bash
# Run from an audited checkout at the requested, pinned commit on the CTF VPS.
set -euo pipefail
cd "$(dirname "$0")/.."
sha=$(git rev-parse HEAD)
test "$sha" = "$1"
test "$(id -u)" = 0
test -z "$(git status --porcelain --untracked-files=no)"
ip -4 -br addr show scope global | grep -q '209\.74\.72\.36/'
test -x /usr/bin/node
node -e "if(+process.versions.node.split('.')[0]<24) process.exit(1)"
for tool in nginx certbot systemd-run git curl; do command -v "$tool"; done
systemctl is-active nginx
root=/opt/ctfcontainer
site=$root/releases/$sha
cache=ctf-build-${sha:0:10}
unit=ctfcontainer.service
conf=/etc/nginx/conf.d/ctfcontainer.conf
if [[ ! -L "$root/current" ]]; then
  test ! -e "$root/current"
  test ! -e "$conf"
  test ! -e /etc/systemd/system/$unit
  test ! -e /usr/local/sbin/ctf-inbox
  if nginx -T 2>/dev/null | grep -E 'server_name .*ctfcontainer\.de' >/dev/null; then echo "Existing CTF host detected"; exit 1; fi
  if ss -H -ltn sport = :4568 | grep -q .; then echo "Port 4568 in use"; exit 1; fi
fi
nginx -t
install -d -m 755 "$root/releases" "$root/sources"
src=$root/sources/$sha
install -d -m 755 "$src"
git archive "$sha" | tar -x -C "$src"
if [[ ! -e "$site/.next/BUILD_ID" ]]; then
  # Compile and run tests in a transient unprivileged service with its own cache.
  systemd-run --wait --pipe --collect --unit="$cache" \
    -p DynamicUser=yes -p CacheDirectory="$cache" -p WorkingDirectory="/var/cache/$cache" \
    -p PrivateTmp=yes -p NoNewPrivileges=yes -p MemoryMax=2600M -p CPUQuota=180% \
    -E HOME="/var/cache/$cache" -E CTF_STORE_LIVE=1 -E NEXT_TELEMETRY_DISABLED=1 \
    /usr/bin/bash -ec 'cp -R "$1/." .; npm ci --no-fund --no-audit; npm test; npm run build' build "$src"
  build=/var/cache/$cache
  test -s "$build/.next/BUILD_ID"
  install -d -m 755 "$site"
  cp -a --no-preserve=ownership "$build"/{.next,public,node_modules,app,components,data,lib,scripts,deploy,package.json,package-lock.json,next.config.mjs} "$site/"
  chmod -R u=rwX,go=rX "$site"
fi
node --env-file=/etc/ctfcontainer-ecom.env "$site/scripts/ecom-check.mjs"
old=$(readlink "$root/current" || true)
link_release() {
  ln -sfn "$1" "$root/next-release"
  mv -Tf "$root/next-release" "$root/current"
}
rollback() {
  echo "Release check failed, reverting storefront service" >&2
  if [[ -n "$old" ]]; then
    link_release "$old"
    systemctl restart "$unit"
  else
    systemctl stop "$unit"
  fi
}
for f in ctfcontainer.service ctfcontainer-tls.service ctfcontainer-tls.timer; do
  install -m 644 "$site/deploy/$f" /etc/systemd/system/
done
install -m 755 "$site/deploy/ctf-inbox" /usr/local/sbin/ctf-inbox
install -d -m 755 /var/www/ctfcontainer-acme/.well-known/acme-challenge
systemctl daemon-reload
link_release "$site"
trap rollback ERR
systemctl restart "$unit"
url=http://127.0.0.1:4568
curl -fsS --retry 8 --retry-connrefused --retry-delay 1 "$url/api/account/" | grep -F '"preview":false'
curl -fsS "$url/robots.txt" | grep -F 'Sitemap: https://ctfcontainer.de/sitemap.xml'
curl -fsS "$url/angebot/" | grep -F 'Ohne Modell anfragen' >/dev/null
curl -fsS "$url/agb/" | grep -F 'Eine Verpflichtung zur Teilnahme besteht nicht' >/dev/null
node "$site/scripts/crawl.mjs" "$url"
CTF_STORE_DIR=/var/lib/ctfcontainer CTF_STORE_LIVE=1 node --env-file=/etc/ctfcontainer-ecom.env "$site/scripts/ecom-check.mjs" "$url"
trap - ERR
if [[ ! -e "$conf" ]]; then
  install -m 644 "$site/deploy/web.conf" "$conf"
  if ! nginx -t || ! systemctl reload nginx; then
    mv "$conf" "$conf.failed"
    exit 1
  fi
fi
printf 'ctf-ok' > /var/www/ctfcontainer-acme/.well-known/acme-challenge/ctf-ready
chmod 0644 /var/www/ctfcontainer-acme/.well-known/acme-challenge/ctf-ready
for domain in ctfcontainer.de www.ctfcontainer.de; do
  # Allow new Nginx workers to start before probing the freshly added host.
  for attempt in {1..10}; do
    if curl -fsS -H "Host: $domain" http://127.0.0.1/.well-known/acme-challenge/ctf-ready | grep -Fx 'ctf-ok'; then break; fi
    if [[ "$attempt" == 10 ]]; then echo "Challenge route not ready for $domain" >&2; exit 1; fi
    sleep 1
  done
done
systemctl enable "$unit"
systemctl enable --now ctfcontainer-tls.timer
systemctl is-active "$unit" ctfcontainer-tls.timer nginx
echo "CTF release $sha verified on loopback."
node "$site/deploy/dns.mjs"
