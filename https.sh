#!/usr/bin/env bash
# Waits until the certificate for ru.katepalu.com is issued, then turns on HTTPS for the bucket. Safe to run again.
set -euo pipefail
BUCKET=ru.katepalu.com
CERT=ru-katepalu-com
command -v yc >/dev/null || { echo "ОШИБКА: команда yc не найдена. Запустите это в Cloud Shell."; exit 1; }
field() { yc certificate-manager certificate get --name "$CERT" --format json | sed -n "s/^  \"$1\": \"\([^\"]*\)\".*/\1/p" | head -1; }

echo "Жду, пока выпустят сертификат. Это может занять до 20 минут, окно не закрывайте."
for i in $(seq 1 60); do
  status=$(field status)
  case "$status" in
    ISSUED) break ;;
    INVALID) echo "ОШИБКА: сертификат не выпустили. Пришлите скриншот."; yc certificate-manager certificate get --name "$CERT" --full; exit 1 ;;
  esac
  printf '.'; sleep 20
done
echo
[ "$status" = ISSUED ] || { echo "ПОКА НЕ ГОТОВО: статус $status. Ничего страшного, запустите эту же команду через час."; exit 0; }

yc storage bucket set-https --name "$BUCKET" --certificate-id "$(field id)" >/dev/null
echo "ГОТОВО. Сертификат подключён, сайт откроется по адресу https://$BUCKET в течение получаса."
