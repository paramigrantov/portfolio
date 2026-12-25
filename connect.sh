#!/usr/bin/env bash
# Lets GitHub update the site ru.katepalu.com by itself. Run once in Yandex Cloud Shell; safe to run again.
# Creates a robot account that can only read and upload files in Object Storage, and lets it be used
# only by the branch "ru" of the repository paramigrantov/portfolio. No passwords or keys are created.
set -euo pipefail
SA=portfolio-uploader
FED=github-portfolio
SUBJECT='repo:paramigrantov@314035450/portfolio@1510733457:ref:refs/heads/ru'

command -v yc >/dev/null || { echo "ОШИБКА: команда yc не найдена. Запустите это в Cloud Shell."; exit 1; }
trap 'echo; echo "ОШИБКА: настройка не закончена. Пришлите скриншот."' ERR
id_of() { sed -n 's/^  "id": "\([^"]*\)".*/\1/p' | head -1; }   # the id field of the object itself, not of anything nested

folder_of() { sed -n 's/^ *"folder_id": "\([^"]*\)".*/\1/p' | head -1; }
# The folder that holds the site; Cloud Shell does not always have one selected
FOLDER=$(yc storage bucket get --name ru.katepalu.com --format json 2>/dev/null | folder_of || true)
[ -n "$FOLDER" ] || FOLDER=$(yc certificate-manager certificate get --name ru-katepalu-com --format json 2>/dev/null | folder_of || true)
[ -n "$FOLDER" ] || FOLDER=${YC_FOLDER_ID:-}
[ -n "$FOLDER" ] || FOLDER=$(yc config get folder-id 2>/dev/null || true)
if [ -z "$FOLDER" ]; then   # the only folder of the account, if there is just one
  all=$(yc resource-manager folder list --format json 2>/dev/null | sed -n 's/^    "id": "\([^"]*\)".*/\1/p' || true)
  [ "$(wc -w <<<"$all")" -ne 1 ] || FOLDER=$all
fi
if [ -z "$FOLDER" ]; then
  echo "ОШИБКА: не нашёлся каталог с сайтом. Пришлите скриншот вместе со строками ниже."
  yc storage bucket get --name ru.katepalu.com 2>&1 | head -5 || true
  yc resource-manager folder list 2>&1 | head -12 || true
  exit 1
fi

echo "1/3 Создаю робота для загрузки..."
sa=$(yc iam service-account get --name "$SA" --folder-id "$FOLDER" --format json 2>/dev/null | id_of || true)
[ -n "$sa" ] || sa=$(yc iam service-account create --name "$SA" --folder-id "$FOLDER" --description "Uploads ru.katepalu.com from GitHub" --format json | id_of)
[ -n "$sa" ]

echo "2/3 Разрешаю ему только загружать файлы..."
yc resource-manager folder add-access-binding --id "$FOLDER" --role storage.uploader --subject "serviceAccount:$sa" >/dev/null

echo "3/3 Связываю его с GitHub..."
fed=$(yc iam workload-identity oidc federation get --name "$FED" --folder-id "$FOLDER" --format json 2>/dev/null | id_of || true)
[ -n "$fed" ] || fed=$(yc iam workload-identity oidc federation create --name "$FED" --folder-id "$FOLDER" \
  --issuer https://token.actions.githubusercontent.com \
  --jwks-url https://token.actions.githubusercontent.com/.well-known/jwks \
  --audiences https://github.com/paramigrantov --format json | id_of)
[ -n "$fed" ]
known=$(yc iam workload-identity federated-credential list --service-account-id "$sa" --format json 2>/dev/null || true)
case "$known" in
  *"$SUBJECT"*) ;;
  *) yc iam workload-identity federated-credential create --service-account-id "$sa" --federation-id "$fed" \
       --external-subject-id "$SUBJECT" >/dev/null ;;
esac

echo
echo "ГОТОВО. Номер робота: $sa"
echo "Скопируйте эту строку и пришлите её Claude. Это не пароль."
