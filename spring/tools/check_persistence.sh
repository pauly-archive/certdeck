#!/usr/bin/env bash
# Explicitly requires a NEW, isolated compose project. Leaves test volume intact.
set -euo pipefail
cd "$(dirname "$0")/../.."
export COMPOSE_PROJECT_NAME="aicecheck$(date +%s)$$"
export API_PORT=0
export MYSQL_PASSWORD="$(openssl rand -hex 24)"
export MYSQL_ROOT_PASSWORD="$(openssl rand -hex 24)"
tmp=$(mktemp -d)
cleanup() { docker compose down >&2 || true; rm -r "$tmp"; }
trap cleanup EXIT
docker compose up -d --build
ready() {
  # Docker may assign a new ephemeral host port on restart.
  base="http://$(docker compose port api 8000)/api"
  local i
  for i in $(seq 1 90); do curl -fsS "$base/state" >"$tmp/ready" 2>/dev/null && return 0; sleep 2; done
  docker compose logs --tail=150 api >&2; return 1
}
ready
id=$(jq -er '.cards[0].id' "$tmp/ready")
curl -fsS -H 'Content-Type: application/json' -d "{\"cardId\":$id,\"known\":true}" "$base/answers" >/dev/null
curl -fsS -H 'Content-Type: application/json' -X PUT -d '{"dark":true,"shuffle":false}' "$base/settings" >/dev/null
curl -fsS "$base/state" | jq -S . >"$tmp/before"
jq -e '(.answers|length)==1 and .answers[0].known and .settings.dark and (.settings.shuffle|not)' "$tmp/before" >/dev/null
docker compose restart db
docker compose up -d --wait db
docker compose restart api
ready
jq -S . "$tmp/ready" >"$tmp/after"
diff -u "$tmp/before" "$tmp/after"
curl -fsS -X DELETE "$base/answers" >/dev/null
curl -fsS "$base/state" | jq -e '(.answers|length)==0 and (.cards|length)>0 and .settings.dark' >/dev/null
printf 'Persistence and reset checks passed. Isolated test volume retained: %s_aice_data\n' "$COMPOSE_PROJECT_NAME"
