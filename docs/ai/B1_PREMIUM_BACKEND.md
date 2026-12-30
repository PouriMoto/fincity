# B1 — سمت سرور بخش ویژه (fc_plans) — انجام شد 2026-12-17

## چه ساخته شد
- **migration** `backend/pb_migrations/1700000007_fc_plans.js`: کلکسیون `fc_plans` (user، plan، source، code، active، expires_at). قواعد کلاینت بسته است؛ فقط سرور یا داشبورد ادمین می‌نویسد؛ با حذف کاربر پاک می‌شود. (با تأیید تو.)
- **route‌ها** `backend/pb_hooks/plans.pb.js` (+ توابع خالص در `lib.js`):
  - `GET /fc/plan` → `{plan:'free'|'premium', expires_at}`.
  - `POST /fc/plan/activate {code}` → ۲۰۰ فعال | ۴۰۰ کد نامعتبر | ۴۰۴ ناشناخته | ۴۰۲ تخفیف جزئی (پرداخت لازم؛ هرگز پلن نمی‌دهد) | ۴۱۰ ظرفیت تمام.
  - `GET /fc/premium/{lang}/{lesson}/{id}` → `{text}` فقط برای عضو ویژه (۴۰۳ برای بقیه)، `Cache-Control: no-store`.
- **کدها** در `backend/plan-codes.json` (gitignore؛ نمونه: `plan-codes.example.json`): `[{code, percent, days?, max_uses?}]`. فقط `percent:100` پلن می‌دهد. کد در بسته‌ی سایت نیست.
- **بدنه‌ی بخش ویژه**: `npm run premium:extract` → `backend/premium/<lang>/<lesson>--<id>.md` (روی سرور، gitignore). کلید درس = مسیر صفحه بعد از زبان با `_`.
- **کلاینت** `src/lib/plan.ts`: `fc:plan` فقط کش جواب سرور است؛ `PlanCard` با وجود backend فقط با کد معتبر سرور فعال می‌کند (بدون backend فقط دموی محلی)؛ `<Premium>` بدنه را از route می‌گیرد و فقط متن می‌نویسد؛ Footer با ورود پلن را همگام می‌کند.
- **اعطای دستی**: در داشبورد PocketBase یک ردیف `fc_plans` (plan=premium، source=admin، active=true، expires_at=0) برای کاربر بساز.

## تست
`npm run test:plans` (قواعد کد + کلاینت با fetch ساختگی) در verify؛ `bash scripts/e2e-plans.sh` (۱۸ بررسی روی PocketBase واقعی؛ نیاز به `backend/pocketbase`) — در این نشست سبز بود.

## هنوز باز
- **بدنه‌ی کامل درس `access: premium`** هنوز در HTML است (gate نرم)؛ حفاظت واقعی فقط برای بخش‌های `<Premium>` است. تصمیم بعدی: درس ویژه‌ی کامل = فقط کارت + بدنه از route (نیاز به رندر MDX سمت سرور یا JSON ساختاریافته).
- پرداخت واقعی (تخفیف جزئی ← ۴۰۲) و rate limit PocketBase (تنظیمات داشبورد) در U9.
