# استاندارد بازی‌های مالی v1 — نهایی‌شده در G1 (2026-12-17)

بازی‌ها هم‌قالب، قابل‌ارتقا و قابل‌اندازه‌گیری‌اند؛ نه جزیره‌های جدا. نمونه‌ی مرجع: `public/games/resilience/behavior/index.html` («کدام سوگیری؟»). قالب: `templates/game/index.html`.

> بازی نگرش و درک را از الگوی تصمیم می‌سنجد؛ «رفتار» در پروفایل خوداظهاری است نه مشاهده‌ی واقعی (`evidence` فقط `knowledge` یا `attitude`).

## ساخت بازی جدید (یک دستور)
`npm run new:game -- <path> <lesson-slug> --package=<pkg> --fa="…" --en="…" --measures=<indicator>` → manifest فعالیت (`src/data/activities/…/<slug>.game.json`، لیست‌شده در پکیج) + `public/games/<path>/<slug>/index.html` از قالب. بعد فقط بلوک JSON با شناسه‌ی `#fc-game` را ویرایش کن (موتور را دست نزن). سپس `npm run check:games && npm run verify`.

## اجزا
1. **مکانیک (یکی در هر بازی)**: `classify` ✅ (در موتور قالب)، `branching`، `timed`، `predict`، `resources` (در G2+ به موتور اضافه می‌شوند؛ `check:games` همین پنج را می‌پذیرد).
2. **قرارداد داده**: فقط از طریق `fc-sdk.js`: `FC.session.start/complete`، `FC.game.start/end`، `FC.step('r<i>', i, n)`، `FC.pick('q<i>', optionId, {opts})`، `FC.stat(name, smallInt|band)`، `FC.band`. فقط باند/پرچم/عدد صحیح کوچک؛ هیچ متن آزاد یا مبلغ. شناسه‌ی فعالیت `<path>.<slug>.game`؛ هر اجرا یک session، اجرای دوباره = session جدید. شناسه‌ی step و فیلد باید در هر دور یکتا باشد (SDK تکراری را حذف می‌کند). بازی به PocketBase/localStorage/network دست نمی‌زند.
3. **اتصال به شاخص**: ۱–۳ شاخص از `competency.json` در `indicators` و `measures` manifest؛ خروجی = `{bands:{result: low|mid|high}, correct: n}`؛ نه امتیاز خام. P1 نمایش عملکرد بازی‌ها را از `FC.session.history` (محلی) می‌گیرد.
4. **پوسته‌ی سناریو برای قشرها**: `shells.default` الزامی + اختیاری `shells.<audience_id>` (ids در `AUDIENCES.yaml`: `freelancers`، `young_adults`، …) با همان گزینه‌ها؛ انتخاب با `?shell=<id>`؛ ناشناخته → default. نمونه: `freelancers`.
5. **حلقه**: هدف در یک جمله، ۵–۱۲ دور (۵–۱۰ دقیقه)، بازخورد فوری با «چرا»، پایان با «چه یاد گرفتی» + یک اقدام کوچک (`FC.action.href(template)`، فقط خارج از iframe)، بدون شرم؛ پیام نتیجه‌ی کم‌امتیاز دلگرم‌کننده است.
6. **اسلات شخصی‌سازی** (بدون بازنویسی منطق): (۱) توکن‌های رنگ/فونت/گردی در `:root`؛ (۲) محتوا همه از JSON (گزینه‌ها، سناریوها، متن‌ها fa/en)؛ جایگاه آینده برای شخصیت (.riv/تصویر) و صدا = فیلدهای اختیاری JSON.
7. **کیفیت** (توسط `npm run check:games` اجرا می‌شود): ≤ ۱۵۰KB، بدون URL بیرونی (آفلاین)، بدون `localStorage/fetch/eval/cookie`، viewport، RTL/LTR از `?lang`، ارقام فارسی، دکمه‌ی ≥ ۴۴px، فوکوس دیده‌شود، `aria-live`، `prefers-reduced-motion`، موبایل ۳۶۰px.
8. **تست**: `npm run test:game` بازی نمونه را در jsdom با SDK واقعی اجرا می‌کند (رویدادها، session، باند، پوسته، بدون متن آزاد). هر بازی جدید تست مشابه می‌خواهد.

## بازی‌های موجود و نقشه‌ی G2..
- `resilience/behavior` — «کدام سوگیری؟» (classify) ✅ G1.
- `resilience/emergency-fund` — قدیمی (بدون `#fc-game`؛ `check:games` فقط هشدار می‌دهد) → مهاجرت به `branching` در G2.
- پیشنهاد فهرست: G2 مهاجرت صندوق اضطراری + بازی بودجه/جریان نقدی (`resources`)؛ G3 تشخیص کلاهبرداری (`classify`، بعد از C1، شاخص `scam_recognition_knowledge`)؛ G4 ریسک-بازده (`predict`) و بدهی (`resources`).
