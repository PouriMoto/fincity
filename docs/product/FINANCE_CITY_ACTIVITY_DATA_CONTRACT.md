# Finance City — Activity & Data Integration Contract

**Document:** `FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md`  
**Status:** Proposed / v0.1  
**Purpose:** قرارداد مشترک برای ساخت، اتصال، ذخیره‌سازی و ارزیابی کاربرگ‌ها، بازی‌ها، شبیه‌سازها و جزیره‌های HTML مستقل در Finance City.

> این سند قرارداد محصول و معماری پیشنهادی است؛ به معنی پیاده‌سازی‌شدن همهٔ قابلیت‌ها در کد فعلی نیست. تا زمان تأیید و اجرای migration، رفتار فعلی سایت و SDK باید حفظ شود.

---

## 1. تصمیم معماری

Finance City از **فعالیت‌های مستقل با قرارداد مشترک** استفاده می‌کند؛ نه از یک موتور اجباری که تمام فعالیت‌ها را به اجزای داده‌محور یکسان تبدیل کند.

هر Activity می‌تواند HTML/CSS/JavaScript اختصاصی داشته باشد و در طراحی بصری، انیمیشن، صحنه‌ها، مکانیزم بازی، کتابخانه‌ها و منطق داخلی آزاد باشد. تنها مرز اتصال آن به Finance City استاندارد است.

### اصل‌ها

1. **Creative freedom inside, predictable contract outside:** داخل فعالیت آزاد؛ در مرز ارتباط استاندارد.
2. **SDK-first:** نویسندهٔ فعالیت برای کارهای معمول از `FC` استفاده می‌کند، نه اینکه مستقیماً API یا PocketBase را صدا بزند.
3. **Local-first:** پاسخ‌های خام، متن آزاد و داده‌های مالی دقیق به‌صورت پیش‌فرض روی دستگاه می‌مانند.
4. **Allowlist sync:** فقط فیلدهای مجاز و تعریف‌شده در manifest امکان ارسال دارند.
5. **Append-only history:** هر بار اجرای فعالیت یک Session جدید است؛ نتیجهٔ قبلی overwrite نمی‌شود.
6. **Progress is not outcome:** بازشدن یا تمام‌شدن یک فعالیت به معنی بهبود وضعیت مالی نیست.
7. **Graceful standalone:** فعالیت باید در صورت امکان مستقل از Finance City هم باز و قابل استفاده باشد.
8. **Versioned contract:** قرارداد و داده‌ها نسخه دارند تا تغییرات آینده قابل مهاجرت باشند.
9. **Human approval:** AI می‌تواند فایل تولید کند، اما انتشار و اتصال داده پس از اعتبارسنجی و تأیید انسان انجام می‌شود.

## 2. واژگان پایه

| واژه | تعریف |
|---|---|
| Activity | یک تجربهٔ مستقل؛ مانند کاربرگ، بازی، شبیه‌ساز یا ابزار محاسباتی |
| Island | اصطلاح اجرایی برای فایل/صفحهٔ HTML مستقل Activity |
| Manifest | فایل توصیفی فعالیت؛ مشخص می‌کند چه چیزی وارد، تولید و ذخیره می‌شود |
| Activity Contract | قواعد مشترک Manifest، SDK، رویدادها، نتیجه و حریم خصوصی |
| SDK | کتابخانهٔ JavaScript با API ساده برای ارتباط Activity با Finance City |
| Host / Parent | صفحهٔ Finance City که Activity را میزبانی می‌کند |
| Session | یک نوبت اجرای مشخص از Activity |
| Event | یک اتفاق در طول اجرای Activity، مانند شروع، انتخاب یا تکمیل |
| Result | خلاصهٔ ساخت‌یافتهٔ خروجی یک Session |
| Local state | اطلاعاتی که فقط روی دستگاه کاربر نگهداری می‌شود |
| Synced data | داده‌ای که طبق allowlist به سرور ارسال می‌شود |

## 3. معماری اتصال

### 3.1 لایه‌ها

```text
Finance City page / Host
  ├── Activity launcher + iframe sandbox
  ├── Host Bridge (postMessage validation)
  ├── FC SDK API
  ├── Local persistence (localStorage / IndexedDB)
  ├── Event queue + sync adapter
  └── Finance City API (REST) / PocketBase
          ├── activity_sessions
          ├── activity_events
          ├── activity_results
          ├── goals / actions (separate domain records)
          └── profile / progress projections

Independent Activity (HTML/CSS/JS)
  ├── visual design and interaction logic
  ├── activity manifest reference
  └── FC SDK calls only at the integration boundary
```

### 3.2 روش‌های ارتباطی و جایگاه آن‌ها

| روش | کاربرد | وضعیت پیشنهادی |
|---|---|---|
| JavaScript SDK (`FC`) | API اصلی برای سازندهٔ Activity | روش پیش‌فرض |
| `postMessage` | پل ارتباطی iframe و Host | کانال اصلی در iframe |
| REST API | ارتباط SDK/Host با backend؛ import/export یا integration خاص | پشت SDK؛ استفادهٔ مستقیم فقط با مجوز معماری |
| localStorage | state کوچک و ساده | برای دادهٔ کم‌حجم و غیرحساس |
| IndexedDB | پاسخ‌ها، draftها و state حجیم‌تر | ترجیح برای دادهٔ محلی ساخت‌یافته |
| xAPI | تبدیل تجربه‌ها به Learning Statements و اتصال احتمالی به LRS | سازگاری آینده؛ فعلاً اختیاری |
| Webhook | اعلان به سیستم‌های بیرونی | خارج از MVP |

**تمایز مهم:** REST روش انتقال داده است؛ xAPI قالب استاندارد بیان تجربهٔ یادگیری است؛ SDK رابطی است که توسعه‌دهنده با آن کار می‌کند؛ `postMessage` کانال ارتباط بین iframe و صفحهٔ میزبان است. این‌ها جایگزین یکدیگر نیستند.

## 4. ساختار فایل هر Activity

ساختار پیشنهادی:

```text
activities/
  resilience/
    emergency-fund-simulator/
      activity.yaml       # manifest / contract declaration
      index.html          # entry point
      assets/
        images/
        audio/
        fonts/
      js/
        app.js
      styles/
        app.css
      README.md           # optional author notes
      tests/
        contract-cases.json
```

برای نمونه‌های کوچک، فایل HTML تک‌فایلی نیز مجاز است. وجود ساختار پوشه‌ای الزام نیست؛ قرارداد Manifest و رفتار اتصال الزام است.

### قواعد فایل

- هر Activity یک `id` پایدار و یکتا دارد.
- مسیر entry باید در manifest ثبت شود.
- فایل‌های محلی و assetها باید با مسیر نسبی یا مسیر عمومی معتبر ارجاع شوند.
- وابستگی خارجی باید در manifest اعلام شود؛ CDN یا فونت بیرونی نباید بی‌دلیل اضافه شود.
- Activity نباید به cookie، token یا storage داخلی سایت دسترسی مستقیم داشته باشد.
- در حالت iframe، Activity نباید API سایت را مستقیم صدا بزند؛ از SDK استفاده کند.
- Activity باید با زبان و جهت متن درست (`fa`/`en`, `rtl`/`ltr`) کار کند.
- Activity نباید برای ثبت نتیجه به DOM صفحهٔ والد دسترسی پیدا کند.

## 5. Manifest قرارداد Activity

هر Activity باید یک `activity.yaml` داشته باشد. Manifest توصیف می‌کند چه داده‌ای لازم است، چه چیزی تولید می‌شود و کدام بخش اجازهٔ همگام‌سازی دارد.

### 5.1 نمونهٔ پیشنهادی

```yaml
contract_version: "1.0"
activity:
  id: resilience.emergency-fund.simulator
  version: "1.0.0"
  status: draft
  type: simulation       # worksheet | game | simulation | calculator | reflection | assessment
  title:
    fa: شبیه‌ساز صندوق اضطراری
    en: Emergency Fund Simulator
  entry:
    fa: index.html
    en: index.html
  standalone: true
  printable: false
  locales: [fa, en]

runtime:
  mode: iframe           # iframe | standalone
  sdk: "^1.0"
  network: none          # none | sdk_only | declared_endpoints
  orientation: responsive

session:
  completion:
    rule: explicit_submit # explicit_submit | reached_end | host_confirmed | none
    required: true
  resume: true
  multiple_attempts: true

inputs:
  - id: scenario_profile
    type: enum
    required: false
    source: host_context
    privacy:
      classification: non_sensitive
      storage: memory
      sync: false

outputs:
  - id: survived_shocks
    type: integer
    description: Number of simulated shocks absorbed
    privacy:
      classification: derived
      storage: local
      sync: true
      purpose: activity_progress
  - id: resilience_band
    type: enum
    allowed_values: [low, medium, high]
    privacy:
      classification: derived
      storage: local
      sync: true
      purpose: activity_progress
  - id: exact_months_selected
    type: integer
    privacy:
      classification: personal
      storage: local
      sync: false

events:
  allowed:
    - activity_started
    - scenario_selected
    - round_completed
    - activity_completed
    - activity_abandoned

privacy:
  default_storage: local_first
  free_text: local_only
  exact_financial_values: local_only
  sync_requires_allowlist: true
  consent_required_for_optional_sync: true

actions:
  may_create_action: false

accessibility:
  keyboard_support: true
  reduced_motion: true
  screen_reader_labels: true

validation:
  manifest_verified_against_html: false
  contract_tests_required: true
```

### 5.2 انواع Activity

مقدار `type` یکی از این موارد یا یک مقدار extension ثبت‌شده است:

- `worksheet`
- `game`
- `simulation`
- `calculator`
- `reflection`
- `assessment`
- `interactive_story`
- `tool`

این نوع فقط برای طبقه‌بندی، گزارش و انتخاب renderer است؛ نوع Activity نباید طراحی داخلی آن را محدود کند.

### 5.3 قرارداد دادهٔ ورودی

ورودی می‌تواند از این منابع بیاید:

- `host_context`: شناسه یا context حداقلی که Host به Activity می‌دهد.
- `user_input`: ورودی‌ای که خود کاربر در Activity می‌نویسد.
- `local_state`: دادهٔ قبلی روی همان دستگاه.
- `constant`: تنظیم ثابت تعریف‌شده در manifest.

ورودی‌های Host باید حداقلی باشند. ارسال درآمد، بدهی، دارایی یا سایر داده‌های مالی دقیق به Activity فقط در صورت نیاز واقعی، رضایت و طراحی مشخص مجاز است.

### 5.4 قرارداد خروجی

هر خروجی باید مشخص کند:

- `id`: شناسهٔ پایدار فیلد
- `type`: نوع داده
- `privacy.classification`: سطح حساسیت
- `privacy.storage`: محل مجاز نگهداری
- `privacy.sync`: آیا اجازهٔ ارسال به سرور دارد؟
- `privacy.purpose`: هدف مشخص ارسال

انواع دادهٔ پایه:

`boolean`, `integer`, `number`, `string`, `enum`, `enum_list`, `object`, `array`, `date`, `action_draft`.

برای MVP از خروجی‌های کوچک و قابل‌اعتبارسنجی استفاده شود. `object` و `array` باید schema محدود و مشخص داشته باشند؛ ارسال object آزاد ممنوع است.

## 6. سطوح حریم خصوصی و ذخیره‌سازی

| سطح | نمونه | ذخیرهٔ محلی | Sync پیش‌فرض |
|---|---|---:|---:|
| `non_sensitive` | زبان، وضعیت UI، انتخاب غیرشخصی | مجاز | با تعریف هدف |
| `derived` | band، تعداد، امتیاز محدود، الگوی دسته‌بندی‌شده | مجاز | فقط allowlist |
| `personal` | انتخاب‌های شخصی، اولویت‌ها، مقدارهای تقریبی | مجاز | خیر؛ فقط با توجیه و رضایت |
| `sensitive` | متن آزاد، درآمد، بدهی، دارایی، اطلاعات خانوادگی | local-only | ممنوع به‌صورت پیش‌فرض |

### الزامات

- `sync: true` به‌تنهایی کافی نیست؛ باید `purpose` و schema مشخص باشد.
- free text، پاسخ باز، یادداشت خصوصی و مقدار مالی دقیق local-only هستند، مگر سیاست جداگانه و رضایت روشن تصویب شود.
- دادهٔ ناموجود را صفر نکنید؛ از `null` یا وضعیت `unknown/not_provided` استفاده کنید.
- دادهٔ شخصی را در URL، query string، نام event، log یا analytics قرار ندهید.
- اطلاعات شناسایی‌کنندهٔ کاربر نباید در Activity embed شود؛ Host فقط session context مستعار و کوتاه‌عمر بدهد.
- پاک‌کردن دادهٔ محلی و خروج از حساب باید رفتار مشخص و مستند داشته باشد.

## 7. قرارداد SDK — API سطح Activity

API پیشنهادی برای سازندهٔ Activity:

```js
// SDK is loaded by the host or included as an approved local asset.
await FC.ready();

const context = await FC.context();
const previous = await FC.state.get('draft');

FC.session.start({ source: 'user' });
FC.event('scenario_selected', { scenario: 'income_shock' });

await FC.state.set('draft', { selectedOption: 'b' });
const saved = await FC.state.get('draft');

await FC.result.submit({
  survived_shocks: 2,
  resilience_band: 'medium'
});

await FC.session.complete({ reason: 'explicit_submit' });
```

### 7.1 متدهای استاندارد

| API | کارکرد | الزامات |
|---|---|---|
| `FC.ready()` | آماده‌شدن SDK و دریافت وضعیت اتصال | Promise؛ timeout/fallback مشخص |
| `FC.context()` | دریافت context مجاز از Host | فقط allowlisted context |
| `FC.session.start(meta?)` | شروع یک اجرای تازه | تولید session ID در Host/Core |
| `FC.event(name, data?)` | ثبت رویداد مجاز | نام و payload مطابق schema |
| `FC.state.get(key)` | خواندن state محلی | فقط namespace همان Activity |
| `FC.state.set(key, value)` | ذخیرهٔ state محلی | محدودیت اندازه و schema |
| `FC.result.submit(data)` | ارسال نتیجهٔ پایان یا checkpoint | schema validation و session ID |
| `FC.session.complete(meta?)` | اعلام تکمیل | رویداد تکمیل؛ نه ادعای رشد مالی |
| `FC.session.abandon(meta?)` | اعلام خروج/ناتمام‌ماندن | best effort |
| `FC.actions.create(draft)` | پیشنهاد ایجاد اقدام برای کاربر | نیازمند تأیید کاربر در Host |
| `FC.capabilities()` | اعلام قابلیت‌های Host/SDK | برای fallback و سازگاری نسخه‌ها |

این API یک قرارداد هدف است؛ نام‌ها و امضای دقیق باید در پیاده‌سازی SDK تثبیت و نسخه‌گذاری شوند. در مهاجرت، API فعلی (`FC.track`, `FC.result`, `FC.save`, `FC.load`, `FC.game.start/end`) باید با adapter سازگار بماند.

### 7.2 نمونهٔ استفاده در HTML

```html
<script src="/fc-sdk.js" defer></script>
<script>
(async function () {
  await FC.ready();
  FC.session.start();

  document.querySelector('#start').addEventListener('click', function () {
    FC.event('scenario_selected', { scenario: 'income_shock' });
  });

  document.querySelector('#finish').addEventListener('click', async function () {
    await FC.result.submit({
      survived_shocks: 2,
      resilience_band: 'medium'
    });
    await FC.session.complete({ reason: 'explicit_submit' });
  });
})();
</script>
```

Activity نباید `fetch('/api/...')` یا endpointهای PocketBase را مستقیم صدا بزند، مگر اینکه یک integration خاص جداگانه بررسی و تصویب شده باشد.

## 8. قرارداد Event و Session

### 8.1 چرخهٔ عمر

```text
created (Host)
   ↓
opened
   ↓
started
   ├── checkpoint / event(s)
   ├── resumed (optional)
   ├── abandoned (optional)
   ↓
completed (if completion rule satisfied)
   ↓
result submitted (optional but recommended)
```

`opened`, `started`, `completed` و `result_submitted` رویدادهای چرخهٔ عمر هستند. رویدادهای داخلی مانند `scenario_selected` یا `round_completed` باید در manifest مجاز باشند.

### 8.2 ساختار پیشنهادی Event

```json
{
  "event_id": "evt_uuid",
  "event_name": "scenario_selected",
  "occurred_at": "2026-12-11T12:00:00.000Z",
  "activity_id": "resilience.emergency-fund.simulator",
  "activity_version": "1.0.0",
  "contract_version": "1.0",
  "session_id": "session_uuid",
  "sequence": 3,
  "payload": {
    "scenario": "income_shock"
  }
}
```

- `event_id` یکتا است تا retryها idempotent باشند.
- `occurred_at` زمان رخداد در دستگاه است؛ سرور زمان دریافت را جدا ثبت می‌کند.
- `sequence` ترتیب رویدادها در یک session را حفظ می‌کند.
- payload فقط دادهٔ مجاز و کمینه دارد.
- رویدادها نباید شامل free text یا مقدار مالی دقیق باشند.

### 8.3 ساختار Result

```json
{
  "result_id": "result_uuid",
  "session_id": "session_uuid",
  "activity_id": "resilience.emergency-fund.simulator",
  "activity_version": "1.0.0",
  "contract_version": "1.0",
  "submitted_at": "2026-12-11T12:05:00.000Z",
  "completion_status": "completed",
  "data": {
    "survived_shocks": 2,
    "resilience_band": "medium"
  }
}
```

Result هر Session باید رکورد مستقل باشد. اصلاح نتیجه باید به‌صورت revision یا result جدید ثبت شود، نه overwrite خاموش.

## 9. قرارداد ارتباط iframe با Host (`postMessage`)

### قواعد امنیتی الزامی

1. Host باید `event.source === iframe.contentWindow` را بررسی کند.
2. Host باید `event.origin` را با origin دقیق مورد انتظار مقایسه کند؛ `*` برای target origin در محیط production استفاده نشود.
3. هر Activity فقط از capabilityهای اعلام‌شده در manifest برخوردار است.
4. Host باید message type، اندازهٔ payload، schema، session و نرخ پیام را کنترل کند.
5. `save/load` فقط در namespace همان Activity و همان کاربر/دستگاه انجام شود.
6. پیام‌های ناشناخته نادیده گرفته یا با خطای قابل‌کنترل پاسخ داده شوند.
7. از `allow-same-origin` فقط برای Activityهای مورد اعتماد و پس از بررسی امنیتی استفاده شود؛ حالت پیش‌فرض sandbox محدود باشد.
8. iframe نباید token یا credential حساب را دریافت کند.

### شکل پیام پیشنهادی

```json
{
  "fc": 1,
  "protocol": "1.0",
  "message_id": "msg_uuid",
  "activity_id": "resilience.emergency-fund.simulator",
  "session_id": "session_uuid",
  "type": "event",
  "payload": {
    "name": "scenario_selected",
    "data": { "scenario": "income_shock" }
  }
}
```

پاسخ Host باید `message_id` متناظر، `ok` و در صورت نیاز `data` یا کد خطا داشته باشد. پیام‌ها باید timeout و رفتار offline مشخص داشته باشند.

## 10. REST API پیشنهادی

REST API قرارداد داخلی بین SDK/Host و backend است. Activityهای iframe مستقیماً به آن دسترسی ندارند.

Endpointهای منطقی پیشنهادی:

| Method | Endpoint | کاربرد |
|---|---|---|
| `POST` | `/api/activity-sessions` | ایجاد Session |
| `POST` | `/api/activity-sessions/{id}/events` | ثبت batch رویدادها |
| `POST` | `/api/activity-sessions/{id}/results` | ثبت نتیجه |
| `PATCH` | `/api/activity-sessions/{id}` | تغییر وضعیت Session مانند completed/abandoned |
| `GET` | `/api/activity-sessions/{id}/state` | بازیابی state مجاز، در صورت فعال‌شدن sync |

این‌ها مسیرهای پیشنهادی‌اند، نه ادعای وجودشان در پروژهٔ فعلی. می‌توان آن‌ها را با ساختار فعلی PocketBase تطبیق داد.

### قواعد REST

- احراز هویت و مجوز دسترسی در Host/API انجام شود.
- endpointها schema validation و rate limit داشته باشند.
- ارسال batch باید idempotent باشد.
- پاسخ خطا ساخت‌یافته باشد: `code`, `message`, `retryable`.
- اطلاعات خام حساس از endpoint عمومی analytics عبور نکند.
- retry با backoff و queue محدود انجام شود.
- شکست sync نباید باعث از دست‌رفتن دادهٔ محلی شود.

## 11. xAPI: جایگاه و مسیر توسعه

xAPI را به‌عنوان **قالب تبادل تجربهٔ یادگیری** در نظر می‌گیریم، نه جایگزین مدل دادهٔ Finance City.

در آینده می‌توان Eventهای داخلی را به xAPI Statement تبدیل کرد:

| Finance City concept | xAPI concept احتمالی |
|---|---|
| User / anonymous learner | Actor |
| Activity | Activity |
| شروع Activity | Verb: initialized / experienced (با انتخاب دقیق واژگان) |
| تکمیل Activity | Verb: completed |
| نتیجهٔ ساخت‌یافته | Result |
| Session | Context / context extensions |
| نسخهٔ Activity | Activity definition / extensions |

### سیاست فعلی

- در MVP نیازی به پیاده‌سازی کامل xAPI یا راه‌اندازی LRS نیست.
- نام‌گذاری eventها و ساختار session/result را طوری طراحی کنید که mapping به xAPI ممکن باشد.
- از ادعای «سازگار با xAPI» خودداری کنید تا Statementها، Actor، Verb، Object، Result، Context و قواعد اعتبارسنجی واقعاً پیاده‌سازی و تست نشده‌اند.
- اگر بعداً نیاز به اتصال به LMS یا LRS ایجاد شد، یک adapter جداگانه بسازید؛ مدل داخلی Finance City را به xAPI محدود نکنید.

## 12. تبدیل Result به Goal / Action

Activity می‌تواند یک **پیشنهاد اقدام** تولید کند، اما نباید بدون تأیید کاربر، اقدام واقعی را در پروفایل ثبت کند.

نمونهٔ draft:

```json
{
  "title": "بررسی هزینه‌های ثابت این ماه",
  "description": "هزینه‌های ثابت را مرور و دسته‌بندی کن.",
  "category": "cashflow_review",
  "suggested_due_date": null,
  "source_activity_id": "resilience.cashflow.review",
  "requires_user_confirmation": true
}
```

Host مسئول نمایش، ویرایش و تأیید است. پس از تأیید، یک رکورد Action مستقل ساخته می‌شود و به Session منبع ارجاع می‌دهد.

## 13. آفلاین، ذخیره‌سازی و بازیابی

- Activity باید در نبود شبکه، تجربهٔ اصلی را اجرا کند؛ مگر اینکه ماهیتش نیازمند اتصال باشد.
- دادهٔ محلی باید با `activity_id`, `activity_version`, `session_id` و `schema_version` namespace شود.
- `localStorage` فقط برای state کوچک مناسب است؛ برای پاسخ‌های پیچیده، history و دادهٔ حجیم IndexedDB ترجیح دارد.
- sync queue باید سقف اندازه و تعداد داشته باشد.
- پاک‌سازی داده‌های قدیمی باید سیاست retention داشته باشد.
- نسخهٔ جدید Activity باید state قدیمی را بخواند یا migration صریح داشته باشد؛ در غیر این صورت state ناسازگار reset نشود و کاربر/Host مطلع شود.

## 14. سازگاری نسخه‌ها

سه نسخه مستقل داریم:

- `contract_version`: نسخهٔ قرارداد ارتباط و داده.
- `activity.version`: نسخهٔ خود محتوا و منطق فعالیت.
- `activity_schema_version`: نسخهٔ schema داده‌های همان فعالیت.

تغییرات سازگار مانند افزودن فیلد اختیاری می‌توانند minor باشند؛ تغییر نام یا نوع فیلد، حذف فیلد یا تغییر معنی داده، breaking change است و نیاز به major version و migration دارد.

SDK باید قابلیت‌ها را اعلام کند و Activity در صورت نبود قابلیت اختیاری، fallback داشته باشد.

## 15. تست و اعتبارسنجی اجباری

هر Activity پیش از انتشار باید این موارد را پاس کند:

### Manifest validation
- YAML معتبر است.
- ID یکتا و نسخه مشخص است.
- مسیر entry وجود دارد.
- تمام ورودی‌ها و خروجی‌ها type و privacy دارند.
- هر فیلد sync شده در allowlist است و purpose دارد.
- eventهای استفاده‌شده در manifest تعریف شده‌اند.

### Runtime contract tests
- Activity در iframe و حالت standalone اجرا می‌شود (اگر standalone اعلام شده).
- بدون SDK crash نمی‌کند یا پیام fallback مناسبی نشان می‌دهد.
- شروع، تکمیل، abandonment و resume درست گزارش می‌شوند.
- دادهٔ محلی پس از reload قابل بازیابی است.
- نتیجه با schema سازگار است.
- دادهٔ حساس در event، result sync یا URL نشت نمی‌کند.
- payload نامعتبر یا بیش از حد بزرگ رد می‌شود.
- پیام جعلی از window دیگر پذیرفته نمی‌شود.
- retry باعث ثبت تکراری Session/Result نمی‌شود.
- RTL/LTR، موبایل، keyboard و reduced-motion بررسی می‌شوند.

## 16. استاندارد تولید Activity توسط AI

AI باید قبل از نوشتن کد، manifest را بخواند/بسازد و contract را رعایت کند.

### دستورالعمل کوتاه برای AI

1. ابتدا `activity.yaml`، نوع Activity، ورودی‌ها، خروجی‌ها، eventها و privacy را تولید کن.
2. سپس HTML/CSS/JS اختصاصی را بساز؛ از ساخت موتور مشترک یا abstraction غیرضروری خودداری کن.
3. برای ارتباط فقط از API مجاز `FC` استفاده کن؛ endpoint، token، PocketBase و localStorage سایت را مستقیم دستکاری نکن.
4. پاسخ خام، free text و مقدار مالی دقیق را در `FC.event` یا `FC.result` نفرست.
5. فقط outputهای تعریف‌شده در manifest را submit کن.
6. هر Session مستقل باشد؛ result قبلی را overwrite نکن.
7. ذخیرهٔ draft محلی و resume را در صورت نیاز پیاده کن.
8. پایان Activity را با completion rule مشخص کن؛ صرف نمایش صفحهٔ نتیجه به معنی تکمیل نیست مگر در manifest چنین تعریف شده باشد.
9. فایل را مستقل، responsive، قابل دسترس و با RTL/LTR مناسب بساز.
10. `README.md` شامل روش اجرا، ورودی/خروجی، eventها، وابستگی‌ها و محدودیت‌ها باشد.
11. تست‌های قرارداد و نمونهٔ داده تولید کن.
12. هیچ فایل runtime یا backend موجود را بدون درخواست جداگانه تغییر نده.

### خروجی مورد انتظار AI

```text
activity-folder/
  activity.yaml
  index.html
  assets/...
  README.md
  tests/contract-cases.json
```

## 17. Prompt پایه برای ساخت Activity

```text
You are a senior HTML activity designer working inside the Finance City ecosystem.

Build one independent HTML activity (not a shared game engine). You may create a distinctive visual style, custom interactions, animations, scenes and internal state. The only mandatory shared layer is the Finance City Activity Contract.

Before coding:
1. Read the Finance City Activity & Data Integration Contract.
2. Define the activity id, version, type, entry point, inputs, outputs, events, completion rule and privacy policy in activity.yaml.
3. Mark every field as local-only or explicitly sync-allowed. Free text and exact financial values must remain local-only by default.
4. Do not invent backend endpoints or access Finance City credentials.

Implementation:
- Use the approved FC SDK API for context, session lifecycle, events, local state and result submission.
- Do not directly access the parent DOM, site cookies, auth tokens, PocketBase or internal site storage.
- Keep the activity usable offline where practical and standalone if the manifest says so.
- Use a new session for every attempt. Never overwrite historical results.
- Submit only fields declared in the manifest.
- Do not equate activity completion with real-world financial improvement.
- Support Persian RTL and English LTR, responsive layout, keyboard access and reduced motion.

Deliver:
- activity.yaml
- index.html and required assets
- README.md
- tests/contract-cases.json
- a short report listing events, outputs, privacy decisions, dependencies and manual test steps.

Do not modify the Finance City host, SDK, API or backend unless explicitly asked. If the current SDK does not support a required operation, document the gap instead of inventing an API.
```

## 18. وضعیت موجود در Repository و شکاف‌ها

بررسی ZIP پروژهٔ فعلی `finance-city-site_8.zip` نشان می‌دهد:

- `public/fc-sdk.js` در حال حاضر `FC.track`, `FC.result`, `FC.save`, `FC.load`, `FC.band` و `FC.game.start/end` را دارد.
- SDK برای حالت iframe از `postMessage` استفاده می‌کند و برای worksheet مستقل، localStorage و ارسال مستقیم event/result دارد.
- `src/components/fc/Game.astro` iframe را با sandbox اجرا می‌کند و bridge پیام‌ها را به توابع سایت متصل می‌کند.
- `src/components/fc/Worksheet.astro` فعلاً لینک کاربرگ را در تب جدا باز می‌کند و event دانلود را ثبت می‌کند.
- HTMLهای کاربرگ از conventionهایی مانند `data-fc-ws` و `data-fc` استفاده می‌کنند.
- `backend/pb_hooks/fc.pb.js` با collectionهای `fc_events` و `fc_results` کار می‌کند.
- نمونهٔ بازی صندوق اضطراری از SDK فعلی استفاده می‌کند.

### شکاف‌های مهم مشاهده‌شده

1. SDK فعلی هنوز API نسخه‌دار و رسمی مطابق این سند ندارد.
2. در bridge فعلی، ارسال پیام با target origin عمومی انجام می‌شود و کنترل دقیق origin در Host باید اضافه شود.
3. مدل فعلی `fc_results` برای نگهداری تاریخچهٔ چندین attempt به قرارداد session مستقل ارتقا نیاز دارد؛ رفتار فعلی نباید بدون migration حذف شود.
4. Manifestهای YAML فعلی draft هستند و برخی هنوز با فیلدهای HTML واقعی تطبیق داده نشده‌اند.
5. `Worksheet.astro` کاربرگ را در تب جدا باز می‌کند؛ برای اتصال یکپارچهٔ worksheet به Host باید تصمیم گرفته شود که standalone بماند، در iframe embed شود یا هر دو حالت را پشتیبانی کند.
6. سیاست privacy فعلی SDK بخشی از داده‌ها را sanitize می‌کند، اما sanitize عمومی جای schema allowlist اختصاصی هر Activity را نمی‌گیرد.

این موارد توصیف وضعیت ZIP بررسی‌شده‌اند، نه وضعیت قطعی نسخه‌های بعدی repository.

## 19. نقشهٔ اجرای پیشنهادی

### مرحله 0 — Freeze و شناخت
- SDK و bridge فعلی را مستند کن.
- تمام worksheetها و gameها را inventory کن.
- manifest هر Activity را با HTML واقعی تطبیق بده.
- هیچ endpoint، collection یا مسیر فعلی را حذف نکن.

### مرحله 1 — Contract v1
- schema رسمی YAML/JSON را تثبیت کن.
- validator برای manifest و output بنویس.
- event dictionary و privacy allowlist را بساز.
- یک activity نمونه را به‌صورت دستی تست کن.

### مرحله 2 — SDK adapter
- API جدید را روی SDK موجود اضافه کن.
- APIهای legacy را موقتاً نگه دار و به API جدید map کن.
- ارتباط iframe را با origin/source validation ایمن کن.
- session ID و idempotency را اضافه کن.

### مرحله 3 — Vertical slice
- یک Activity واقعی، ترجیحاً `resilience.behavior` یا شبیه‌ساز صندوق اضطراری، انتخاب کن.
- اجرای مستقل، اجرای embed، ذخیرهٔ محلی، ارسال allowlisted result و ثبت session history را تست کن.
- دادهٔ خام حساس را عمداً در تست وارد کن و مطمئن شو sync نمی‌شود.

### مرحله 4 — Backend history
- مدل session/event/result را با PocketBase فعلی تطبیق بده.
- migration و rollback plan بنویس.
- `fc_results` فعلی را بدون برنامهٔ مهاجرت حذف نکن.

### مرحله 5 — AI authoring workflow
- Prompt پایه را به Skill/دستورالعمل قابل استفاده برای Claude Code تبدیل کن.
- AI ابتدا manifest و contract tests را تولید کند.
- پس از validation، Activity وارد Content Studio/فرآیند انتشار شود.

### مرحله 6 — xAPI adapter (بعداً)
- فقط در صورت نیاز LMS/LRS، eventهای داخلی را به xAPI Statement تبدیل کن.
- ابتدا mapping و validation را تست کن؛ سپس LRS یا ارسال خارجی را اضافه کن.

## 20. تصمیم‌هایی که هنوز نیاز به تأیید محصول دارند

- آیا worksheetها در آینده هم در تب جدا باز شوند یا داخل Host هم embed شوند؟ پیشنهاد: هر دو حالت، با قرارداد یکسان.
- آیا state کاربر بین دستگاه‌ها sync شود؟ پیشنهاد MVP: خیر؛ local-first، sync فقط برای خروجی‌های allowlisted.
- آیا همهٔ Activityها باید session history داشته باشند؟ پیشنهاد: بله؛ حتی اگر بعضی Activityها result تولید نکنند.
- آیا کاربر می‌تواند Activity را بدون ورود اجرا کند؟ پیشنهاد: بله؛ با anonymous local session و اتصال اختیاری بعدی به حساب.
- آیا xAPI در MVP لازم است؟ پیشنهاد: خیر؛ فقط طراحی سازگار با mapping آینده.

---

## Appendix A — نمونهٔ سادهٔ قرارداد Event

```json
{
  "event_name": "activity_completed",
  "payload": {
    "completion_reason": "explicit_submit"
  }
}
```

## Appendix B — واژه‌های ممنوع در گزارش محصول

این عبارت‌ها را بدون شواهد مستقل به‌کار نبرید:

- «سلامت مالی کاربر بهتر شد» فقط به دلیل تکمیل یک بازی.
- «رفتار مالی کاربر تغییر کرد» فقط به دلیل انتخاب یک گزینه.
- «کاربر آمادهٔ سرمایه‌گذاری است» فقط بر اساس یک نمره یا Activity.

به‌جای آن از توصیف دقیق استفاده کنید: «Activity را تکمیل کرد»، «این گزینه را انتخاب کرد»، «این اقدام را ثبت کرد» یا «در ارزیابی بعدی پاسخ متفاوتی داد».

## Appendix C — منابع استانداردی برای بررسی در زمان پیاده‌سازی

- xAPI / Experience API specification and conformance resources from ADL.
- MDN documentation for `Window.postMessage`, iframe sandboxing, and origin validation.
- JSON Schema documentation for validating manifests and event/result payloads.

این منابع برای پیاده‌سازی فنی باید در زمان شروع توسعه با نسخهٔ جاری بررسی شوند؛ این سند ادعای انطباق رسمی با xAPI یا استاندارد امنیتی مستقل ندارد.
