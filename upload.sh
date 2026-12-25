#!/usr/bin/env bash
# Puts the Russian copy of the site into the Yandex Object Storage bucket ru.katepalu.com turns on website hosting
# and requests a free Let's Encrypt certificate for the address.
# Run it in Yandex Cloud Shell. Safe to run again: files are overwritten with the current version, nothing else is touched.
set -euo pipefail
BUCKET=ru.katepalu.com
SRC=https://codeload.github.com/paramigrantov/portfolio/tar.gz/refs/heads/ru

command -v yc >/dev/null || { echo "ОШИБКА: команда yc не найдена. Запустите это в Cloud Shell."; exit 1; }
if ! yc storage bucket get --name "$BUCKET" >/dev/null 2>&1; then
  echo "Бакета ещё нет, создаю $BUCKET..."
  yc storage bucket create --name "$BUCKET" --public-read >/dev/null || { echo "ОШИБКА: не получилось создать бакет. Пришлите скриншот."; exit 1; }
fi

TMP=$(mktemp -d)
echo "1/4 Скачиваю сайт..."
curl -fsSL "$SRC" | tar xz -C "$TMP" --strip-components=1

echo "2/4 Загружаю файлы, это займёт пару минут..."
cd "$TMP/site"
total=0
put() {   # put EXTENSION CONTENT-TYPE: every file of one kind goes up with the right type, or the browser would not show it
  local dir="$TMP/by-type/$1" n
  mkdir -p "$dir"
  find . -type f -name "*.$1" -exec cp --parents {} "$dir" \;
  n=$(find "$dir" -type f | wc -l)
  [ "$n" -gt 0 ] || return 0
  yc storage s3 cp "$dir" "s3://$BUCKET/" --recursive --content-type "$2" --only-show-errors
  total=$((total + n))
}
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
all=$(find . -type f | wc -l)
[ "$total" -eq "$all" ] || { echo "ОШИБКА: загружено $total файлов из $all. Пришлите скриншот."; exit 1; }

echo "3/4 Включаю сайт..."
yc storage bucket update --name "$BUCKET" --public-read --website-settings '{"index": "index.html", "error": "index.html"}' >/dev/null

echo "4/4 Проверяю сертификат безопасности..."
CERT=ru-katepalu-com
cert_id() { yc certificate-manager certificate get --name "$CERT" --format json 2>/dev/null | sed -n 's/^  "id": "\([^"]*\)".*/\1/p' | head -1; }
id=$(cert_id || true)
new=
if [ -z "$id" ]; then
  new=1
  yc certificate-manager certificate request --name "$CERT" --domains "$BUCKET" --challenge dns >/dev/null
  id=$(cert_id || true)
fi

echo
echo "ГОТОВО. Загружено файлов: $total"
if [ -n "$new" ]; then
  echo "Номер сертификата: ${id:-не получен}"
  echo "Скопируйте эти две строки и пришлите их Claude."
fi
