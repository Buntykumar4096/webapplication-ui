#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
read -r -p 'Existing Super Admin email: ' ADMIN_INITIAL_EMAIL
read -r -s -p 'New password: ' ADMIN_INITIAL_PASSWORD; printf '\n'
export ADMIN_INITIAL_EMAIL ADMIN_INITIAL_PASSWORD
trap 'unset ADMIN_INITIAL_PASSWORD ADMIN_INITIAL_EMAIL' EXIT
if [[ "${ADMIN_USE_DOCKER:-false}" == true ]]; then
 docker compose exec -T -e ADMIN_INITIAL_EMAIL -e ADMIN_INITIAL_PASSWORD backend java -jar /app/app.jar --spring.main.web-application-type=none --admin.recover=true
else
 java -jar "${ADMIN_JAR:-backend/target/roomkhojo-api-0.1.0.jar}" --spring.main.web-application-type=none --admin.recover=true
fi
