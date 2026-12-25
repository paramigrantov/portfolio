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

FOLDER=$(yc config get folder-id)
[ -n "$FOLDER" ] || { echo "ОШИБКА: не выбран каталог. Пришлите скриншот."; exit 1; }

echo "1/3 Создаю робота для загрузки..."
sa=$(yc iam service-account get --name "$SA" --format json 2>/dev/null | id_of || true)
[ -n "$sa" ] || sa=$(yc iam service-account create --name "$SA" --description "Uploads ru.katepalu.com from GitHub" --format json | id_of)
[ -n "$sa" ]

echo "2/3 Разрешаю ему только загружать файлы..."
yc resource-manager folder add-access-binding --id "$FOLDER" --role storage.uploader --subject "serviceAccount:$sa" >/dev/null

echo "3/3 Связываю его с GitHub..."
fed=$(yc iam workload-identity oidc federation get --name "$FED" --format json 2>/dev/null | id_of || true)
[ -n "$fed" ] || fed=$(yc iam workload-identity oidc federation create --name "$FED" \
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
