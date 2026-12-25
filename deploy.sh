#!/usr/bin/env bash
# Runs in GitHub Actions (.github/workflows/deploy.yml): uploads the files of site/ that differ from the published ones.
set -euo pipefail
LIM='--connect-timeout 10 --speed-limit 1000 --speed-time 20 --retry-all-errors'   # a stalled connection is dropped and tried again
export LIM
BUCKET=ru.katepalu.com
STORE=https://storage.yandexcloud.net/$BUCKET

JWT=$(curl -fsS --retry 3 -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
  "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=https://github.com/$GITHUB_REPOSITORY_OWNER" | jq -r .value)
echo "::add-mask::$JWT"
echo "Subject: $(jq -rR 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | . + "=" * ((4 - length % 4) % 4) | @base64d | fromjson | .sub' <<<"$JWT")"

if [ -z "${SA_ID:-}" ]; then
  echo "Storage answers: $(curl -sS -o /dev/null -w '%{http_code}' --retry 3 -I "$STORE/index.html")"
  echo "Not connected to Yandex Cloud yet, nothing uploaded."
  exit 0
fi

ANSWER=$(curl -sS --retry 3 https://auth.yandex.cloud/oauth/token \
  --data-urlencode grant_type=urn:ietf:params:oauth:grant-type:token-exchange \
  --data-urlencode requested_token_type=urn:ietf:params:oauth:token-type:access_token \
  --data-urlencode subject_token_type=urn:ietf:params:oauth:token-type:id_token \
  --data-urlencode "audience=$SA_ID" --data-urlencode "subject_token=$JWT")
TOKEN=$(jq -r '.access_token // empty' <<<"$ANSWER")
[ -n "$TOKEN" ] || { echo "Yandex Cloud refused: $(jq -c 'del(.access_token)' <<<"$ANSWER")"; exit 1; }
echo "::add-mask::$TOKEN"
export TOKEN STORE

send() {   # send FILE CONTENT-TYPE: skipped when the published file is already the same
  local f=${1#./} have want
  want=$(md5sum <"$1" | cut -d' ' -f1)
  have=$(curl -sS $LIM --max-time 30 --retry 3 -I "$STORE/$f" | tr -d '\r"' | sed -n 's/^[Ee][Tt][Aa][Gg]: *//p')
  [ "$have" != "$want" ] || return 0
  curl -fsS $LIM --max-time 300 --retry 3 -o /dev/null -T "$1" -H "Authorization: Bearer $TOKEN" -H "Content-Type: $2" "$STORE/$f" \
    || { echo "FAILED $f"; return 1; }
  echo "uploaded $f"
}
export -f send
put() {   # put EXTENSION CONTENT-TYPE
  find . -type f -name "*.$1" -print0 | CT=$2 xargs -0 -r -P 6 -I{} bash -c 'send "$1" "$CT"' _ {}
}
cd site
unknown=$(find . -type f | grep -vE '\.(css|js|svg|webp|png|jpg|mp4|woff2|pdf|txt|xml|html)$' || true)
[ -z "$unknown" ] || { echo "No content type is set for: $unknown"; exit 1; }
put css   'text/css; charset=utf-8'
put js    'text/javascript; charset=utf-8'
put svg   'image/svg+xml'
put webp  'image/webp'
put png   'image/png'
put jpg   'image/jpeg'
put mp4   'video/mp4'
put woff2 'font/woff2'
put pdf   'application/pdf'
put txt   'text/plain; charset=utf-8'
put xml   'application/xml'
put html  'text/html; charset=utf-8'      # pages last, when everything they need is already there
echo "Done."
