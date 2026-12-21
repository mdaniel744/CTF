#!/bin/bash
set -euo pipefail
cd /opt/ctfcontainer/current/deploy
domain=ctfcontainer.de
cert=/etc/letsencrypt/live/$domain/fullchain.pem
conf=/etc/nginx/conf.d/ctfcontainer.conf
ready=$(node dns.mjs)
if ! grep -qxF "$domain" <<<"$ready"; then
  echo "Waiting for public DNS on $domain"
  exit 0
fi
names=(-d "$domain")
www=false
if grep -qxF "www.$domain" <<<"$ready"; then
  names+=(-d "www.$domain")
  www=true
fi
covers() {
  test -r "$cert" && openssl x509 -in "$cert" -noout -checkhost "$1" | grep -q 'does match certificate'
}
if covers "www.$domain" && ! $www; then
  echo 'Waiting for DNS to recover before renewing the two-name certificate'
  exit 0
fi
if ! covers "$domain" || { $www && ! covers "www.$domain"; } || ! openssl x509 -in "$cert" -checkend 1728000 -noout; then
  stamp=/var/lib/ctfcontainer-acme/attempt
  install -d -m 0700 /var/lib/ctfcontainer-acme
  if [[ -f "$stamp" ]] && find "$stamp" -mmin -45 | grep -q .; then
    echo 'Waiting before retrying ACME validation'
    exit 0
  fi
  touch "$stamp"
  certbot certonly --non-interactive --webroot -w /var/www/ctfcontainer-acme \
    --cert-name "$domain" --expand --keep-until-expiring "${names[@]}" \
    --deploy-hook 'nginx -t && systemctl reload nginx'
  touch -d '1 day ago' "$stamp"
fi
covers "$domain"
target=$(mktemp /etc/nginx/conf.d/ctfcontainer.new.XXXXXX)
cat web.conf secure.conf >"$target"
if $www; then
  covers "www.$domain"
  cat alias.conf >>"$target"
fi
if cmp -s "$target" "$conf"; then
  unlink "$target"
  exit 0
fi
cp -p "$conf" "$conf.before-tls"
chmod 644 "$target"
mv -f "$target" "$conf"
if ! nginx -t || ! systemctl reload nginx; then
  cp -p "$conf.before-tls" "$conf"
  exit 1
fi
# The previous Nginx workers can still answer TLS handshakes just after reload.
for attempt in {1..10}; do
  if curl -fsS --max-time 5 --resolve "$domain:443:127.0.0.1" "https://$domain/angebot/" -o /dev/null; then break; fi
  if [[ "$attempt" == 10 ]]; then echo "HTTPS probe failed for $domain" >&2; exit 1; fi
  sleep 1
done
echo "HTTPS active for $ready"
