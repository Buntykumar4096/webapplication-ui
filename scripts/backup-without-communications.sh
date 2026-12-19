#!/usr/bin/env bash
# Restorable schema + durable application data; communication history is deliberately excluded.
set -euo pipefail
: "${MYSQL_HOST:?}" "${MYSQL_PORT:?}" "${MYSQL_DATABASE:?}" "${MYSQL_USER:?}" "${MYSQL_PASSWORD:?}"
[[ "$MYSQL_DATABASE" =~ ^[a-zA-Z0-9_]+$ ]] || { echo 'Invalid database name' >&2; exit 1; }
output="${1:?Pass an output .sql filename}"
[[ ! -e "$output" ]] || { echo 'Output already exists' >&2; exit 1; }
umask 077
export MYSQL_PWD="$MYSQL_PASSWORD"
args=(--host="$MYSQL_HOST" --port="$MYSQL_PORT" --user="$MYSQL_USER" --single-transaction --skip-lock-tables --no-tablespaces)
# Use MYSQL_SSL_CA for a verified remote TLS connection.
if [[ -n "${MYSQL_SSL_CA:-}" ]]; then args+=(--ssl-mode=VERIFY_IDENTITY --ssl-ca="$MYSQL_SSL_CA"); fi
excluded=()
for table in conversations conversation_members chat_messages rent_offers communication_notifications communication_preferences communication_tickets push_subscriptions communication_push_queue; do excluded+=(--ignore-table="$MYSQL_DATABASE.$table"); done
schema=$(mktemp); data=$(mktemp)
trap 'rm -f -- "$schema" "$data"' EXIT
mysqldump "${args[@]}" --no-data "$MYSQL_DATABASE" > "$schema"
mysqldump "${args[@]}" --no-create-info "${excluded[@]}" "$MYSQL_DATABASE" > "$data"
# noclobber prevents overwriting an existing backup even if another process created it meanwhile.
(set -o noclobber; cat "$schema" "$data" > "$output")
printf '%s\n' 'Backup saved without communication or push subscription data.'
