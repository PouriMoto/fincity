# Finance City backend (PocketBase)
1. Download PocketBase (tested v0.40.6) from pocketbase.io into `backend/` (binary is not committed).
2. `./pocketbase superuser upsert you@example.com 'strong-password' --dir=./pb_data --migrationsDir=./pb_migrations`
3. `./run.sh` (serves :8090 with hooks + migrations). Dashboard: `/_/`.
4. Site build: `PUBLIC_FC_API=https://api.example.com npm run build`.
Production checklist: HTTPS reverse proxy; `--origins=https://your-site` instead of `*`; enable rate limiting in Settings; configure SMTP (verification, password reset); review `users` collection rules; back up `pb_data/`.

## Comments and moderation (S11)
Migration `1700000002_fc_comments.js` + hook `comments.pb.js` are picked up automatically. New comments are `pending`; approve them at `https://your-site/mod/` (superuser email + password, API url) or in the PocketBase dashboard (collection `fc_comments`, field `status`). Users with 3 approved comments (and none hidden) are auto-approved. Extend the word list in `pb_hooks/lib.js` (`BAD_EXACT`, `BAD_STEM`). Restrict `/mod/` with your reverse proxy if you want (it is useless without superuser credentials).

## Plans (B1)
Migration `1700000007_fc_plans.js` + hook `plans.pb.js`. Copy `plan-codes.example.json` to `plan-codes.json` (git-ignored) and edit the codes. Premium section bodies: `npm run premium:extract` writes `backend/premium/` on the machine that builds. Manual grant: add an `fc_plans` row in the dashboard. e2e: `bash scripts/e2e-plans.sh`.
