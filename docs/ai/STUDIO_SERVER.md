# Studio روی VPS (S1) — بدون توکن GitHub
`server/studio-api.mjs` (بدون وابستگی) + `public/studio/` (حالت «سرور خودمان»).

## چه می‌کند
- **ورود ادمین**: ایمیل/رمز همان سوپریوزر PocketBase (`/api/collections/_superusers/auth-with-password`)؛ توکن HMAC هشت‌ساعته؛ ۵ ورود ناموفق → ۱۰ دقیقه قفل.
- **نوشتن محدود**: فقط مسیرهای allow-list: `src/content/docs/(fa|en)/**/*.mdx`، `src/data/{lessons,packages,activities}/**/*.json`، `src/data/*.json`، `public/{worksheets,games}/**/*.html`، `public/images/**` (svg با اسکریپت رد می‌شود). هر چیز دیگر (`scripts/`، `backend/`، `src/lib`، `src/components`، `package.json`، `.git`، `fc-sdk.js`، `..`، مسیر مطلق) رد می‌شود؛ ≤ ۵۰ فایل و ≤ ۵MB هر فایل؛ commit اتمی (خطا = بازگردانی).
- **commit محلی** (نویسنده «Finance City Studio»، بدون hook) و بعد **build/deploy** با `STUDIO_BUILD_CMD`؛ وضعیت با `GET /studio-api/build`؛ تا پایان build، commit دوم 409 می‌دهد.
- Studio: تنظیمات > «سرور خودمان» > ورود. حالت GitHub قبلی هم می‌ماند.

## راه‌اندازی (یک‌بار)
1. مخزن را روی VPS کلون کن (`/srv/finance-city`)، `npm ci`، کاربر `fcstudio` مالک پوشه.
2. `deploy/studio.env.example` → `/etc/finance-city/studio.env` (`openssl rand -hex 32` برای `STUDIO_SECRET`؛ `STUDIO_BUILD_CMD` را با دامنه و مقصد rsync تنظیم کن).
3. `deploy/studio-api.service` را در systemd فعال کن؛ `deploy/nginx.conf.example` را اعمال کن (HTTPS الزامی).
4. در nginx دسترسی `/studio/` و `/_/` را به IP خودت محدود کن؛ rate limit PocketBase را در Settings روشن کن.
5. ورود در `https://دامنه/studio/`. برای push به GitHub (پشتیبان): `git push` را از سرور با deploy key جدا انجام بده (Studio توکن نمی‌گیرد).

## امنیت و محدودیت
- توکن GitHub هیچ‌جا در مرورگر نیست؛ رمز ذخیره نمی‌شود (فقط توکن ۸ ساعته در localStorage).
- سرور فقط روی `127.0.0.1` گوش می‌دهد؛ nginx با TLS جلوی آن است. `STUDIO_ORIGIN` فقط اگر Studio از دامنه‌ی دیگر سرو شود.
- build با دستور مورد اعتماد اپراتور اجرا می‌شود (از کلاینت دستور نمی‌گیرد).
- تست: `npm run test:studio-server` (۴۲ بررسی روی مخزن موقت).
