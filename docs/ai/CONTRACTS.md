# Backend contract (implemented in S4; client already calls it when PUBLIC_FC_API is set)

Base = `PUBLIC_FC_API` (PocketBase with `pb_hooks`). All JSON, CORS for the site origin.

POST `/fc/events`  body `{ aid: string, events: [{ e: string, d?: object, t: number, p: string }] }` -> 204
 - Sent with `fetch` + `keepalive` + `credentials:'omit'` (NOT sendBeacon: its credentials mode breaks wildcard CORS). Stored in `fc_events`. Cap 200 per batch. `aid` must match `^a_[a-z0-9]{1,40}$`.

GET `/fc/ask/:id` -> `{ n: number, counts: number[] }`  (counts[i] = votes for option index i; missing index = 0)
POST `/fc/ask/:id` body `{ aid, choice: number 0..50 }` -> 204. Unique (ask_id, aid): a repeat vote from the same aid is ignored. (Gotcha: `choice` field must NOT be `required`: PocketBase treats 0 as blank.)

POST `/fc/result` body `{ aid, kind: 'ask'|'mission'|'lesson'|'think'|'game'|'worksheet', ref, data }` -> 204. Upsert by (aid, kind, ref); for game/worksheet the server keeps only bands/flags/short strings/small ints (`lib.js::safe`); sets `user` when an auth token is sent.
 - ask data `{choice, correct|null}` · mission data `{pct, state: boolean[]}` · lesson (ref = pathname) data `{done, at}`.

POST `/fc/link` body `{ aid }` + `Authorization: <user token>` -> `{linked: n}`. Attaches anonymous rows (results, asks, events) to the signed-in user. Called by the site after login;

GET `/fc/me/results` + auth -> `{ results: [{kind, ref, data, updated}] }` latest per (kind, ref). 401 if not signed in.

Accounts: PocketBase `users` collection, called directly: `POST /api/collections/users/records` (register: email, password, passwordConfirm, name) and `POST /api/collections/users/auth-with-password {identity, password}` -> `{token, record}`.

Collections (rules null = superuser only; all access through hooks): `fc_events(aid, event, data, path, ts, user, created)`, `fc_asks(ask_id, aid, choice, user, created)` unique (ask_id, aid), `fc_results(aid, kind, ref, data, user, created, updated)` unique (aid, kind, ref). Built-in `users`.

(Cancelled by D1: no external studio, no `?aid=&from=` links.)
Privacy: free-text answers (`Think`) never leave the device. Show percentages only when n >= 30.

## Comments (S11)
Collections `fc_comments(lesson, user, parent, type, body, status, likes, reports, lang, created)` and `fc_comment_marks(comment, user, kind like|report)`; rules null, access only through `pb_hooks/comments.pb.js` (helpers in `lib.js`).
- `GET /fc/comments?lesson=<path>/<slug>` -> `{items:[{id,parent,type,body,name,likes,created,mine,liked,status}]}` approved + the caller's own pending. Never returns email.
- `POST /fc/comments` (auth) `{lesson,type:question|experience|idea,body,parent?,lang}` -> 201 `{id,status}`; 422 `{error: short|links|personal|profanity|duplicate}`, 429 `{error:'rate'}` (3 per 10 min, 15 per day). Status `pending`, or `approved` when the user already has >= 3 approved comments and none hidden/reported. Replies are 1 level, only to approved top-level comments.
- `DELETE /fc/comments/:id` (auth, own only; removes replies and marks). `POST /fc/comments/:id/like` toggles -> `{likes,liked}`. `POST /fc/comments/:id/report` (one per user; 3 distinct reports set status `reported` = hidden).
- `GET /fc/feed?path=<id>&limit=8` -> latest approved top-level `{id,lesson,type,name,created}` (no text).
- Deleting an account deletes its comments (cascade). Moderation: `/mod/` (superuser login) or PocketBase dashboard: set `status` to approved / hidden.

## U4 activity history (migration 1700000004) and U5 assessments (migration 1700000005)
Collections (rules null, hooks only, insert-only, cascade-deleted with the user): `fc_activity_sessions(sid unique, aid, activity, version, ref, status, user)`, `fc_activity_results(sid unique, activity, version, data, user)`, `fc_activity_events(sid+event unique, activity, event, data, ts, user)`, `fc_assessments(client_id unique, assessment_id, assessment_version, scope, completed_at, consent_version, indicators, context, user)`. `fc_results` is unchanged (still upserts the latest per aid+kind+ref).
- `POST /fc/result` (kind worksheet|game) with `data {a: activity id, v, sid, ...}` AND an auth token: also inserts session+result rows (one transaction). Same `sid` again = no-op; a new attempt has a new `sid` = new rows. Anonymous: legacy row only (D5). Invalid `a`/`sid`/`v` = legacy row only.
- `POST /fc/events` with auth: events `<worksheet|game>_activity_(start|complete|fail)` with valid `{a,v,sid}` are also stored in `fc_activity_events` (idempotent per sid+event). The clients now send the auth header with events.
- `GET /fc/me/sessions[?activity=<id>]` (auth) -> `{sessions:[{sid,activity,version,ref,created,data}]}` newest first, max 200.
- `POST /fc/assessment` (auth) body = `toPayload()` of `src/lib/baseline.mjs`: `{client_id 'as_…', assessment_id 'baseline', assessment_version, scope 'baseline', completed_at, consent_version, indicators:[{id,v 1-9,t,s,ver}], context:{goal,income,focus}}` -> 201, or 200 `{duplicate:true}` (never updates); 400 on any non-categorical value (strict format allowlist in `lib.js::cleanAssessment`).
- `GET /fc/me/assessments` (auth) -> `{assessments:[...]}` newest first, max 100.
- Real-server test: `PB_EMAIL=.. PB_PASSWORD=.. npm run e2e:backend` (PocketBase running with these hooks/migrations; 22 checks).

## U6 actions + check-ins (auth required, all categorical)
- Migration `1700000006`: `fc_actions` (client_id `ac_*`, template, activity, indicator, cadence weekly|biweekly|monthly, start `YYYY-MM-DD`, cal `j|g`, status active|paused|stopped, consent_version, user cascade) and `fc_checkins` (client_id `ck_*`, action, due, answer done|partial|not_yet|skipped, at, user cascade). Unique: `client_id`; `(user, action, due)`. Collection rules stay superuser-only: clients use only the routes below.
- `POST /fc/action` `{client_id, template, activity?, indicator?, cadence, start, cal?, consent_version}` -> 201, or 200 `{duplicate:true}`; 400 on any other shape (strict allowlist `lib.js::cleanAction`; extra fields such as a title or label are dropped, never stored); max 50 per user.
- `POST /fc/action/{cid}/status` `{status}` -> 200; only the owner (404 otherwise). The ONLY mutable field.
- `POST /fc/checkin` `{client_id, action, due, answer, at}` -> 201 / 200 `{duplicate:true}` (same client_id or same `(action, due)`; the first answer is never changed); 404 if the action is not the caller's.
- `GET /fc/me/actions` -> `{actions:[{client_id,template,activity,indicator,cadence,start,cal,status}], checkins:[{client_id,action,due,answer,at}]}`.
- The user's own label for an action is device-only and is not part of any payload (`lib/actions.mjs::toActionPayload` + test).
- Real-server test: `npm run e2e:backend` (now runs `e2e-actions.mjs` after the U4 script; 12 more checks).
