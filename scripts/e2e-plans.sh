#!/usr/bin/env bash
# Runs scripts/e2e-plans.mjs against a throw-away PocketBase (needs backend/pocketbase from backend/setup.sh).
set -e; cd "$(dirname "$0")/.."
D=$(mktemp -d); PORT=${PORT:-8099}
cp backend/plan-codes.json "$D/codes.bak" 2>/dev/null || true
printf '[{"code":"FC100","percent":100,"days":30},{"code":"HALF","percent":50},{"code":"ONE","percent":100,"max_uses":1}]' > backend/plan-codes.json
mkdir -p backend/premium/fa; echo 'SECRET-BODY paragraph' > backend/premium/fa/learn_resilience_behavior--deep-1.md
./backend/pocketbase superuser upsert su@x.test 'e2e-pass-12345' --dir="$D" --migrationsDir=backend/pb_migrations >/dev/null
./backend/pocketbase serve --http=127.0.0.1:$PORT --dir="$D" --hooksDir=backend/pb_hooks --migrationsDir=backend/pb_migrations >"$D/log" 2>&1 &
PID=$!; trap 'kill $PID 2>/dev/null; rm -rf backend/premium/fa/learn_resilience_behavior--deep-1.md; [ -f "$D/codes.bak" ] && cp "$D/codes.bak" backend/plan-codes.json || rm -f backend/plan-codes.json; rm -rf "$D"' EXIT
for i in $(seq 1 50); do curl -s "http://127.0.0.1:$PORT/api/health" >/dev/null && break; sleep 0.2; done
PB=http://127.0.0.1:$PORT PB_EMAIL=su@x.test PB_PASSWORD='e2e-pass-12345' node scripts/e2e-plans.mjs || { echo '--- server log'; tail -20 "$D/log"; exit 1; }
